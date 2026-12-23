"""Give the sharpened ground sheets their grit back.

Real-ESRGAN treats asphalt and grass as noise and smooths them. These surfaces are made of
grit, so the fine detail comes from the original photo instead: the same sheet, tiled twice as
tight, high-passed, and laid over the enlarged original. Road color, normal and occlusion maps
use the same tiling, so a bump still lines up with the stone that makes it.

  uv run --with numpy --with pillow python tools/gpu/grain.py assets
"""
import sys

import numpy as np
from PIL import Image

root = sys.argv[1]
SIZE = 2048


def read(name):
    return np.asarray(Image.open(f'{root}/{name}.webp').convert('RGB'), np.float32) / 255


def resize(a, size):
    planes = [Image.fromarray(a[..., c]).resize((size, size), Image.BICUBIC) for c in range(3)]
    return np.stack([np.asarray(p) for p in planes], -1)


def enlarge(a):
    """Upscale with the sheet's own neighbors at the border, so it still tiles."""
    pad = 16
    k = SIZE // a.shape[0]
    big = resize(np.pad(a, ((pad, pad), (pad, pad), (0, 0)), mode='wrap'), SIZE + 2 * pad * k)
    return big[pad * k:-pad * k, pad * k:-pad * k]


def highpass(a):
    """Keep only what the 2x enlargement cannot hold: detail finer than half its resolution."""
    n = a.shape[0]
    f = np.fft.fftfreq(n)
    r = np.sqrt(f[:, None] ** 2 + f[None] ** 2)
    keep = np.clip((r - 0.12) / 0.12, 0, 1)[..., None]
    return np.real(np.fft.ifft2(np.fft.fft2(a, axes=(0, 1)) * keep, axes=(0, 1))).astype(np.float32)


def detail(a):
    g = a.mean(2)
    return float(np.abs(np.diff(g, axis=0)).mean() + np.abs(np.diff(g, axis=1)).mean())


for name, amount, normal, quality in (('road', 0.85, False, 82), ('lawn', 0.85, False, 80), ('grain', 0.8, True, 86), ('road-arm', 0.7, False, 82)):
    a = read(name)
    big = enlarge(a)
    y = big + amount * highpass(np.tile(a, (2, 2, 1)))
    if normal:
        v = y * 2 - 1
        v /= np.linalg.norm(v, axis=2, keepdims=True) + 1e-6
        y = v * 0.5 + 0.5
    out = Image.fromarray((np.clip(y, 0, 1) * 255 + 0.5).astype(np.uint8))
    out.save(f'{root}/{name}-hd.webp', quality=quality, method=6)
    final = np.asarray(Image.open(f'{root}/{name}-hd.webp').convert('RGB'), np.float32) / 255
    seam = np.abs(final[:, 0] - final[:, -1]).mean() / np.abs(final[:, 1] - final[:, 0]).mean()
    print(name, a.shape[:2], '->', final.shape[:2], 'detail x', round(detail(final) / detail(big), 2), 'seam', round(float(seam), 2))
