"""Path trace the open-world city on a CUDA GPU with NVIDIA Warp (Apache 2.0).

Three maps, one texel every 0.4 m over 1640 x 1640 m, 20 x 20 blocks:
  sky     how much open sky reaches 0.2, 1.6 and 4.5 m above the ground
  bounce  daylight reflected off brick, awnings and pavement, with true sun shadows
  night   lamps and lit shop windows spilling onto the street, one bounce
"""
import json, os, sys, time
import numpy as np, warp as wp
from PIL import Image
wp.init(); D = 'cuda:0'; src = '/content/city'; out = '/content/light'; os.makedirs(out, exist_ok=True)
info = json.load(open(src + '/info.json')); S = 82.0; org = info['first'] * S; ext = info['count'] * S
P = np.fromfile(src + '/pos.bin', np.float32).reshape(-1, 3); I = np.fromfile(src + '/tri.bin', np.uint32).astype(np.int32)
C = np.fromfile(src + '/rgb.bin', np.float32).reshape(-1, 3); K = np.fromfile(src + '/tag.bin', np.float32).reshape(-1, 3)
tones = np.array(json.load(open('/content/facade-tones.json')), np.float32)
kind = K[:, 0].astype(int); u, y = K[:, 1], (1 - K[:, 2]) * 2048
row = np.select([y < 416, y < 736, y < 1152, y < 1472], [0, 1, 2, 3], 4); col = np.clip((u * 4).astype(int), 0, 3)
alb = np.clip(C, 0, 1).copy(); emi = np.zeros_like(C)
f = (kind == 2) & (row < 4); t = tones[row[f] * 4 + col[f]]
alb[f] = np.clip(C[f] * t[:, :3], 0, .85); shop = (row[f] % 2 == 1)[:, None]
emi[f] = t[:, 3:] * np.where(shop, 3.4, .42)
sign = (kind == 2) & (row == 4); emi[sign] = [.34, .26, .16]; alb[sign] = .3
lamp = kind == 3; emi[lamp] = np.clip(C[lamp], 0, 1) * 14
alb[kind == 1] *= .75
print('emitters', int(lamp.sum()), int(f.sum()), flush=True)
mesh = wp.Mesh(points=wp.array(P, dtype=wp.vec3, device=D), indices=wp.array(I, dtype=wp.int32, device=D))
A = wp.array(alb, dtype=wp.vec3, device=D); E = wp.array(emi, dtype=wp.vec3, device=D)
sun = np.array([-29, 43, -24], np.float32); sun /= np.linalg.norm(sun)

@wp.func
def cosdir(a: float, b: float):
    q = wp.sqrt(b); w = a * 6.2831853
    return wp.vec3(q * wp.cos(w), wp.sqrt(wp.max(0.0, 1.0 - b)), q * wp.sin(w))
@wp.func
def soft(e: wp.vec3):
    return wp.vec3(wp.min(e[0], 6.0), wp.min(e[1], 6.0), wp.min(e[2], 6.0))
@wp.kernel
def sky(m: wp.uint64, p: wp.array(dtype=wp.vec3), n: int, seed: int, o: wp.array(dtype=float)):
    i = wp.tid(); r = wp.rand_init(seed, i); s = float(0.0)
    for k in range(n):
        d = cosdir(wp.randf(r), wp.randf(r)); h = wp.mesh_query_ray(m, p[i], d, 95.0)
        if not h.result: s += 1.0
    o[i] = s / float(n)
@wp.kernel
def gather(m: wp.uint64, p: wp.array(dtype=wp.vec3), n: int, seed: int, sun: wp.vec3, A: wp.array(dtype=wp.vec3), E: wp.array(dtype=wp.vec3),
           day: wp.array(dtype=wp.vec3), night: wp.array(dtype=wp.vec3)):
    i = wp.tid(); r = wp.rand_init(seed, i); sd = wp.vec3(0.0, 0.0, 0.0); sn = wp.vec3(0.0, 0.0, 0.0)
    for k in range(n):
        d = wp.sample_unit_sphere_surface(r); h = wp.mesh_query_ray(m, p[i], d, 80.0)
        if h.result:
            nn = h.normal
            if wp.dot(nn, d) > 0.0: nn = -nn
            q = p[i] + d * h.t + nn * 0.02; al = A[h.face]; c = wp.dot(nn, sun); direct = float(0.0)
            if c > 0.0:
                s = wp.mesh_query_ray(m, q, sun, 140.0)
                if not s.result: direct = c
            sd = sd + wp.cw_mul(al, wp.vec3(3.05 * direct + 0.34, 2.72 * direct + 0.38, 2.1 * direct + 0.45))
            sn = sn + soft(E[h.face]); g = wp.sample_unit_sphere_surface(r)
            if wp.dot(g, nn) < 0.0: g = -g
            b = wp.mesh_query_ray(m, q, g, 40.0)
            if b.result: sn = sn + wp.cw_mul(al, soft(E[b.face])) * (2.0 * wp.dot(g, nn))
    day[i] = sd / float(n); night[i] = sn / float(n)

def grid(res, h):
    a = (np.arange(res) + .5) / res * ext + org; x, z = np.meshgrid(a, a)
    lx, lz = np.mod(x, S), np.mod(z, S); solid = (lx > 11.9) & (lx < 70.1) & (lz > 11.9) & (lz < 70.1)
    return np.stack([x, np.full_like(x, h), z], -1).astype(np.float32), ~solid
import torch, torch.nn.functional as F
def blur(v, ok, s):
    r = int(3 * s + 1); g = torch.exp(-torch.arange(-r, r + 1, dtype=torch.float32) ** 2 / (2 * s * s)).cuda(); g /= g.sum()
    x = torch.from_numpy(v * ok[..., None]).cuda().permute(2, 0, 1)[:, None]; w = torch.from_numpy(ok.astype(np.float32)).cuda()[None, None]
    c = lambda q: F.conv2d(F.conv2d(q, g[None, None, :, None], padding=(r, 0)), g[None, None, None], padding=(0, r))
    return (c(x) / c(w).clamp_min(1e-4))[:, 0].permute(1, 2, 0).cpu().numpy()
def fill(v, ok):
    """Push valid light under the buildings so a wall never samples black."""
    x = torch.from_numpy(v).cuda().permute(2, 0, 1)[None]; w = torch.from_numpy(ok.astype(np.float32)).cuda()[None, None]
    stack, a, b = [], x * w, w
    while a.shape[-1] > 4: stack.append((a, b)); a, b = F.avg_pool2d(a, 2), F.avg_pool2d(b, 2)
    y = a / b.clamp_min(1e-5)
    for a, b in reversed(stack):
        up = F.interpolate(y, size=a.shape[-2:], mode='bilinear', align_corners=False)
        y = torch.where(b > .02, a / b.clamp_min(1e-5), up)
    return y[0].permute(1, 2, 0).cpu().numpy()
rays = 0
def run_sky(res, h, spp, seed):
    global rays
    p, ok = grid(res, h); q = p[ok]; got = np.zeros(len(q), np.float32); N = 1 << 20
    for i in range(0, len(q), N):
        a = wp.array(q[i:i + N], dtype=wp.vec3, device=D); o = wp.zeros(len(a), dtype=float, device=D)
        wp.launch(sky, len(a), [mesh.id, a, spp, seed + i, o], device=D); got[i:i + N] = o.numpy(); rays += len(a) * spp
    v = np.zeros(ok.shape, np.float32); v[ok] = got; return v, ok
def run_gather(res, h, spp, seed):
    global rays
    p, ok = grid(res, h); q = p[ok]; a1 = np.zeros((len(q), 3), np.float32); a2 = a1.copy(); N = 1 << 18
    for i in range(0, len(q), N):
        a = wp.array(q[i:i + N], dtype=wp.vec3, device=D); o1 = wp.zeros(len(a), dtype=wp.vec3, device=D); o2 = wp.zeros_like(o1)
        wp.launch(gather, len(a), [mesh.id, a, spp, seed + i, wp.vec3(*[float(v) for v in sun]), A, E, o1, o2], device=D)
        a1[i:i + N] = o1.numpy(); a2[i:i + N] = o2.numpy(); rays += len(a) * spp * 3
    v1 = np.zeros((*ok.shape, 3), np.float32); v2 = v1.copy(); v1[ok] = a1; v2[ok] = a2; return v1, v2, ok
R = int(sys.argv[1]) if len(sys.argv) > 1 else 4096; spp = int(sys.argv[2]) if len(sys.argv) > 2 else 192
t0 = time.time(); L = []
for n, h in enumerate((.2, 1.6, 4.5)):
    v, ok = run_sky(R, h, spp, 11 + n); L.append(v); print('sky', h, round(time.time() - t0, 1), 's mean', round(float(v[ok].mean()), 3), flush=True)
s = fill(blur(np.stack(L, -1), ok, .9), ok)
Image.fromarray((np.clip(s, 0, 1) * 255 + .5).astype(np.uint8)).save(out + '/sky.webp', quality=86, method=6)
d, n, ok = run_gather(R // 2, .9, spp * 2, 77); print('gather', round(time.time() - t0, 1), 's', flush=True)
scale = {}
for name, v in (('bounce', d), ('night', n)):
    v = fill(blur(v, ok, 1.0), ok); m = float(np.percentile(v[ok], 99.8)); scale[name] = round(m, 4)
    Image.fromarray((np.sqrt(np.clip(v / m, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'{out}/{name}.webp', quality=88, method=6)
    print(name, 'max', m, 'mean', v[ok].mean(0), flush=True)
rep = dict(info, gpu=wp.get_device(D).name, size=R, rays=int(rays), seconds=round(time.time() - t0, 1), scale=scale, origin=org, extent=ext, samples=spp)
json.dump(rep, open(out + '/report.json', 'w'), indent=1); print(rep, {f: os.path.getsize(out + '/' + f) for f in os.listdir(out)}, 'DONE light', flush=True)
