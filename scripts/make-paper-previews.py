from pathlib import Path
import math
import random

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

OUT_DIR = Path("design-previews/normal-paper")
OUT_DIR.mkdir(parents=True, exist_ok=True)

W, H = 560, 720


def rgb(hex_color: str) -> tuple[int, int, int]:
    hex_color = hex_color.lstrip("#")
    return tuple(int(hex_color[i : i + 2], 16) for i in (0, 2, 4))


def make_paper(
    base_hex: str,
    fiber_hex: str,
    grain_amount: float,
    fleck_amount: float,
    wave_amount: float,
    seed: int,
) -> Image.Image:
    rng = random.Random(seed)
    base = Image.new("RGB", (W, H), base_hex)
    base_pixels = base.load()

    cloud = Image.effect_noise((W, H), 38).convert("L").filter(ImageFilter.GaussianBlur(18))
    cloud = ImageEnhance.Contrast(cloud).enhance(0.55)
    paper = Image.new("RGB", (W, H), base_hex)
    paper_pixels = paper.load()

    for y in range(H):
        for x in range(W):
            cloud_delta = cloud.getpixel((x, y)) - 128
            wave_delta = math.sin((x + y * 0.37) / 57.0 + seed) * wave_amount * 18
            delta = int(cloud_delta * grain_amount + wave_delta)
            r, g, b = base_pixels[x, y]
            paper_pixels[x, y] = (
                max(0, min(255, r + delta)),
                max(0, min(255, g + delta)),
                max(0, min(255, b + delta)),
            )

    draw = ImageDraw.Draw(paper, "RGBA")
    fr, fg, fb = rgb(fiber_hex)

    for _ in range(1250):
        x = rng.randrange(W)
        y = rng.randrange(H)
        length = rng.uniform(4, 22)
        angle = rng.gauss(0.08, 0.75)
        alpha = rng.randrange(9, 24)
        width = 1 if rng.random() < 0.92 else 2
        draw.line(
            (x, y, x + math.cos(angle) * length, y + math.sin(angle) * length),
            fill=(fr, fg, fb, alpha),
            width=width,
        )

    for _ in range(int(W * H * fleck_amount / 3.5)):
        x = rng.randrange(W)
        y = rng.randrange(H)
        radius = rng.choice([1, 1, 1, 2])
        alpha = rng.randrange(10, 34)
        shade = rng.randrange(-8, 20)
        draw.ellipse(
            (x, y, x + radius, y + radius),
            fill=(
                max(0, min(255, fr + shade)),
                max(0, min(255, fg + shade)),
                max(0, min(255, fb + shade)),
                alpha,
            ),
        )

    return paper.filter(ImageFilter.GaussianBlur(0.18))


samples = [
    ("A", "Soft Copy Paper", "#f8f6ee", "#bdb4a4", 0.20, 0.018, 0.18),
    ("B", "Paperback Cream", "#f0e5cc", "#b6a282", 0.22, 0.026, 0.20),
    ("C", "Clean Novel Paper", "#f5f0df", "#beb196", 0.16, 0.015, 0.14),
    ("D", "Aged Printer Paper", "#eadcc0", "#a8916f", 0.24, 0.035, 0.22),
    ("E", "Matte White Page", "#fbfaf4", "#c6c0b5", 0.14, 0.012, 0.12),
    ("F", "Warm Library Page", "#eee0c4", "#ae9977", 0.20, 0.022, 0.18),
]

font_title = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 26)
font_body = ImageFont.truetype("C:/Windows/Fonts/yumin.ttf", 25)
font_small = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 17)
lines = [
    "熊本県で起きた地震で、",
    "経済活動にも影響が広がっている。",
    "九州は半導体産業の集積地であり、",
    "工場の稼働停止が長引くと、",
    "様々な製品の供給が滞りかねない。",
]

sheet = Image.new("RGB", (1230, 2360), "#d4c9b7")
sheet_draw = ImageDraw.Draw(sheet)
positions = [(40, 42), (635, 42), (40, 805), (635, 805), (40, 1568), (635, 1568)]

for index, (letter, name, base, fiber, grain, fleck, wave) in enumerate(samples):
    page = make_paper(base, fiber, grain, fleck, wave, 100 + index)
    file_name = f"{letter.lower()}-{name.lower().replace(' ', '-')}.png"
    page.save(OUT_DIR / file_name)

    x, y = positions[index]
    sheet_draw.text((x, y), f"{letter}  {name}", fill="#33291f", font=font_title)
    sheet.paste(page, (x, y + 48))
    sheet_draw.rectangle((x, y + 48, x + W - 1, y + 48 + H - 1), outline="#7c705e", width=1)

    text_y = y + 148
    for line in lines:
        sheet_draw.text((x + 70, text_y), line, fill="#30271f", font=font_body)
        text_y += 50
    sheet_draw.text(
        (x + 70, y + 650),
        "Normal paper grain: subtle pulp, light flecks, soft fibers",
        fill="#675846",
        font=font_small,
    )

sheet.save("design-previews/normal-paper-options.png")
print(Path("design-previews/normal-paper-options.png").resolve())
