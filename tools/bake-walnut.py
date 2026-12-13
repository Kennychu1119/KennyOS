"""Bake original 1K base color, roughness and tangent normal maps for the desk."""
from pathlib import Path
from math import cos, sin, tau

from PIL import Image, ImageFilter

SIZE = 1024
DESTINATION = Path(__file__).resolve().parents[1] / "public" / "studio-assets"
DESTINATION.mkdir(parents=True, exist_ok=True)

height = Image.new("L", (SIZE, SIZE))
pixels = height.load()
for y in range(SIZE):
    v = y / SIZE
    for x in range(SIZE):
        u = x / SIZE
        warp = .014 * sin(tau * (u + 2 * v)) + .006 * cos(tau * (2 * u - 3 * v))
        fiber = v + warp
        slow = cos(tau * (4 * fiber + .21 * sin(tau * u)))
        annular = cos(tau * (17 * fiber + .16 * sin(tau * (u + v))))
        pores = sin(tau * (107 * fiber + .30 * cos(tau * (3 * u + v))))
        pixels[x, y] = int(128 + 34 * slow + 20 * annular + 6 * pores)

detail = height.filter(ImageFilter.GaussianBlur(.8)).load()
color = Image.new("RGB", height.size)
rough = Image.new("L", height.size)
normal = Image.new("RGB", height.size)
color_pixels, rough_pixels, normal_pixels = color.load(), rough.load(), normal.load()
for y in range(SIZE):
    for x in range(SIZE):
        t = (pixels[x, y] - 128) / 64
        color_pixels[x, y] = (round(112 + 18 * t), round(93 + 16 * t), round(80 + 14 * t))
        rough_pixels[x, y] = round(205 + 36 * t)
        dx = (detail[(x - 1) % SIZE, y] - detail[(x + 1) % SIZE, y]) / 720
        dy = (detail[x, (y + 1) % SIZE] - detail[x, (y - 1) % SIZE]) / 720
        normal_pixels[x, y] = (round(128 + dx * 127), round(128 + dy * 127), 255)

for image, name in [(color, "walnut-color.jpg"), (rough, "walnut-roughness.jpg"), (normal, "walnut-normal.png")]:
    target = DESTINATION / name
    if target.suffix == ".jpg":
        image.save(target, quality=88, optimize=True, subsampling=0)
    else:
        image.save(target, optimize=True)
    print(f"{target.name} · {target.stat().st_size} bytes")
