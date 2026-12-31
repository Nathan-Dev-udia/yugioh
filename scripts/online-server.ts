/**
 * "Seu PC vira o servidor": quando o jogador cria uma sala, o servidor do jogo abre um repassador
 * de mensagens numa porta própria. Ele só cuida do lugar na sala (um convidado por vez); as regras
 * e a partida ficam no navegador do anfitrião. Só o próprio computador consegue abrir ou fechar a sala.
 */

import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import type { Plugin } from 'vite';
import { WebSocketServer, type WebSocket } from 'ws';
import { PROTOCOL_VERSION, RELAY_PORT } from '../src/online/protocol.ts';

export interface Relay {
  token: string;
  port: number;
  close: () => Promise<void>;
}

const send = (socket: WebSocket | null, message: unknown): void => {
  if (socket?.readyState === 1) socket.send(JSON.stringify(message));
};

export function openRelay(options: { port?: number } = {}): Promise<Relay> {
  const token = randomUUID();
  const server = new WebSocketServer({ port: options.port ?? RELAY_PORT, maxPayload: 2 * 1024 * 1024 });
  let host: WebSocket | null = null;
  let guest: WebSocket | null = null;

  const close = (): Promise<void> => {
    for (const socket of server.clients) socket.close();
    return new Promise((resolve) => server.close(() => resolve()));
  };

  server.on('connection', (socket) => {
    const refuse = (reason: string): void => {
      send(socket, { t: 'refused', reason });
      socket.close();
    };
    // Quem não se apresentar logo é desligado
    const timer = setTimeout(() => socket.close(), 8000);
    socket.on('error', () => socket.close());
    socket.on('message', (raw) => {
      let message: { t?: string; token?: string; version?: number; data?: unknown };
      try {
        message = JSON.parse(String(raw));
      } catch {
        return socket.close();
      }
      if (message.t === 'msg') {
        const other = socket === host ? guest : socket === guest ? host : null;
        return send(other, { t: 'msg', data: message.data });
      }
      clearTimeout(timer);
      if (message.t === 'host' && message.token === token) host = socket;
      else if (message.t === 'join') {
        if (message.version !== PROTOCOL_VERSION) return refuse('As versões do jogo são diferentes. Atualize os dois.');
        if (!host) return refuse('O anfitrião ainda não está na sala.');
        if (guest) return refuse('A sala está cheia.');
        guest = socket;
        send(guest, { t: 'joined' });
        send(host, { t: 'guest-joined' });
      } else socket.close();
    });
    socket.on('close', () => {
      clearTimeout(timer);
      if (socket === guest) {
        guest = null;
        send(host, { t: 'peer-left' });
      } else if (socket === host) {
        host = null;
        send(guest, { t: 'peer-left' });
        void close();
      }
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.once('listening', () => {
      const address = server.address();
      resolve({ token, port: typeof address === 'object' && address ? address.port : RELAY_PORT, close });
    });
  });
}

/** Endereços para passar ao amigo; o adaptador do Hamachi aparece com o nome dele. */
function addresses(): { name: string; address: string }[] {
  return Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? [])
      .filter((net) => net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.'))
      .map((net) => ({ name, address: net.address })),
  );
}

/** Pedido do próprio jogo, neste computador: outro site não consegue mandar o cabeçalho sem permissão. */
function isLocalGame(req: IncomingMessage): boolean {
  const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '');
  const host = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? '');
  return local && host && req.headers['x-yugi-online'] === '1' && req.method === 'POST';
}

export function onlineRoom(): Plugin {
  let relay: Relay | null = null;

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const reply = (status: number, body: unknown): void => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (!isLocalGame(req)) return reply(403, { error: 'Só o próprio jogo abre a sala.' });
    try {
      await relay?.close();
      relay = await openRelay();
      reply(200, { token: relay.token, port: relay.port, addresses: addresses() });
    } catch (err) {
      const busy = (err as NodeJS.ErrnoException).code === 'EADDRINUSE';
      reply(500, { error: busy ? `A porta ${RELAY_PORT} está ocupada. Feche a outra sala ou o outro programa.` : 'Não deu para abrir a sala.' });
    }
  }

  const use = (req: IncomingMessage, res: ServerResponse): void => void handle(req, res);
  return {
    name: 'sala-online',
    configureServer: (server) => void server.middlewares.use('/__online/abrir', use),
    configurePreviewServer: (server) => void server.middlewares.use('/__online/abrir', use),
  };
}
