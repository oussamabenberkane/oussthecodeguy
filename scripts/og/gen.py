"""Link-preview images (1200x630) for the home page and every project.

    python scripts/og/gen.py

Titles, summaries and posters are read from src/lib/portfolio.ts, so run this
again after changing one of them there. Needs Pillow and Georgia (Windows/macOS).
"""
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFont

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public"
OUT = PUBLIC / "og"
SEA, INK, SOFT, LIME = (9, 37, 58), (248, 246, 238), (182, 198, 209), (189, 243, 69)
W, H, PAD = 1200, 630, 64

LOAD = """
import { projects } from "./src/lib/portfolio.ts";
import { projectSlug } from "./src/lib/case-studies.ts";
console.log(JSON.stringify(projects.map((p) => ({ slug: projectSlug(p.title), title: p.title, summary: p.summary, poster: p.poster }))));
"""


def font(size, face="georgia"):
    for path in (f"C:/Windows/Fonts/{face}.ttf", f"/System/Library/Fonts/Supplemental/{face.title()}.ttf"):
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    raise SystemExit(f"Font not found: {face}")


def wrap(draw, text, fnt, width):
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if line and draw.textlength(trial, font=fnt) > width:
            lines.append(line)
            line = word
        else:
            line = trial
    return lines + [line]


def cover(img, w, h, top=False, left=False):
    scale = max(w / img.width, h / img.height)
    img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    x, y = 0 if left else (img.width - w) // 2, 0 if top else (img.height - h) // 2
    return img.crop((x, y, x + w, y + h))


def write(canvas, draw, title, text, width):
    size = 76
    while size > 44 and max(draw.textlength(l, font=font(size)) for l in wrap(draw, title, font(size), width)) > width:
        size -= 4
    title_lines = wrap(draw, title, font(size), width)
    text_lines = wrap(draw, text, font(28, "arial"), width)
    height = len(title_lines) * size * 1.08 + 26 + len(text_lines) * 40
    y = (H - height) / 2
    draw.rectangle((PAD, y - 34, PAD + 56, y - 30), fill=LIME)
    for line in title_lines:
        draw.text((PAD, y), line, font=font(size), fill=INK)
        y += size * 1.08
    y += 26
    for line in text_lines:
        draw.text((PAD, y), line, font=font(28, "arial"), fill=SOFT)
        y += 40
    draw.text((PAD, H - 62), "oussamabenberkane.com", font=font(22, "arial"), fill=LIME)


def save(canvas, name):
    path = OUT / f"{name}.jpg"
    canvas.save(path, quality=84, optimize=True, progressive=True)
    print(f"{path.relative_to(ROOT)}  {path.stat().st_size // 1024} KB")


def project(p):
    canvas = Image.new("RGB", (W, H), SEA)
    frame = p["poster"].endswith("-poster.jpg")  # a video frame, not a page screenshot
    shot = cover(Image.open(PUBLIC / p["poster"].lstrip("/")).convert("RGB"), 680, 426, top=not frame, left=frame)
    mask = Image.new("L", shot.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, shot.width - 1, shot.height - 1), 14, fill=255)
    canvas.paste(ImageEnhance.Brightness(shot).enhance(0.94), (600, 102), mask)
    write(canvas, ImageDraw.Draw(canvas), p["title"], p["summary"], 480)
    save(canvas, p["slug"])


def home():
    photo = cover(Image.open(PUBLIC / "ouss-office.png").convert("RGB"), W, H)
    fade = Image.linear_gradient("L").rotate(90, expand=True).resize((W, H))  # dark on the left
    shade = fade.point(lambda v: int(min(255, max(0, (255 - v) * 1.55 - 40))))
    canvas = Image.composite(Image.new("RGB", (W, H), SEA), photo, shade)
    write(canvas, ImageDraw.Draw(canvas), "Oussama Benberkane", "Software engineer and product builder. Real estate, recruitment and online voting platforms.", 520)
    save(canvas, "home")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    run = subprocess.run(["node", "--input-type=module", "-e", LOAD], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    if run.returncode:
        raise SystemExit(run.stderr)
    home()
    for item in json.loads(run.stdout):
        project(item)
