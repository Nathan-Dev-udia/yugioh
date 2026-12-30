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
MAIS_ALEAT_PATH = ROOT / "public" / "maisaleatorios.png"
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
    mais_aleat = Image.open(MAIS_ALEAT_PATH).convert("RGBA")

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

    # 23. Kuriboh (5 frames: silhueta -> 5 silhuetas -> 5 kuribohs -> 5 pulando -> 1 kuriboh)
    kuriboh_boxes = [
        (132, 2282, 153, 2338),
        (160, 2282, 211, 2338),
        (218, 2282, 269, 2338),
        (280, 2282, 333, 2338),
        (353, 2282, 374, 2338),
    ]
    kuriboh_frames = [clean_crop(cartas_aleat, b, tighten_y=True) for b in kuriboh_boxes]
    strip, cw, ch = build_strip(kuriboh_frames, align="center")
    strip.save(OUT_DIR / "kuriboh.png")
    print(f"kuriboh.png: {len(kuriboh_frames)} frames ({cw}x{ch})")

    # 24. Maga da Fé (3 frames: silhueta -> pose -> erguendo o cajado)
    mof_boxes = [
        (145, 2148, 174, 2217),
        (185, 2148, 214, 2217),
        (223, 2148, 257, 2217),
    ]
    mof_frames = [clean_crop(mais_aleat, b, tighten_y=False) for b in mof_boxes]
    strip, cw, ch = build_strip(mof_frames, align="bottom-center")
    strip.save(OUT_DIR / "magician-of-faith.png")
    print(f"magician-of-faith.png: {len(mof_frames)} frames ({cw}x{ch})")

    # 25. Ceifeiro de Espíritos (5 frames: silhueta -> postura -> grande corte de foice -> pós-corte -> recuo)
    reaper_boxes = [
        (2536, 1891, 2600, 2013),
        (2605, 1891, 2669, 2013),
        (2683, 1891, 2799, 2013),
        (2805, 1891, 2899, 2013),
        (2900, 1891, 2996, 2013),
    ]
    reaper_frames = [clean_crop(mais_aleat, b, tighten_y=False) for b in reaper_boxes]
    reaper_anchors = [30, 30, 36, 36, 46]
    strip, cw, ch = build_strip(reaper_frames, align="custom-bottom", anchor_x_per_frame=reaper_anchors)
    strip.save(OUT_DIR / "spirit-reaper.png")
    print(f"spirit-reaper.png: {len(reaper_frames)} frames ({cw}x{ch})")

    # 26. Marshmallon (2 frames do corpo + 8 frames de explosão de fogo e fumaça)
    marsh_boxes = [
        (129, 3005, 157, 3038),
        (159, 3005, 187, 3038),
    ]
    marsh_frames = [clean_crop(cartas_aleat, b, tighten_y=False) for b in marsh_boxes]
    strip, cw, ch = build_strip(marsh_frames, align="bottom-center")
    strip.save(OUT_DIR / "marshmallon.png")
    print(f"marshmallon.png: {len(marsh_frames)} frames ({cw}x{ch})")

    marsh_boom_boxes = [
        (195, 2982, 220, 3038),
        (228, 2982, 262, 3038),
        (271, 2982, 317, 3038),
        (321, 2982, 367, 3038),
        (374, 2982, 416, 3038),
        (424, 2982, 457, 3038),
        (465, 2982, 497, 3038),
        (507, 2982, 538, 3038),
    ]
    marsh_boom_frames = [clean_crop(cartas_aleat, b, tighten_y=True) for b in marsh_boom_boxes]
    strip, cw, ch = build_strip(marsh_boom_frames, align="center")
    strip.save(OUT_DIR / "marshmallon-boom.png")
    print(f"marshmallon-boom.png: {len(marsh_boom_frames)} frames ({cw}x{ch})")

    # 27. Escudo do Milênio (2 frames: silhueta + escudo dourado)
    shield_boxes = [
        (2523, 38, 2585, 112),
        (2590, 38, 2652, 112),
    ]
    shield_frames = [clean_crop(mais_aleat, b, tighten_y=False) for b in shield_boxes]
    strip, cw, ch = build_strip(shield_frames, align="bottom-center")
    strip.save(OUT_DIR / "millennium-shield.png")
    print(f"millennium-shield.png: {len(shield_frames)} frames ({cw}x{ch})")

    # 28. Soldado Pinguim (4 frames: silhueta -> pose -> corte gelo 1 -> corte gelo 2)
    penguin_boxes = [
        (2530, 160, 2564, 203),
        (2568, 160, 2602, 203),
        (2604, 160, 2651, 203),
        (2655, 160, 2712, 203),
    ]
    penguin_frames = [clean_crop(mais_aleat, b, tighten_y=False) for b in penguin_boxes]
    penguin_anchors = [16, 16, 18, 20]
    strip, cw, ch = build_strip(penguin_frames, align="custom-bottom", anchor_x_per_frame=penguin_anchors)
    strip.save(OUT_DIR / "penguin-soldier.png")
    print(f"penguin-soldier.png: {len(penguin_frames)} frames ({cw}x{ch})")

    # 29. Elfa Mística (5 frames da elfa + 5 frames de brilhos celestes)
    elf_boxes = [
        (133, 985, 165, 1051),
        (171, 985, 203, 1051),
        (209, 985, 241, 1051),
        (245, 985, 277, 1051),
        (280, 985, 311, 1051),
    ]
    elf_frames = [clean_crop(cartas_aleat, b, tighten_y=False) for b in elf_boxes]
    strip, cw, ch = build_strip(elf_frames, align="bottom-center")
    strip.save(OUT_DIR / "mystical-elf.png")
    print(f"mystical-elf.png: {len(elf_frames)} frames ({cw}x{ch})")

    elf_fx_boxes = [
        (355, 992, 383, 1046),
        (395, 992, 427, 1046),
        (442, 992, 465, 1046),
        (476, 992, 498, 1046),
        (505, 992, 526, 1046),
    ]
    elf_fx_frames = [clean_crop(cartas_aleat, b, tighten_y=True) for b in elf_fx_boxes]
    strip, cw, ch = build_strip(elf_fx_frames, align="center")
    strip.save(OUT_DIR / "mystical-elf-fx.png")
    print(f"mystical-elf-fx.png: {len(elf_fx_frames)} frames ({cw}x{ch})")

    # 30. Guardião Celta (6 frames: silhueta -> postura -> avanço -> corte 1 -> grande corte ciano -> pose final)
    celtic_boxes = [
        (132, 151, 173, 197),
        (179, 151, 220, 197),
        (222, 151, 266, 197),
        (268, 151, 311, 197),
        (312, 151, 379, 197),
        (380, 151, 436, 197),
    ]
    celtic_frames = [clean_crop(cartas_aleat, b, tighten_y=False) for b in celtic_boxes]
    celtic_anchors = [19, 19, 20, 20, 22, 22]
    strip, cw, ch = build_strip(celtic_frames, align="custom-bottom", anchor_x_per_frame=celtic_anchors)
    strip.save(OUT_DIR / "celtic-guardian.png")
    print(f"celtic-guardian.png: {len(celtic_frames)} frames ({cw}x{ch})")

    # 31. La Jinn, o Gênio Místico da Lâmpada (6 frames do gênio + 4 frames da rajada de vento)
    lajinn_boxes = [
        (2521, 2618, 2583, 2687),
        (2583, 2618, 2643, 2687),
        (2643, 2618, 2703, 2687),
        (2704, 2618, 2786, 2687),
        (2788, 2618, 2853, 2687),
        (2863, 2618, 2933, 2687),
    ]
    lajinn_frames = [clean_crop(cartas_aleat, b, tighten_y=False) for b in lajinn_boxes]
    strip, cw, ch = build_strip(lajinn_frames, align="bottom-center")
    strip.save(OUT_DIR / "la-jinn.png")
    print(f"la-jinn.png: {len(lajinn_frames)} frames ({cw}x{ch})")

    lajinn_wind_boxes = [
        (2955, 2618, 3022, 2684),
        (3045, 2618, 3092, 2684),
        (3105, 2618, 3176, 2684),
        (3204, 2618, 3275, 2684),
    ]
    lajinn_wind_frames = [clean_crop(cartas_aleat, b, tighten_y=True) for b in lajinn_wind_boxes]
    strip, cw, ch = build_strip(lajinn_wind_frames, align="center")
    strip.save(OUT_DIR / "la-jinn-wind.png")
    print(f"la-jinn-wind.png: {len(lajinn_wind_frames)} frames ({cw}x{ch})")

    # 32. Força do Espelho (10 frames: anel -> domo de barreira -> brilho rosa -> dissipando)
    mirror_boxes = [
        (5097, 1188, 5166, 1277),
        (5179, 1188, 5265, 1277),
        (5266, 1188, 5351, 1277),
        (5370, 1188, 5522, 1277),
        (5530, 1188, 5682, 1277),
        (5701, 1188, 5851, 1277),
        (5866, 1188, 6016, 1277),
        (6031, 1188, 6183, 1277),
        (6190, 1188, 6342, 1277),
        (6352, 1188, 6506, 1277),
    ]
    mirror_frames = [clean_crop(mais_aleat, b, tighten_y=False) for b in mirror_boxes]
    strip, cw, ch = build_strip(mirror_frames, align="bottom-center")
    strip.save(OUT_DIR / "mirror-force.png")
    print(f"mirror-force.png: {len(mirror_frames)} frames ({cw}x{ch})")

    # 33. Espadas da Luz Reveladora (6 frames: faíscas -> espadas surgindo -> caindo -> cravadas -> sumindo)
    swords_boxes = [
        (5098, 1552, 5180, 1645),
        (5190, 1552, 5272, 1645),
        (5288, 1552, 5365, 1645),
        (5384, 1552, 5466, 1645),
        (5481, 1552, 5558, 1645),
        (5566, 1552, 5642, 1645),
    ]
    swords_frames = [clean_crop(mais_aleat, b, tighten_y=False) for b in swords_boxes]
    strip, cw, ch = build_strip(swords_frames, align="bottom-center")
    strip.save(OUT_DIR / "swords-of-light.png")
    print(f"swords-of-light.png: {len(swords_frames)} frames ({cw}x{ch})")

    # 34. Tufão Espacial Místico (7 frames do tornado girando)
    mst_boxes = [
        (5089, 22, 5132, 122),
        (5146, 22, 5193, 122),
        (5207, 22, 5261, 122),
        (5268, 22, 5317, 122),
        (5326, 22, 5371, 122),
        (5382, 22, 5426, 122),
        (5443, 22, 5461, 122),
    ]
    mst_frames = [clean_crop(mais_aleat, b, tighten_y=False) for b in mst_boxes]
    strip, cw, ch = build_strip(mst_frames, align="bottom-center")
    strip.save(OUT_DIR / "mystical-typhoon.png")
    print(f"mystical-typhoon.png: {len(mst_frames)} frames ({cw}x{ch})")

    # 35. Reviver Monstro (12 frames: Ankh azul girando com brilhos -> orbe de luz -> estrelas)
    reborn_boxes = [
        (2525, 1687, 2607, 1782),
        (2625, 1687, 2697, 1782),
        (2713, 1687, 2784, 1782),
        (2795, 1687, 2863, 1782),
        (2876, 1687, 2932, 1782),
        (2946, 1687, 3004, 1782),
        (3013, 1687, 3091, 1782),
        (3109, 1687, 3159, 1782),
        (3170, 1687, 3222, 1782),
        (3230, 1687, 3266, 1782),
        (3274, 1687, 3348, 1782),
        (3361, 1687, 3434, 1782),
    ]
    reborn_frames = [clean_crop(mais_aleat, b, tighten_y=False) for b in reborn_boxes]
    strip, cw, ch = build_strip(reborn_frames, align="center")
    strip.save(OUT_DIR / "monster-reborn.png")
    print(f"monster-reborn.png: {len(reborn_frames)} frames ({cw}x{ch})")

    # 36. Anel da Destruição (3 frames do anel de granadas + 8 frames da bola de fogo)
    ring_boxes = [
        (2518, 1567, 2548, 1605),
        (2549, 1567, 2580, 1605),
        (2581, 1567, 2613, 1605),
    ]
    ring_frames = [clean_crop(mais_aleat, b, tighten_y=True) for b in ring_boxes]
    strip, cw, ch = build_strip(ring_frames, align="center")
    strip.save(OUT_DIR / "ring-of-destruction.png")
    print(f"ring-of-destruction.png: {len(ring_frames)} frames ({cw}x{ch})")

    ring_fire_boxes = [
        (2618, 1573, 2654, 1605),
        (2655, 1573, 2691, 1605),
        (2693, 1573, 2727, 1605),
        (2729, 1573, 2773, 1605),
        (2775, 1573, 2833, 1605),
        (2836, 1573, 2888, 1605),
        (2891, 1573, 2942, 1605),
        (2943, 1573, 2980, 1605),
    ]
    ring_fire_frames = [clean_crop(mais_aleat, b, tighten_y=True) for b in ring_fire_boxes]
    strip, cw, ch = build_strip(ring_fire_frames, align="center")
    strip.save(OUT_DIR / "ring-fire.png")
    print(f"ring-fire.png: {len(ring_fire_frames)} frames ({cw}x{ch})")


if __name__ == "__main__":
    main()
