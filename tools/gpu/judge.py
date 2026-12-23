"""Second listener for the score.

Scores every take against every brief with CLAP, so a cue only counts as right when its own
brief beats the other twenty. Then masters the best take of each cue.
"""
import glob
import json
import os
import subprocess
import time

import librosa
import numpy as np
import soundfile as sf
import torch
from transformers import ClapModel, ClapProcessor

src = open('/content/music.py').read()
ns = {'I': '[Instrumental]'}
exec(src[src.index('CUES = {'):src.index('only = sys.argv')], ns)
CUES = ns['CUES']
NAME = 'laion/clap-htsat-unfused'
model = ClapModel.from_pretrained(NAME).to('cuda').eval()
proc = ClapProcessor.from_pretrained(NAME)
keys = list(CUES)
unit = torch.nn.functional.normalize


def tensor(o):
    if torch.is_tensor(o):
        return o
    return o.pooler_output if hasattr(o, 'pooler_output') else o[0]


briefs = [CUES[k][3].split(', high quality')[0] for k in keys]
with torch.no_grad():
    inp = proc(text=briefs, return_tensors='pt', padding=True, truncation=True).to('cuda')
    T = unit(tensor(model.get_text_features(**inp)), dim=-1)
DONE = '/content/score/done'
os.makedirs(DONE, exist_ok=True)


def ready(k):
    files = sorted(glob.glob(f'/content/score/raw/{k}/*.flac'))
    return files if len(files) >= 4 and time.time() - os.path.getmtime(files[-1]) > 2 else None


# Runs beside the composer and masters each cue the moment its four takes exist.
waiting = [k for k in keys if not os.path.exists(f'{DONE}/{k}.json')]
while waiting:
    k = next((k for k in waiting if ready(k)), None)
    if k is None:
        time.sleep(3)
        continue
    waiting.remove(k)
    n = keys.index(k)
    takes = []
    for f in sorted(glob.glob(f'/content/score/raw/{k}/*.flac')):
        y, sr = sf.read(f, always_2d=True)
        m = librosa.resample(y.mean(1).astype(np.float32), orig_sr=sr, target_sr=48000)
        parts = [m[i:i + 480000] for i in range(0, max(1, len(m) - 480000), 720000)][:8]
        kw = dict(sampling_rate=48000, return_tensors='pt')
        try:
            inp = proc(audio=parts, **kw)
        except Exception:
            inp = proc(audios=parts, **kw)
        with torch.no_grad():
            A = unit(tensor(model.get_audio_features(**inp.to('cuda'))), dim=-1)
            s = (unit(A.mean(0, keepdim=True), dim=-1) @ T.T)[0].cpu().numpy()
        q = y.mean(1)
        q = q[:len(q) // 2048 * 2048].reshape(-1, 2048)
        quiet = float((np.sqrt((q ** 2).mean(1)) < 0.004).mean())
        t = float(np.atleast_1d(librosa.beat.beat_track(y=librosa.resample(m, orig_sr=48000, target_sr=22050), sr=22050)[0])[0])
        off = min(abs(t * r / CUES[k][1] - 1) for r in (0.5, 1, 2, 2 / 3, 1.5))
        rank = int((s > s[n]).sum()) + 1
        value = float(s[n]) + 0.5 * float(s[n] - np.median(s)) - 2 * quiet - (0.1 if off > 0.06 else 0)
        takes.append((value, float(s[n]), rank, quiet, t, off, f))
    b = max(takes)
    row = dict(clap=round(b[1], 3), rank=b[2], silent=round(b[3], 3), tempo=round(b[4], 1), off=round(b[5], 3), bpm=CUES[k][1], takes=len(takes))
    af = 'silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-17:TP=-1.5:LRA=9'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', b[6], '-af', af, '-ar', '44100', '-ac', '2', '-c:a', 'aac', '-b:a', '112k',
                    '-movflags', '+faststart', '-map_metadata', '-1', f'/content/score/{k}.m4a'], check=True)
    json.dump(row, open(f'{DONE}/{k}.json', 'w'))
    print(k, row, flush=True)
print('DONE judge', flush=True)
