"""Sharpen every storefront and ground texture on the GPU with Real-ESRGAN x4plus (BSD-3).

The 4x result is folded back to at least 2x the original, which keeps real detail and drops
the network's plastic look. Tiling textures are padded with themselves so seams still match.
"""
import os
import urllib.request

import numpy as np
import torch
from PIL import Image
from spandrel import ModelLoader

OUT = '/content/textures'
os.makedirs(OUT, exist_ok=True)
BASE = 'https://media.githubusercontent.com/media/dillonmohr8777/agency-wars-save-momo-preview/b9d61f4464a27b3649c3074c737d5dd86d030ac5/assets/'
W = '/content/x4plus.pth'
if not os.path.exists(W):
    urllib.request.urlretrieve('https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth', W)
net = ModelLoader().load_from_file(W).cuda().eval().model.half()


def up4(a):
    """a: H W 3 float 0..1. Overlapping 4x inference."""
    x = torch.from_numpy(a).permute(2, 0, 1)[None].half().cuda()
    _, _, H, Wd = x.shape
    o = torch.zeros(1, 3, H * 4, Wd * 4)
    T, P = 384, 24
    for i in range(0, H, T):
        for j in range(0, Wd, T):
            t, l, b, r = max(0, i - P), max(0, j - P), min(H, i + T + P), min(Wd, j + T + P)
            with torch.no_grad():
                y = net(x[:, :, t:b, l:r]).float().cpu().clamp(0, 1)
            h, w = min(T, H - i), min(T, Wd - j)
            o[:, :, i * 4:(i + h) * 4, j * 4:(j + w) * 4] = y[:, :, (i - t) * 4:(i - t + h) * 4, (j - l) * 4:(j - l + w) * 4]
    return o[0].permute(1, 2, 0).numpy()


# final size, tiles, kind, quality
JOBS = {
    'frontages': ((4096, 2048), False, 'color', 80),
    'rowhomes': ((4096, 2048), False, 'color', 80),
    'road': ((2048, 2048), True, 'color', 80),
    'sidewalk': ((2048, 2048), True, 'color', 80),
    'lawn': ((2048, 2048), True, 'color', 76),
    'masonry': ((2048, 2048), True, 'color', 80),
    'grain': ((2048, 2048), True, 'normal', 84),
    'road-arm': ((2048, 2048), True, 'data', 80),
}


def detail(a):
    g = a.mean(2)
    return float(np.abs(np.diff(g, axis=0)).mean() + np.abs(np.diff(g, axis=1)).mean())


def to_image(v):
    return Image.fromarray((np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8))


for n, (size, tile, kind, q) in JOBS.items():
    f = f'/content/src-{n}.webp'
    if not os.path.exists(f):
        urllib.request.urlretrieve(BASE + n + '.webp', f)
    im = Image.open(f).convert('RGB')
    a = np.asarray(im, np.float32) / 255
    p = 48
    if tile:
        a = np.pad(a, ((p, p), (p, p), (0, 0)), mode='wrap')
    y = up4(a)
    if tile:
        y = y[p * 4:-p * 4, p * 4:-p * 4]
    full = (y.shape[1], y.shape[0])
    big = np.asarray(im.resize(full, Image.BICUBIC), np.float32) / 255

    def broad(v):
        small = to_image(v).resize((im.width // 4, im.height // 4), Image.BOX)
        return np.asarray(small.resize(full, Image.BICUBIC), np.float32) / 255

    # Keep the original color and broad shapes. Take only fine detail from the network.
    y = y - broad(y) + broad(big)
    if kind != 'color':
        y = 0.5 * y + 0.5 * big
    if kind == 'normal':
        v = y * 2 - 1
        v /= np.linalg.norm(v, axis=2, keepdims=True) + 1e-6
        y = v * 0.5 + 0.5
    r = to_image(y).resize(size, Image.LANCZOS)
    r.save(f'{OUT}/{n}-hd.webp', quality=q, method=6)
    plain = np.asarray(im.resize(size, Image.BICUBIC), np.float32) / 255
    gain = detail(np.asarray(r, np.float32) / 255) / detail(plain)
    print(n, im.size, '->', size, 'detail x', round(gain, 2), os.path.getsize(f'{OUT}/{n}-hd.webp'), flush=True)
print('DONE textures', flush=True)
