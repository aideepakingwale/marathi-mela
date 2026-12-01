"""Place cut-out dish photos (transparent PNG or WebP) on the Maharashtrian backdrop used on the site:
a cream Nauvari body with zari and rani buttis, a hirva kath with temple teeth top and bottom, and a soft shadow.

Usage: python scripts/maharashtrian_backdrop.py OUT_DIR cutout1.png [cutout2.webp ...]
Remove the background first (any background-removal tool), then run this. Output: 1600x1200 JPEGs ready to upload.
"""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CREAM = (250, 244, 232)
ZARI = (217, 169, 43)
ZARI_LIGHT = (245, 215, 122)
HIRVA = (29, 107, 63)
RANI = (179, 18, 92)

NAMES = [
    ["tambda-pandhra-rassa", "ukadiche-modak", "chicken-curry"],
    ["dabeli", "dahi-puri", "corn-cutlets"],
    ["dahi-wada", "dhokla", "vadas-for-vada-pav"],
    ["misal-solkadhi", "puri-chaat", "sabudana-khichdi"],
]


def rui_phool(d, cx, cy, r, petal=ZARI_LIGHT, inner=ZARI, centre=RANI):
    """A cotton-flower butti: four petals, four diagonal petals, a coloured centre."""
    for ang, col, rr in [(0, petal, r), (90, petal, r), (45, inner, r * 0.8), (135, inner, r * 0.8)]:
        t = math.radians(ang)
        for sgn in (1, -1):
            px, py = cx + sgn * math.cos(t) * rr * 0.55, cy + sgn * math.sin(t) * rr * 0.55
            d.ellipse([px - rr * 0.32, py - rr * 0.32, px + rr * 0.32, py + rr * 0.32], fill=col)
    d.ellipse([cx - r * 0.28, cy - r * 0.28, cx + r * 0.28, cy + r * 0.28], fill=centre)


def kath(width, height, ss):
    """A Nauvari kath (border) strip: zari edge, hirva band with buttis, accent line, temple teeth below."""
    W, H = width * ss, height * ss
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    u = H / 40  # design unit, same proportions as the website border
    d.rectangle([0, 0, W, 2 * u], fill=ZARI)
    d.rectangle([0, 2 * u, W, 19 * u], fill=HIRVA)
    d.rectangle([0, 19 * u, W, 20.5 * u], fill=ZARI)
    d.rectangle([0, 20.5 * u, W, 22 * u], fill=RANI)
    d.rectangle([0, 22 * u, W, 23 * u], fill=ZARI)
    step = 40 * u
    x = 0.0
    while x < W + step:
        for bx in (10 * u, 30 * u):
            rui_phool(d, x + bx, 10.5 * u, 7 * u)
        d.polygon([(x - 3 * u, 10.5 * u), (x, 7.5 * u), (x + 3 * u, 10.5 * u), (x, 13.5 * u)], fill=ZARI)
        for tx in range(4):
            x0 = x + tx * 10 * u
            d.polygon([(x0, 23 * u), (x0 + 10 * u, 23 * u), (x0 + 5 * u, 37 * u)], fill=HIRVA)
            d.line([(x0 + 1.5 * u, 23 * u), (x0 + 5 * u, 33 * u), (x0 + 8.5 * u, 23 * u)], fill=ZARI, width=max(1, int(0.8 * u)))
            d.ellipse([x0 + 4 * u, 25.5 * u, x0 + 6 * u, 27.5 * u], fill=ZARI_LIGHT)
        x += step
    return im.resize((width, height), Image.LANCZOS)


def backdrop(size):
    """Cream Nauvari body with buttis, kath along the top and bottom, a soft light in the middle."""
    W, H = size
    ss = 2
    bg = Image.new("RGB", (W * ss, H * ss), CREAM)
    d = ImageDraw.Draw(bg)
    gap = 68 * ss
    for row, y in enumerate(range(0, H * ss + gap, gap)):
        for x in range((row % 2) * gap // 2, W * ss + gap, gap):
            # alternate small zari rui-phool and rani dots, kept faint so the food stays the hero
            if (x // gap + row) % 2 == 0:
                rui_phool(d, x, y, 7 * ss, petal=(238, 219, 170), inner=(233, 208, 150), centre=(226, 170, 190))
            else:
                d.ellipse([x - 2.5 * ss, y - 2.5 * ss, x + 2.5 * ss, y + 2.5 * ss], fill=(233, 205, 214))
    bg = bg.resize((W, H), Image.LANCZOS).convert("RGBA")

    # gentle light from the centre, darker towards the edges, like a studio backdrop
    yy, xx = np.mgrid[0:H, 0:W]
    r = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
    shade = (np.clip(r - 0.35, 0, 1) * 38).astype(np.uint8)
    vign = Image.fromarray(np.dstack([np.full_like(shade, 90), np.full_like(shade, 55), np.full_like(shade, 30), shade]))
    bg = Image.alpha_composite(bg, vign)

    kh = int(H * 0.075)
    top = kath(W, kh, 3)
    bg.alpha_composite(top, (0, 0))
    bg.alpha_composite(top.transpose(Image.FLIP_TOP_BOTTOM), (0, H - kh))
    return bg, kh


def compose(piece, size=(1600, 1200), fill=0.74):
    W, H = size
    bg, kh = backdrop(size)
    avail_h = H - 2 * kh * 0.62
    scale = min(W * fill / piece.width, avail_h * 0.86 / piece.height)
    p = piece.resize((round(piece.width * scale), round(piece.height * scale)), Image.LANCZOS)
    x, y = (W - p.width) // 2, (H - p.height) // 2
    shadow = Image.new("RGBA", size, (0, 0, 0, 0))
    shadow.paste((50, 30, 15, 255), (x + int(W * 0.006), y + int(H * 0.025)), p.getchannel("A").point(lambda v: int(v * 0.42)))
    out = Image.alpha_composite(bg, shadow.filter(ImageFilter.GaussianBlur(H * 0.022)))
    out.alpha_composite(p, (x, y))
    return out.convert("RGB")



if __name__ == "__main__":
    out_dir, files = sys.argv[1], sys.argv[2:]
    os.makedirs(out_dir, exist_ok=True)
    for f in files:
        piece = Image.open(f).convert("RGBA")
        bbox = piece.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox()
        name = os.path.splitext(os.path.basename(f))[0] + ".jpg"
        compose(piece.crop(bbox)).save(os.path.join(out_dir, name), "JPEG", quality=86, optimize=True, progressive=True)
        print("saved", name)
