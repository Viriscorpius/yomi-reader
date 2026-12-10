from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFont, ImageOps

SOURCE = Path("design-previews/reference-paper-generated.png")
OUT_DIR = Path("design-previews/reference-paper-stronger-options")
OUT_DIR.mkdir(parents=True, exist_ok=True)

W, H = 560, 720


def make_variant(base_hex: str, strength: float, contrast: float, brightness: float) -> Image.Image:
    source = Image.open(SOURCE).convert("RGB").resize((W, H))
    gray = ImageOps.grayscale(source)
    textured = ImageOps.colorize(gray, black="#8a8272", white="#fffdf7")
    base = Image.new("RGB", (W, H), base_hex)
    mixed = Image.blend(base, textured, strength)
    mixed = ImageEnhance.Contrast(mixed).enhance(contrast)
    return ImageEnhance.Brightness(mixed).enhance(brightness)


samples = [
    ("A", "Soft White +10%", "#f4f2ea", 0.88, 1.18, 1.03),
    ("B", "Soft White +20%", "#f4f2ea", 0.96, 1.26, 1.02),
    ("C", "Cream Page +10%", "#f0e5cc", 0.90, 1.18, 1.02),
    ("D", "Cream Page +20%", "#f0e5cc", 0.98, 1.28, 1.01),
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

sheet = Image.new("RGB", (1230, 1560), "#d4c9b7")
draw = ImageDraw.Draw(sheet)
positions = [(40, 42), (635, 42), (40, 805), (635, 805)]

for index, (letter, name, base, strength, contrast, brightness) in enumerate(samples):
    page = make_variant(base, strength, contrast, brightness)
    file_name = f"{letter.lower()}-{name.lower().replace(' ', '-').replace('+', 'plus')}.png"
    page.save(OUT_DIR / file_name)

    x, y = positions[index]
    draw.text((x, y), f"{letter}  {name}", fill="#33291f", font=font_title)
    sheet.paste(page, (x, y + 48))
    draw.rectangle((x, y + 48, x + W - 1, y + 48 + H - 1), outline="#7c705e", width=1)

    text_y = y + 148
    for line in lines:
        draw.text((x + 70, text_y), line, fill="#30271f", font=font_body)
        text_y += 50
    draw.text((x + 70, y + 650), "Same paper, stronger visible grain", fill="#675846", font=font_small)

sheet.save("design-previews/reference-paper-stronger-options.png")
print(Path("design-previews/reference-paper-stronger-options.png").resolve())
