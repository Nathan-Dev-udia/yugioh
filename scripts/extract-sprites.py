#!/usr/bin/env python3
"""
Extrai sprites dos principais monstros das sheets JUS em `public/`
para spritesheets horizontais limpos com fundo transparente em `public/assets/sprites/`.

Uso:
  python scripts/extract-sprites.py
"""

from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
KAIBA_PATH = ROOT / "public" / "kaibaasset.png"
YUGI_PATH = ROOT / "public" / "yami_yugi_atem_sprites_jus_sheet_by_xmaygrrr_dbwfsws.png"
MAIS_YUGI_PATH = ROOT / "public" / "MAISDOYUGI.png"
CARTAS_ALEAT_PATH = ROOT / "public" / "cartasaleatorias.png"
OUT_DIR = ROOT / "public" / "assets" / "sprites"
CARDS_OUT_DIR = OUT_DIR / "cards"

BG = (0, 102, 0)


def is_bg(r: int, g: int, b: int) -> bool:
    return abs(r - BG[0]) <= 12 and abs(g - BG[1]) <= 12 and abs(b - BG[2]) <= 12


def clean_crop(im: Image.Image, box: tuple[int, int, int, int], tighten_y: bool = True) -> Image.Image:
    """Recorta a região e remove o fundo verde #006600 (tornando-o transparente)."""
    sub = im.crop(box).convert("RGBA")
    px = sub.load()
    w, h = sub.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if is_bg(r, g, b):
                px[x, y] = (0, 0, 0, 0)
    bbox = sub.getbbox()
    if not bbox:
        return sub
    if tighten_y:
        return sub.crop(bbox)
    # Mantém altura original da faixa para preservar a linha do chão entre frames
    return sub.crop((bbox[0], 0, bbox[2], h))


def build_strip(
    frames: list[Image.Image],
    align: str = "bottom-center",
    anchor_x_per_frame: list[int] | None = None,
    pad: int = 2,
) -> tuple[Image.Image, int, int]:
    """
    Monta um spritesheet horizontal com células uniformes (cell_w x cell_h).
    align:
      - "bottom-center": centraliza horizontalmente e alinha pela base
      - "bottom-left": alinha pela borda esquerda e base (ideal quando um feixe sai à direita)
      - "center": centraliza nos dois eixos (círculos, orbes, raios)
      - "custom-bottom": usa anchor_x_per_frame (distância da esquerda do frame até o ponto âncora)
    """
    if align == "custom-bottom" and anchor_x_per_frame is not None:
        max_left = max(anchor_x_per_frame)
        max_right = max(f.width - ax for f, ax in zip(frames, anchor_x_per_frame))
        cell_w = max_left + max_right + pad * 2
        cell_h = max(f.height for f in frames) + pad * 2
    else:
        cell_w = max(f.width for f in frames) + pad * 2
        cell_h = max(f.height for f in frames) + pad * 2
        max_left = 0

    strip = Image.new("RGBA", (cell_w * len(frames), cell_h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        ox = i * cell_w
        if align == "bottom-center":
            dx = (cell_w - f.width) // 2
            dy = cell_h - pad - f.height
        elif align == "bottom-left":
            dx = pad
            dy = cell_h - pad - f.height
        elif align == "center":
            dx = (cell_w - f.width) // 2
            dy = (cell_h - f.height) // 2
        elif align == "custom-bottom" and anchor_x_per_frame is not None:
            dx = pad + (max_left - anchor_x_per_frame[i])
            dy = cell_h - pad - f.height
        else:
            dx, dy = pad, pad
        strip.paste(f, (ox + dx, dy), f)
    return strip, cell_w, cell_h


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    CARDS_OUT_DIR.mkdir(parents=True, exist_ok=True)
    kaiba = Image.open(KAIBA_PATH).convert("RGBA")
    yugi = Image.open(YUGI_PATH).convert("RGBA")
    mais_yugi = Image.open(MAIS_YUGI_PATH).convert("RGBA")
    cartas_aleat = Image.open(CARTAS_ALEAT_PATH).convert("RGBA")

    # 1. Dragão Branco de Olhos Azuis (17 frames: esfera -> silhueta -> dragão -> rajada branca)
    bewd_boxes = [
        # Linha 2 (y=2950..3035, altura fixa 85 para manter a base firme)
        (298, 2950, 356, 3035),
        (365, 2950, 441, 3035),
        (451, 2950, 539, 3035),
        (549, 2950, 641, 3035),
        (651, 2950, 743, 3035),
        (753, 2950, 847, 3035),
        (857, 2950, 952, 3035),
        (962, 2950, 1057, 3035),
        (1066, 2950, 1161, 3035),
        (1169, 2950, 1264, 3035),
        (1279, 2950, 1380, 3035),
        (1388, 2950, 1521, 3035),
        (1531, 2950, 1665, 3035),
        (1675, 2950, 1811, 3035),
        # Linha 3 (y=3040..3125, altura fixa 85)
        (291, 3040, 427, 3125),
        (438, 3040, 566, 3125),
        (578, 3040, 674, 3125),
    ]
    bewd_frames = [clean_crop(kaiba, b, tighten_y=False) for b in bewd_boxes]
    # Orbes (0..2) centralizados sobre o corpo do dragão (x=47px a partir da esquerda)
    bewd_anchors = [f.width // 2 if i < 3 else 47 for i, f in enumerate(bewd_frames)]
    strip, cw, ch = build_strip(bewd_frames, align="custom-bottom", anchor_x_per_frame=bewd_anchors)
    strip.save(OUT_DIR / "blue-eyes.png")
    print(f"blue-eyes.png: {len(bewd_frames)} frames ({cw}x{ch})")

    # 1b. Segmentos da Rajada Branca do Dragão Branco (para estender o feixe pela tela toda)
    beam_boxes = [
        (706, 3066, 731, 3100),
        (741, 3067, 765, 3099),
        (775, 3075, 799, 3093),
        (809, 3078, 833, 3092),
        (843, 3082, 867, 3088),
    ]
    beam_frames = [clean_crop(kaiba, b, tighten_y=True) for b in beam_boxes]
    strip, cw, ch = build_strip(beam_frames, align="center", pad=0)
    strip.save(OUT_DIR / "blue-eyes-beam.png")
    print(f"blue-eyes-beam.png: {len(beam_frames)} frames ({cw}x{ch})")

    # 2. Mago Negro (10 frames: silhueta -> pose -> Ataque de Magia Negra -> pose final)
    dm_boxes = [
        (393, 1608, 430, 1700),
        (440, 1608, 477, 1700),
        (490, 1608, 530, 1700),
        (545, 1608, 612, 1700),
        (627, 1608, 702, 1700),
        (715, 1608, 817, 1700),
        (828, 1608, 932, 1700),
        (946, 1608, 1042, 1700),
        (1061, 1608, 1161, 1700),
        (1174, 1608, 1221, 1700),
    ]
    # Preserva a linha de base (tighten_y=False) para o Mago Negro não "pular" com as faíscas
    dm_frames = [clean_crop(yugi, b, tighten_y=False) for b in dm_boxes]
    strip, cw, ch = build_strip(dm_frames, align="bottom-left")
    strip.save(OUT_DIR / "dark-magician.png")
    print(f"dark-magician.png: {len(dm_frames)} frames ({cw}x{ch})")

    # 3. Círculo Mágico (4 frames do hexagrama dourado brilhante)
    circle_boxes = [
        (525, 929, 557, 961),
        (583, 916, 637, 970),
        (659, 911, 717, 971),
        (741, 912, 805, 976),
    ]
    circle_frames = [clean_crop(yugi, b) for b in circle_boxes]
    strip, cw, ch = build_strip(circle_frames, align="center")
    strip.save(OUT_DIR / "magic-circle.png")
    print(f"magic-circle.png: {len(circle_frames)} frames ({cw}x{ch})")

    # 4. Pequena Maga Negra (9 frames: silhueta -> pose/coração -> giro do cajado)
    dmg_boxes = [
        (410, 998, 445, 1057),
        (455, 998, 506, 1057),
        (524, 998, 571, 1057),
        (584, 998, 636, 1057),
        (650, 998, 692, 1057),
        (709, 998, 752, 1057),
        (767, 998, 810, 1057),
        (821, 998, 863, 1057),
        (877, 998, 929, 1057),
    ]
    dmg_frames = [clean_crop(yugi, b) for b in dmg_boxes]
    strip, cw, ch = build_strip(dmg_frames, align="bottom-center")
    strip.save(OUT_DIR / "dark-magician-girl.png")
    print(f"dark-magician-girl.png: {len(dmg_frames)} frames ({cw}x{ch})")

    # 5. Orbe mágico rosa da Pequena Maga Negra (2 frames)
    dmg_orb_boxes = [
        (942, 1013, 974, 1045),
        (987, 1016, 1017, 1046),
    ]
    dmg_orb_frames = [clean_crop(yugi, b) for b in dmg_orb_boxes]
    strip, cw, ch = build_strip(dmg_orb_frames, align="center")
    strip.save(OUT_DIR / "dmg-orb.png")
    print(f"dmg-orb.png: {len(dmg_orb_frames)} frames ({cw}x{ch})")

    # 6. Pilar de Relâmpago gigante (Caveira Invocada — 7 frames verticais)
    bolt_boxes = [
        (497, 1100, 681, 1407),
        (772, 1100, 904, 1407),
        (1006, 1100, 1132, 1407),
        (1224, 1100, 1379, 1405),
        (1489, 1100, 1626, 1401),
        (1704, 1100, 1812, 1387),
        (1886, 1162, 1968, 1387),
    ]
    bolt_frames = [clean_crop(yugi, b) for b in bolt_boxes]
    strip, cw, ch = build_strip(bolt_frames, align="center")
    strip.save(OUT_DIR / "summoned-lightning.png")
    print(f"summoned-lightning.png: {len(bolt_frames)} frames ({cw}x{ch})")

    # 7. Maldição do Dragão (Lv5 — 3 frames: silhueta + voo + rasante veloz)
    curse_boxes = [
        (375, 770, 436, 809),
        (591, 775, 647, 811),
        (657, 775, 713, 811),
    ]
    curse_frames = [clean_crop(yugi, b) for b in curse_boxes]
    strip, cw, ch = build_strip(curse_frames, align="center")
    strip.save(OUT_DIR / "curse-of-dragon.png")
    print(f"curse-of-dragon.png: {len(curse_frames)} frames ({cw}x{ch})")

    # 8. Caveira Invocada (MAISDOYUGI.png — 3 frames: silhueta + pose + invocando o raio)
    skull_boxes = [
        (281, 2284, 369, 2402),
        (379, 2284, 469, 2402),
        (477, 2284, 567, 2402),
    ]
    skull_frames = [clean_crop(mais_yugi, b, tighten_y=False) for b in skull_boxes]
    strip, cw, ch = build_strip(skull_frames, align="bottom-center")
    strip.save(OUT_DIR / "summoned-skull.png")
    print(f"summoned-skull.png: {len(skull_frames)} frames ({cw}x{ch})")

    # 9. Dragão Definitivo de Olhos Azuis (11 frames: esferas -> 3 dragões se fundindo -> esfera gigante -> 3 cabeças!)
    beud_boxes = [
        (673, 3185, 731, 3297),
        (740, 3185, 816, 3297),
        (826, 3185, 914, 3297),
        (928, 3185, 1054, 3297),
        (1062, 3185, 1183, 3297),
        (1204, 3185, 1330, 3297),
        (1354, 3185, 1460, 3297),
        (1477, 3185, 1538, 3297),
        (1563, 3185, 1589, 3297),
        (1622, 3185, 1721, 3297),
        (1732, 3185, 1833, 3297),
    ]
    beud_frames = [clean_crop(kaiba, b, tighten_y=False) for b in beud_boxes]
    strip, cw, ch = build_strip(beud_frames, align="bottom-center")
    strip.save(OUT_DIR / "blue-eyes-ultimate.png")
    print(f"blue-eyes-ultimate.png: {len(beud_frames)} frames ({cw}x{ch})")

    # 10. Slifer, o Dragão Celeste (12 frames: vórtice -> silhueta -> surgindo -> rugindo -> Thunderforce!)
    slifer_boxes = [
        (852, 2983, 914, 3101),
        (932, 2983, 996, 3101),
        (1007, 2983, 1136, 3101),
        (1154, 2983, 1283, 3101),
        (1293, 2983, 1421, 3101),
        (1429, 2983, 1558, 3101),
        (1564, 2983, 1693, 3101),
        (1712, 2983, 1839, 3101),
        (1849, 2983, 1976, 3101),
        # Linha 2: rugindo e carregando o Raio da Força na segunda boca
        (1398, 3112, 1522, 3230),
        (1672, 3112, 1803, 3230),
        (1838, 3112, 1969, 3230),
    ]
    slifer_frames = [clean_crop(yugi, b, tighten_y=False) for b in slifer_boxes]
    strip, cw, ch = build_strip(slifer_frames, align="bottom-center")
    strip.save(OUT_DIR / "slifer.png")
    print(f"slifer.png: {len(slifer_frames)} frames ({cw}x{ch})")

    # 11. Obelisco, o Atormentador (16 frames: tremor -> silhueta subindo -> surgindo -> carga -> Punho do Destino!)
    obelisk_boxes = [
        (372, 3364, 430, 3445),
        (437, 3364, 513, 3445),
        (523, 3364, 611, 3445),
        (752, 3364, 830, 3445),
        (933, 3364, 1012, 3445),
        (1123, 3364, 1202, 3445),
        (1309, 3364, 1388, 3445),
        (1698, 3364, 1780, 3445),
        # Linha 2: carregando e disparando o Punho do Destino
        (298, 3444, 383, 3525),
        (394, 3444, 477, 3525),
        (490, 3444, 576, 3525),
        (591, 3444, 717, 3525),
        (732, 3444, 862, 3525),
        (879, 3444, 1005, 3525),
        (1019, 3444, 1148, 3525),
        (1746, 3444, 1824, 3525),
    ]
    obelisk_frames = [clean_crop(yugi, b, tighten_y=False) for b in obelisk_boxes]
    # Mantém o corpo do Obelisco firme à esquerda enquanto o soco de fogo avança à direita
    obelisk_anchors = [f.width // 2 if i < 3 else 42 for i, f in enumerate(obelisk_frames)]
    strip, cw, ch = build_strip(obelisk_frames, align="custom-bottom", anchor_x_per_frame=obelisk_anchors)
    strip.save(OUT_DIR / "obelisk.png")
    print(f"obelisk.png: {len(obelisk_frames)} frames ({cw}x{ch})")

    # 12. O Dragão Alado de Rá (14 frames: Modo Esfera -> asas abrindo em chamas -> Rá dourado -> rajada de fogo!)
    ra_boxes = [
        (294, 3704, 326, 3789),
        (345, 3704, 403, 3789),
        (420, 3704, 496, 3789),
        (515, 3704, 603, 3789),
        (620, 3704, 716, 3789),
        (811, 3704, 894, 3789),
        (992, 3704, 1076, 3789),
        (1183, 3704, 1263, 3789),
        (1379, 3704, 1462, 3789),
        (1574, 3704, 1658, 3789),
        (1775, 3704, 1855, 3789),
        # Linha 2: Rá rugindo e disparando chamas solares
        (293, 3793, 378, 3878),
        (602, 3793, 738, 3878),
        (742, 3793, 875, 3878),
    ]
    ra_frames = [clean_crop(yugi, b, tighten_y=False) for b in ra_boxes]
    ra_anchors = [f.width // 2 if i < 5 else 42 for i, f in enumerate(ra_frames)]
    strip, cw, ch = build_strip(ra_frames, align="custom-bottom", anchor_x_per_frame=ra_anchors)
    strip.save(OUT_DIR / "ra.png")
    print(f"ra.png: {len(ra_frames)} frames ({cw}x{ch})")

    # 13. Exodia, o Proibido (14 frames: selo pentagrama -> portal -> Exodia -> carga Obliterar!)
    exodia_boxes = [
        (379, 3274, 411, 3376),
        (426, 3274, 458, 3376),
        (472, 3274, 506, 3376),
        (517, 3274, 552, 3376),
        (560, 3274, 599, 3376),
        (610, 3274, 665, 3376),
        (677, 3274, 750, 3376),
        (779, 3274, 858, 3376),
        (886, 3274, 963, 3376),
        (992, 3274, 1069, 3376),
        (1088, 3274, 1164, 3376),
        (1281, 3274, 1357, 3376),
        (1477, 3274, 1559, 3376),
        (1649, 3274, 1725, 3376),
    ]
    exodia_frames = [clean_crop(mais_yugi, b, tighten_y=False) for b in exodia_boxes]
    strip, cw, ch = build_strip(exodia_frames, align="bottom-center")
    strip.save(OUT_DIR / "exodia.png")
    print(f"exodia.png: {len(exodia_frames)} frames ({cw}x{ch})")

    # 13b. Feixe dourado "Exódia, Obliterar!" (5 frames)
    exodia_beam_boxes = [
        (492, 3405, 581, 3465),
        (587, 3405, 676, 3465),
        (688, 3405, 762, 3465),
        (769, 3405, 861, 3465),
        (869, 3405, 934, 3465),
    ]
    exodia_beam_frames = [clean_crop(mais_yugi, b, tighten_y=True) for b in exodia_beam_boxes]
    strip, cw, ch = build_strip(exodia_beam_frames, align="center", pad=1)
    strip.save(OUT_DIR / "exodia-beam.png")
    print(f"exodia-beam.png: {len(exodia_beam_frames)} frames ({cw}x{ch})")

    # 14. Mago do Caos Negro (13 frames: ritual -> silhueta -> Mago do Caos -> Orbe do Caos -> pose final)
    chaos_boxes = [
        (277, 2624, 343, 2742),
        (375, 2624, 446, 2742),
        (542, 2624, 613, 2742),
        (696, 2624, 767, 2742),
        (781, 2624, 850, 2742),
        (855, 2624, 924, 2742),
        (938, 2624, 1007, 2742),
        (1094, 2624, 1162, 2742),
        (1171, 2624, 1212, 2742),
        (1213, 2624, 1274, 2742),
        (1303, 2624, 1380, 2742),
        (1395, 2624, 1474, 2742),
        (1491, 2624, 1569, 2742),
        (1589, 2624, 1632, 2742),
    ]
    chaos_frames = [clean_crop(mais_yugi, b, tighten_y=False) for b in chaos_boxes]
    # Espelha horizontalmente para o Mago do Caos lançar o orbe para a direita (padrão dos demais sprites)
    chaos_frames = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in chaos_frames]
    strip, cw, ch = build_strip(chaos_frames, align="bottom-center")
    strip.save(OUT_DIR / "black-chaos.png")
    print(f"black-chaos.png: {len(chaos_frames)} frames ({cw}x{ch})")

    # 15. Paladino Negro (10 frames: Mago Negro + Blader Notável -> fusão -> Paladino Negro + esfera roxa)
    paladin_boxes = [
        (480, 2378, 559, 2515),
        (571, 2378, 652, 2515),
        (1261, 2378, 1340, 2515),
        (1389, 2378, 1440, 2515),
        (1464, 2378, 1515, 2515),
        (1524, 2378, 1603, 2515),
        (1623, 2378, 1703, 2515),
        (1713, 2378, 1791, 2515),
        (1809, 2378, 1886, 2515),
        (1907, 2378, 1958, 2515),
    ]
    paladin_frames = [clean_crop(yugi, b, tighten_y=False) for b in paladin_boxes]
    strip, cw, ch = build_strip(paladin_frames, align="bottom-center")
    strip.save(OUT_DIR / "dark-paladin.png")
    print(f"dark-paladin.png: {len(paladin_frames)} frames ({cw}x{ch})")

    # 16. Dragão Brilhante de Olhos Azuis (sprite do dragão + 10 quadros da Nova Brilhante)
    shining_dragon = clean_crop(kaiba, (318, 3599, 439, 3735), tighten_y=True)
    strip, cw, ch = build_strip([shining_dragon], align="center")
    strip.save(OUT_DIR / "shining-dragon.png")
    print(f"shining-dragon.png: 1 frame ({cw}x{ch})")

    nova_boxes = [
        (469, 3599, 493, 3735),
        (503, 3599, 535, 3735),
        (553, 3599, 601, 3735),
        (619, 3599, 683, 3735),
        (699, 3599, 776, 3735),
        (798, 3599, 894, 3735),
        (902, 3599, 1026, 3735),
        (1037, 3599, 1159, 3735),
        (1168, 3599, 1270, 3735),
        (1280, 3599, 1400, 3735),
    ]
    nova_frames = [clean_crop(kaiba, b, tighten_y=True) for b in nova_boxes]
    strip, cw, ch = build_strip(nova_frames, align="center")
    strip.save(OUT_DIR / "shining-nova.png")
    print(f"shining-nova.png: {len(nova_frames)} frames ({cw}x{ch})")

    # 17. Dragão Negro de Olhos Vermelhos (3 frames do dragão + 7 frames da bola de fogo Inferno Fire Blast)
    redeyes_boxes = [
        (138, 2128, 221, 2232),
        (232, 2128, 315, 2232),
        (324, 2128, 407, 2232),
    ]
    redeyes_frames = [clean_crop(cartas_aleat, b, tighten_y=False) for b in redeyes_boxes]
    strip, cw, ch = build_strip(redeyes_frames, align="bottom-center")
    strip.save(OUT_DIR / "red-eyes.png")
    print(f"red-eyes.png: {len(redeyes_frames)} frames ({cw}x{ch})")

    redeyes_fire_boxes = [
        (437, 2128, 510, 2226),
        (526, 2128, 605, 2226),
        (621, 2128, 697, 2226),
        (710, 2128, 784, 2226),
        (799, 2128, 873, 2226),
        (904, 2128, 983, 2226),
        (1000, 2128, 1088, 2226),
    ]
    redeyes_fire_frames = [clean_crop(cartas_aleat, b, tighten_y=True) for b in redeyes_fire_boxes]
    strip, cw, ch = build_strip(redeyes_fire_frames, align="center")
    strip.save(OUT_DIR / "red-eyes-fire.png")
    print(f"red-eyes-fire.png: {len(redeyes_fire_frames)} frames ({cw}x{ch})")

    # 18. Blader Notável (5 frames: silhueta -> pose -> preparo -> corte -> grande corte ciano!)
    buster_boxes = [
        (132, 1225, 186, 1289),
        (195, 1225, 249, 1289),
        (258, 1225, 314, 1289),
        (322, 1225, 396, 1289),
        (399, 1225, 504, 1289),
    ]
    buster_frames = [clean_crop(cartas_aleat, b, tighten_y=False) for b in buster_boxes]
    buster_anchors = [27, 27, 28, 30, 56]
    strip, cw, ch = build_strip(buster_frames, align="custom-bottom", anchor_x_per_frame=buster_anchors)
    strip.save(OUT_DIR / "buster-blader.png")
    print(f"buster-blader.png: {len(buster_frames)} frames ({cw}x{ch})")

    # 19. Soldado do Lustro Negro (9 frames: silhueta -> postura -> corte crescente -> onda de chamas!)
    bls_boxes = [
        (525, 608, 565, 682),
        (573, 608, 613, 682),
        (621, 608, 669, 682),
        (679, 608, 727, 682),
        (732, 608, 785, 682),
        (794, 608, 883, 682),
        (890, 608, 1009, 682),
        (1016, 608, 1172, 682),
        (1342, 608, 1419, 682),
    ]
    bls_frames = [clean_crop(cartas_aleat, b, tighten_y=False) for b in bls_boxes]
    strip, cw, ch = build_strip(bls_frames, align="bottom-left")
    strip.save(OUT_DIR / "black-luster.png")
    print(f"black-luster.png: {len(bls_frames)} frames ({cw}x{ch})")

    # 20. Gaia, o Cavaleiro Impetuoso (4 frames: silhueta -> investida -> lança espiral!)
    gaia_boxes = [
        (133, 274, 219, 338),
        (226, 274, 312, 338),
        (320, 274, 421, 338),
        (430, 274, 533, 338),
    ]
    gaia_frames = [clean_crop(cartas_aleat, b, tighten_y=False) for b in gaia_boxes]
    strip, cw, ch = build_strip(gaia_frames, align="bottom-left")
    strip.save(OUT_DIR / "gaia.png")
    print(f"gaia.png: {len(gaia_frames)} frames ({cw}x{ch})")

    # 21. Dragão Milenar (8 frames: 3 esferas -> silhueta -> 3 poses -> grande baforada de fogo!)
    thousand_boxes = [
        (5467, 2707, 5524, 2817),
        (5534, 2707, 5609, 2817),
        (5620, 2707, 5707, 2817),
        (5727, 2707, 5788, 2817),
        (5795, 2707, 5856, 2817),
        (5864, 2707, 5925, 2817),
        (5936, 2707, 5998, 2817),
        # Dentro da moldura branca guia (x=6016..6312, y=2708..2816)
        (6016, 2708, 6312, 2816),
    ]
    thousand_frames = [clean_crop(cartas_aleat, b, tighten_y=False) for b in thousand_boxes]
    thousand_anchors = [f.width // 2 if i < 3 else 30 for i, f in enumerate(thousand_frames)]
    strip, cw, ch = build_strip(thousand_frames, align="custom-bottom", anchor_x_per_frame=thousand_anchors)
    strip.save(OUT_DIR / "thousand-dragon.png")
    print(f"thousand-dragon.png: {len(thousand_frames)} frames ({cw}x{ch})")

    # 22. Mago do Tempo (3 frames do mago + 6 frames de explosão temporal e raios dourados)
    time_boxes = [
        (5087, 2002, 5151, 2105),
        (5159, 2002, 5223, 2105),
        (5235, 2002, 5309, 2105),
    ]
    time_frames = [clean_crop(cartas_aleat, b, tighten_y=False) for b in time_boxes]
    strip, cw, ch = build_strip(time_frames, align="bottom-center")
    strip.save(OUT_DIR / "time-wizard.png")
    print(f"time-wizard.png: {len(time_frames)} frames ({cw}x{ch})")

    time_fx_boxes = [
        (5333, 2020, 5363, 2105),
        (5400, 2020, 5432, 2105),
        (5453, 2020, 5517, 2105),
        (5527, 2020, 5577, 2105),
        (5592, 2020, 5654, 2105),
        (5936, 2015, 6108, 2105),
    ]
    time_fx_frames = [clean_crop(cartas_aleat, b, tighten_y=True) for b in time_fx_boxes]
    strip, cw, ch = build_strip(time_fx_frames, align="center")
    strip.save(OUT_DIR / "time-magic.png")
    print(f"time-magic.png: {len(time_fx_frames)} frames ({cw}x{ch})")


if __name__ == "__main__":
    main()
