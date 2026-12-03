#!/usr/bin/env python3
"""
Generate static PNG assets (88x31 mini banner & 1200x630 OGP card) and sync
design-system/tokens.css into public/design-tokens.css.
"""
from __future__ import annotations

import json
import os
import shutil
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parent.parent
DS_DIR = REPO_ROOT / "design-system"
PUBLIC_DIR = REPO_ROOT / "public"
ASSETS_DIR = PUBLIC_DIR / "assets"
TOKENS = json.loads((DS_DIR / "tokens.json").read_text(encoding="utf-8"))


def _resolve_font(env_var: str, filename: str, fallbacks: list[Path]) -> Path:
    custom_dir = os.environ.get(env_var)
    candidates: list[Path] = []
    if custom_dir:
        candidates.append(Path(custom_dir) / filename)
    candidates.append(REPO_ROOT / "assets" / "fonts" / filename)
    candidates.extend(fallbacks)
    for cand in candidates:
        if cand.is_file():
            return cand
    raise FileNotFoundError(
        f"Font not found: {filename}. Set {env_var} to a directory containing {filename}."
    )


FONT_BLACK = _resolve_font(
    "SEBANNE_FONT_DIR",
    "ZenMaruGothic-Black.ttf",
    [Path(r"C:\Windows\Fonts\meiryob.ttc"), Path(r"C:\Windows\Fonts\YuGothB.ttc")],
)
FONT_BOLD = _resolve_font(
    "SEBANNE_FONT_DIR",
    "ZenMaruGothic-Bold.ttf",
    [Path(r"C:\Windows\Fonts\meiryob.ttc"), Path(r"C:\Windows\Fonts\YuGothB.ttc")],
)
FONT_MEDIUM = _resolve_font(
    "SEBANNE_FONT_DIR",
    "ZenMaruGothic-Medium.ttf",
    [Path(r"C:\Windows\Fonts\meiryo.ttc"), Path(r"C:\Windows\Fonts\YuGothM.ttc")],
)


def hex_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def sync_tokens_css() -> None:
    shutil.copy2(DS_DIR / "tokens.css", PUBLIC_DIR / "design-tokens.css")


def build_mini_banner_png() -> Path:
    scale = 4
    w, h = 88 * scale, 31 * scale
    c = TOKENS["colors"]
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Outer cream rounded card
    d.rounded_rectangle(
        [2, 2, w - 3, h - 3],
        radius=5 * scale,
        fill=hex_rgb(c["canvas"]["cream"]) + (255,),
        outline=hex_rgb(c["ink"]["primary"]) + (255,),
        width=2 * scale,
    )
    # Left orange strip
    d.rounded_rectangle(
        [4 * scale, 4 * scale, 16 * scale, h - 4 * scale],
        radius=3 * scale,
        fill=hex_rgb(c["accent"]["orange"]) + (255,),
        outline=hex_rgb(c["ink"]["primary"]) + (255,),
        width=scale,
    )
    # Two dots inside orange strip
    d.ellipse([7 * scale, 8 * scale, 13 * scale, 14 * scale], fill=hex_rgb(c["surface"]["paper"]) + (255,), outline=hex_rgb(c["ink"]["primary"]) + (255,), width=scale)
    d.ellipse([7.5 * scale, 18 * scale, 12.5 * scale, 23 * scale], fill=hex_rgb(c["accent"]["leaf"]) + (255,), outline=hex_rgb(c["ink"]["primary"]) + (255,), width=scale)

    f_main = ImageFont.truetype(str(FONT_BLACK), 11 * scale)
    f_sub = ImageFont.truetype(str(FONT_BOLD), 6.5 * scale)
    d.text((20 * scale, 3.5 * scale), "sebanne", font=f_main, fill=hex_rgb(c["ink"]["primary"]))
    d.text((21 * scale, 18.5 * scale), "ATELIER", font=f_sub, fill=hex_rgb(c["ink"]["brown"]))

    # Leaf dot on bottom right
    d.ellipse([76 * scale, 20 * scale, 81 * scale, 25 * scale], fill=hex_rgb(c["accent"]["leaf"]) + (255,))

    out_img = img.resize((88, 31), Image.Resampling.LANCZOS)
    out_path = ASSETS_DIR / "banner-88x31.png"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_img.save(out_path, "PNG")
    return out_path


def build_og_card_png() -> Path:
    w, h = 1200, 630
    c = TOKENS["colors"]
    img = Image.new("RGB", (w, h), hex_rgb(c["canvas"]["cream"]))
    d = ImageDraw.Draw(img)

    # Subtle dot grid
    dot_rgb = (224, 207, 184)
    for y in range(18, h, 24):
        for x in range(18, w, 24):
            d.ellipse([x - 1, y - 1, x + 1, y + 1], fill=dot_rgb)

    # Hard shadow + main craft paper card
    pad_x, pad_y = 76, 66
    card = [pad_x, pad_y, w - pad_x, h - pad_y]
    shadow = [card[0] + 12, card[1] + 12, card[2] + 12, card[3] + 12]
    d.rounded_rectangle(shadow, radius=28, fill=hex_rgb(c["ink"]["primary"]))
    d.rounded_rectangle(
        card,
        radius=28,
        fill=hex_rgb(c["surface"]["paper"]),
        outline=hex_rgb(c["ink"]["primary"]),
        width=5,
    )

    # Top eyebrow pill
    f_eyebrow = ImageFont.truetype(str(FONT_BOLD), 24)
    pill_box = [132, 118, 496, 168]
    d.rounded_rectangle(
        pill_box,
        radius=25,
        fill=hex_rgb(c["surface"]["tintTag"]),
        outline=hex_rgb(c["border"]["tag"]),
        width=2,
    )
    d.ellipse([152, 136, 166, 150], fill=hex_rgb(c["accent"]["orange"]))
    d.text((178, 127), "SEBANNE WARM ATELIER", font=f_eyebrow, fill=hex_rgb(c["ink"]["brownDeep"]))

    # Main title
    f_title = ImageFont.truetype(str(FONT_BLACK), 76)
    d.text((132, 198), "せばんぬ", font=f_title, fill=hex_rgb(c["ink"]["primary"]))
    f_en = ImageFont.truetype(str(FONT_BOLD), 42)
    d.text((466, 224), "/ sebanne studio", font=f_en, fill=hex_rgb(c["ink"]["brown"]))

    # Orange accent line
    d.rounded_rectangle([132, 304, 520, 314], radius=5, fill=hex_rgb(c["accent"]["orange"]))

    # Subtitle
    f_sub = ImageFont.truetype(str(FONT_BOLD), 30)
    d.text(
        (132, 344),
        "自分の「これ面倒だな....」を実験して形にし、",
        font=f_sub,
        fill=hex_rgb(c["ink"]["secondary"]),
    )
    d.text(
        (132, 388),
        "ついでにみんなへ配る個人工房。",
        font=f_sub,
        fill=hex_rgb(c["ink"]["secondary"]),
    )

    # Bottom tags
    tags = [
        ("VRChat 無料ツール", c["surface"]["tintLeaf"], c["accent"]["leafDeep"], "#B8CE9B"),
        ("AI観 & 変化ログ", c["surface"]["tintOrange"], c["ink"]["brownDeep"], c["accent"]["orangeSoft"]),
        ("相互リンク歓迎", c["canvas"]["creamDeep"], c["ink"]["primary"], c["border"]["medium"]),
    ]
    f_tag = ImageFont.truetype(str(FONT_BOLD), 23)
    tx = 132
    ty = 468
    for label, bg_hex, fg_hex, bd_hex in tags:
        bbox = d.textbbox((0, 0), label, font=f_tag)
        tw = bbox[2] - bbox[0]
        box = [tx, ty, tx + tw + 40, ty + 48]
        d.rounded_rectangle(box, radius=24, fill=hex_rgb(bg_hex), outline=hex_rgb(bd_hex), width=2)
        d.text((tx + 20, ty + 10), label, font=f_tag, fill=hex_rgb(fg_hex))
        tx += tw + 56

    out_path = ASSETS_DIR / "og-card.png"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, "PNG")
    return out_path


if __name__ == "__main__":
    sync_tokens_css()
    b = build_mini_banner_png()
    o = build_og_card_png()
    print(f"Synced tokens.css, generated: {b}, {o}")
