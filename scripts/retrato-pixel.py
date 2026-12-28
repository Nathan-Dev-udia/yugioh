"""Converte uma ilustração em retrato pixel art quadrado (96x96, 32 cores).

Uso: python scripts/retrato-pixel.py entrada.png saida.png [x y lado]
`x y lado` recortam um quadrado em pixels; sem eles, usa a imagem central.
Requer Pillow (pip install pillow).
"""
import sys
from PIL import Image, ImageEnhance

TAMANHO, CORES = 96, 32

entrada, saida, *corte = sys.argv[1:]
img = Image.open(entrada).convert("RGB")
if corte:
    x, y, lado = map(int, corte)
else:
    lado = min(img.size)
    x, y = (img.width - lado) // 2, (img.height - lado) // 2
img = img.crop((x, y, x + lado, y + lado))
img = ImageEnhance.Contrast(ImageEnhance.Color(img).enhance(1.15)).enhance(1.12)
img = img.resize((TAMANHO, TAMANHO), Image.BOX)
img.quantize(CORES, method=Image.MEDIANCUT, dither=Image.NONE).save(saida)
