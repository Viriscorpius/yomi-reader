from pathlib import Path

from PIL import Image, ImageEnhance, ImageOps, ImageDraw, ImageFont

SOURCE = Path("design-previews/reference-paper-generated.png")
OUT_DIR = Path("design-previews/reference-paper-options")
OUT_DIR.mkdir(parents=True, exist_ok=True)

W, H = 560, 720


def tint(image: Image.Image, base_hex: str, strength: float, contrast: float, brightness: float) -> Image.Image:
    gray = ImageOps.grayscale(image.resize((W, H)))
    textured = ImageOps.colorize(gray, black="#8f8878", white="#fffdf7")
    base = Image.new("RGB", (W, H), base_hex)
    mixed = Image.blend(base, textured, strength)
    mixed = ImageEnhance.Contrast(mixed).enhance(contrast)
    return ImageEnhance.Brightness(mixed).enhance(brightness)


samples = [
    ("A", "Reference Soft White", "#f4f2ea", 0.78, 1.08, 1.04),
    ("B", "Reference Neutral Paper", "#eee9dc", 0.88, 1.14, 1.01),
    ("C", "Reference Cream Page", "#f0e5cc", 0.80, 1.08, 1.03),
    ("D", "Reference Printed Page", "#e8e1d2", 0.94, 1.18, 0.99),
]

source = Image.open(SOURCE).convert("RGB")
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
    page = tint(source, base, strength, contrast, brightness)
    file_name = f"{letter.lower()}-{name.lower().replace(' ', '-')}.png"
    page.save(OUT_DIR / file_name)

    x, y = positions[index]
    draw.text((x, y), f"{letter}  {name}", fill="#33291f", font=font_title)
    sheet.paste(page, (x, y + 48))
    draw.rectangle((x, y + 48, x + W - 1, y + 48 + H - 1), outline="#7c705e", width=1)

    text_y = y + 148
    for line in lines:
        draw.text((x + 70, text_y), line, fill="#30271f", font=font_body)
        text_y += 50
    draw.text((x + 70, y + 650), "Based on your reference: normal matte book paper", fill="#675846", font=font_small)

sheet.save("design-previews/reference-paper-options.png")
print(Path("design-previews/reference-paper-options.png").resolve())
