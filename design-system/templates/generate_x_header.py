#!/usr/bin/env python3
"""
Sebanne Warm Atelier (Plan B) — X Article Header Generator (1500x600 / 5:2)

Reads colors directly from design-system/tokens.json so X article headers stay
100% consistent with the portfolio site and BOOTH thumbnails.

Usage:
  py -3 generate_x_header.py \
    --series "【VRC改変お助け録 #3】" \
    --line "見出し1行目" \
    --line "見出し2行目" \
    -o out.png
"""
from __future__ import annotations

import argparse
import json
import math
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
TOKENS_PATH = ROOT / "tokens.json"

DEFAULT_FONT_CANDIDATES = [
    ROOT.parent / "assets" / "fonts" / "ZenMaruGothic-Bold.ttf",
    Path(r"C:\Windows\Fonts\meiryob.ttc"),
    Path(r"C:\Windows\Fonts\YuGothB.ttc"),
]


def hex_to_rgb(hex_color: str) -> tuple[int, int, int]:
    h = hex_color.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def resolve_font(custom_font: str | None) -> Path:
    if custom_font:
        p = Path(custom_font)
        if p.is_file():
            return p
        raise FileNotFoundError(f"Font not found: {p}")
    env_dir = os.environ.get("SEBANNE_FONT_DIR")
    if env_dir:
        env_cand = Path(env_dir) / "ZenMaruGothic-Bold.ttf"
        if env_cand.is_file():
            return env_cand
    for cand in DEFAULT_FONT_CANDIDATES:
        if cand.is_file():
            return cand
    raise FileNotFoundError("No Japanese bold font found. Pass --font <path> or set SEBANNE_FONT_DIR.")


def make_radial_bg(width: int, height: int, center_rgb: tuple[int, int, int], edge_rgb: tuple[int, int, int]) -> Image.Image:
    img = Image.new("RGB", (width, height))
    pixels = img.load()
    cx, cy = width / 2.0, height / 2.0
    max_dist = math.hypot(cx, cy)
    for y in range(height):
        dy = (y - cy) * 1.15
        for x in range(width):
            dx = x - cx
            t = min(1.0, math.hypot(dx, dy) / max_dist)
            t = t * t * (3.0 - 2.0 * t)
            r = int(center_rgb[0] + (edge_rgb[0] - center_rgb[0]) * t)
            g = int(center_rgb[1] + (edge_rgb[1] - center_rgb[1]) * t)
            b = int(center_rgb[2] + (edge_rgb[2] - center_rgb[2]) * t)
            pixels[x, y] = (r, g, b)
    return img


def draw_centered_text(draw: ImageDraw.ImageDraw, y_center: float, text: str, font: ImageFont.FreeTypeFont, fill: tuple[int, int, int], width: int) -> int:
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    x = (width - tw) / 2.0 - bbox[0]
    y = y_center - th / 2.0 - bbox[1]
    draw.text((x, y), text, font=font, fill=fill)
    return tw


def render_x_header(
    out_path: Path,
    series_text: str,
    subtitle_lines: list[str] | None = None,
    font_path: Path | None = None,
) -> Path:
    tokens = json.loads(TOKENS_PATH.read_text(encoding="utf-8"))
    xf = tokens["colors"]["xArticleFrame"]
    spec = tokens["mediaSpecs"]["xArticleHeader"]
    width, height = int(spec["width"]), int(spec["height"])
    card_inner_max_w = width - 76 * 2 - 80

    bg = make_radial_bg(width, height, hex_to_rgb(xf["bgCenter"]), hex_to_rgb(xf["bgEdge"])).convert("RGBA")

    scale = 4
    overlay = Image.new("RGBA", (width * scale, height * scale), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    mx, my = 76 * scale, 56 * scale
    cbox = [mx, my, (width - 76) * scale, (height - 56) * scale]
    odraw.rounded_rectangle(cbox, radius=32 * scale, fill=hex_to_rgb(xf["cardFill"]) + (255,))
    overlay_small = overlay.resize((width, height), Image.Resampling.LANCZOS)
    img = Image.alpha_composite(bg, overlay_small).convert("RGB")
    draw = ImageDraw.Draw(img)

    fp = font_path or resolve_font(None)
    font_title = ImageFont.truetype(str(fp), 68)
    draw_centered_text(draw, y_center=172, text=series_text, font=font_title, fill=hex_to_rgb(xf["titleInk"]), width=width)

    line_w = 1120
    line_x0 = (width - line_w) // 2
    line_y = 262
    draw.line([(line_x0, line_y), (line_x0 + line_w, line_y)], fill=hex_to_rgb(xf["divider"]), width=2)

    if subtitle_lines:
        sub_size = 46
        font_sub = ImageFont.truetype(str(fp), sub_size)
        while sub_size >= 30:
            font_sub = ImageFont.truetype(str(fp), sub_size)
            max_tw = max(
                (draw.textbbox((0, 0), ln, font=font_sub)[2] - draw.textbbox((0, 0), ln, font=font_sub)[0])
                for ln in subtitle_lines
            )
            if max_tw <= card_inner_max_w:
                break
            sub_size -= 2
        line_spacing = int(sub_size * 1.56)
        total_h = (len(subtitle_lines) - 1) * line_spacing
        start_y = 403 - total_h / 2.0
        for i, line in enumerate(subtitle_lines):
            draw_centered_text(
                draw,
                y_center=start_y + i * line_spacing,
                text=line,
                font=font_sub,
                fill=hex_to_rgb(xf["subtitleInk"]),
                width=width,
            )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, "PNG")
    return out_path


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate Sebanne Warm Atelier X Article Header (1500x600)")
    parser.add_argument("--series", required=True, help="Top series heading, e.g. 【VRC改変お助け録 #3】")
    parser.add_argument("--line", action="append", default=[], help="Subtitle line (repeatable)")
    parser.add_argument("-o", "--output", required=True, help="Output PNG path")
    parser.add_argument("--font", default=None, help="Optional custom TTF/TTC path")
    args = parser.parse_args()

    out = render_x_header(
        out_path=Path(args.output),
        series_text=args.series,
        subtitle_lines=args.line or None,
        font_path=resolve_font(args.font),
    )
    print(f"Generated: {out}")


if __name__ == "__main__":
    main()
