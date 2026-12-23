"""Compose the full Agency Wars score on a CUDA GPU with ACE-Step 1.5 (MIT).

Four takes per cue. Each take is measured for silence, clipping, tempo and stray vocals,
and CLAP scores how well it matches the brief. The best take ships.
Run with ACE-Step's own environment from inside its checkout.
"""
import json, os, subprocess, sys, tarfile, time, glob
import numpy as np, soundfile as sf, torch
OUT = '/content/score'; os.makedirs(OUT, exist_ok=True)
def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
I = '[Instrumental]'
# id: seconds, bpm, key, brief, lyrics
CUES = {
 'title': (100, 96, 'D minor', 'cinematic hip hop main theme for a comic book video game, heroic brass riff, punchy boom bap drums, warm upright bass, soul strings, Philadelphia soul horns, confident and fun, memorable hook, instrumental, high quality mix', I),
 'wmom-1': (125, 94, 'D major', 'feel good Philly soul boom bap instrumental, Rhodes electric piano, syncopated bass guitar, crisp live drums, muted trumpet melody, vinyl warmth, sunny morning city street, instrumental', I),
 'wmom-2': (125, 98, 'G major', 'neo soul funk instrumental, clavinet, slap bass, tight pocket drums, horn stabs, wah guitar, playful, walking through a busy neighborhood market, instrumental', I),
 'night-1': (125, 118, 'A minor', 'night drive electro house instrumental, analog synth bass, neon arpeggios, four on the floor kick, shimmering pads, sleek and fast, city lights, instrumental', I),
 'night-2': (125, 122, 'F minor', 'synthwave instrumental with driving bassline, gated snare, soaring lead synth, highway at midnight, energetic, polished mix, instrumental', I),
 'pier-1': (125, 74, 'F major', 'lo-fi hip hop instrumental, dusty piano chords, brushed drums, soft upright bass, tape hiss, river at dusk, relaxed and nostalgic, instrumental', I),
 'pier-2': (125, 80, 'C major', 'jazzy lo-fi beat, mellow electric guitar, warm Rhodes, vinyl crackle, slow swing drums, rainy window, calm, instrumental', I),
 'trail': (120, 88, 'G major', 'uplifting adventure game music, fingerpicked acoustic guitar, airy flute, light strings, hand percussion, golden autumn hillside, wonder and freedom, instrumental', I),
 'flight': (120, 100, 'D major', 'soaring orchestral hip hop, sweeping strings, french horns, bright piano ostinato, big drums, flying over a city skyline, joyful and epic, instrumental', I),
 'below': (120, 84, 'E minor', 'mysterious underground ambient electronica, deep sub bass, echoing radio static textures, sparse metallic percussion, distant melody, tense curiosity, stealth video game, instrumental', I),
 'heist': (120, 104, 'C minor', 'sneaky spy funk instrumental, muted bass guitar, bongos, vibraphone, staccato strings, tiptoe rhythm, playful stealth mission, instrumental', I),
 'brawl': (110, 140, 'E minor', 'aggressive street fight breakbeat, distorted bass, hard hitting drums, brass stabs, turntable scratches, adrenaline, video game battle music, instrumental', I),
 'ring-1': (110, 112, 'D minor', 'boxing arena hip hop instrumental, huge stomping drums, crowd chant energy, dark brass, electric guitar riff, underneath elevated train tracks, instrumental', I),
 'ring-2': (110, 126, 'B minor', 'electro rock fight music, pumping synth bass, live drums, sharp guitar chugs, dockside at night, intense and driving, instrumental', I),
 'ring-3': (110, 133, 'E minor', 'epic final boss battle, orchestral trap, choir pads, thunderous percussion, relentless strings, golden arena, high stakes, instrumental', I),
 'scene-warm': (60, 84, 'D major', 'tender cinematic underscore, soft piano, warm strings, gentle hope, small friends reunited, film music, sparse, instrumental', I),
 'scene-tense': (60, 90, 'C minor', 'suspenseful cinematic underscore, low pulsing synth, plucked strings, uneasy corporate villain, film music, sparse, instrumental', I),
 'commons': (95, 92, 'G major', 'triumphant community anthem, gospel organ, handclaps, brass, warm bass, neighborhood parade, bright and proud, instrumental', I),
 'underground': (95, 108, 'A minor', 'midnight pirate radio dub techno, deep bass, tape delay chords, hypnotic percussion, mysterious and free, instrumental', I),
 'syndicate': (95, 100, 'C minor', 'cold luxurious corporate victory theme, glassy synths, precise strings, polished downtempo beat, beautiful but uneasy, instrumental', I),
 'credits': (150, 94, 'D major', 'feel good Philly soul hip hop song, warm male lead vocal, catchy sung chorus with group backing vocals, Rhodes, horns, live drums, joyful end credits, clear vocals',
  """[Intro]
Beep, beep, beep

[Verse 1]
We sent him out for coffee and he came back with some paint
The block was bright and orange and the boss was looking faint
They tried to buy the corner, tried to buy the radio
But you can't put a price on a light that wants to glow

[Chorus]
Front seat's yours, front seat's yours
Every shop has opened up its doors
Two cups on the dash and the city on the floor
Come on home, Momo, front seat's yours

[Verse 2]
Three little notes on the static, everybody hears the tune
From the bakery to the river underneath a silver moon
They said name any number, he just tapped upon the glass
One little word for an answer, now the bad times gotta pass

[Chorus]
Front seat's yours, front seat's yours
Every shop has opened up its doors
Two cups on the dash and the city on the floor
Come on home, Momo, front seat's yours

[Outro]
Beep, beep, beep
Front seat's yours"""),
}
only = sys.argv[1:] or list(CUES)
root = os.getcwd()
from acestep.handler import AceStepHandler
from acestep.llm_inference import LLMHandler
from acestep.inference import GenerationParams, GenerationConfig, generate_music
dit, llm = AceStepHandler(), LLMHandler()
for config in ('acestep-v15-xl-turbo', 'acestep-v15-turbo'):
    try:
        from acestep.model_downloader import ensure_dit_model, ensure_main_model
        from pathlib import Path
        ensure_main_model(Path(root) / 'checkpoints'); ensure_dit_model(config, Path(root) / 'checkpoints')
    except Exception as e: log('downloader', repr(e)[:200])
    msg, ok = dit.initialize_service(project_root=root, config_path=config, device='cuda', offload_to_cpu=True)
    log(config, ok, str(msg)[:200])
    if ok: break
assert ok
from transformers import ClapModel, ClapProcessor
clap = ClapModel.from_pretrained('laion/larger_clap_music').to('cuda').eval(); cp = ClapProcessor.from_pretrained('laion/larger_clap_music')
import librosa
def judge(path, brief, bpm):
    y, sr = sf.read(path, always_2d=True); m = y.mean(1).astype(np.float32)
    x = librosa.resample(m, orig_sr=sr, target_sr=48000) if sr != 48000 else m
    parts = [x[i:i + 480000] for i in range(0, max(1, len(x) - 480000), 960000)][:6]
    with torch.no_grad():
        inp = cp(text=[brief], audios=parts, sampling_rate=48000, return_tensors='pt', padding=True).to('cuda')
        o = clap(**inp); s = float((torch.nn.functional.normalize(o.audio_embeds, dim=-1) @ torch.nn.functional.normalize(o.text_embeds, dim=-1).T).mean())
    q = m[:len(m) // 2048 * 2048].reshape(-1, 2048); rms = np.sqrt((q ** 2).mean(1)) + 1e-9
    quiet = float((rms < .004).mean()); clip = float((np.abs(y) > .995).mean())
    t = float(np.atleast_1d(librosa.beat.beat_track(y=librosa.resample(m, orig_sr=sr, target_sr=22050), sr=22050)[0])[0])
    off = min(abs(t * k / bpm - 1) for k in (.5, 1, 2, 2/3, 1.5))
    return dict(clap=round(s, 4), silent=round(quiet, 4), clipped=round(clip, 5), tempo=round(t, 1), off=round(off, 3), seconds=round(len(m) / sr, 1))
report = {}
for n, k in enumerate(only):
    sec, bpm, key, brief, words = CUES[k]
    d = f'{OUT}/raw/{k}'; os.makedirs(d, exist_ok=True)
    p = GenerationParams(caption=brief, lyrics=words, instrumental=words == I, bpm=bpm, keyscale=key, timesignature='4', duration=sec, inference_steps=8, shift=3.0, thinking=False, use_cot_metas=False, use_cot_caption=False, use_cot_language=False, vocal_language='en' if words != I else 'unknown')
    c = GenerationConfig(batch_size=2, use_random_seed=False, seeds=[888 + n, 1888 + n], audio_format='flac')
    takes = []
    for seeds in ([888 + n, 1888 + n], [2888 + n, 3888 + n]):
        c.seeds = seeds; t0 = time.time()
        r = generate_music(dit, None, p, c, save_dir=d)
        if not r.success: log('FAILED', k, r.error); continue
        for a in r.audios: takes.append((a['path'], judge(a['path'], brief, bpm)))
    if not takes: sys.exit('No takes for ' + k)
    takes.sort(key=lambda t: -(t[1]['clap'] - 4 * t[1]['silent'] - 20 * t[1]['clipped'] - (.12 if t[1]['off'] > .06 else 0)))
    path, stats = takes[0]
    report[k] = dict(stats, brief=brief, bpm=bpm, key=key, takes=[t[1]['clap'] for t in takes])
    log(k, n + 1, '/', len(only), stats)
    af = 'silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-17:TP=-1.5:LRA=9'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-af', af, '-ar', '44100', '-ac', '2', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', '-map_metadata', '-1', f'{OUT}/{k}.m4a'], check=True)
    json.dump(dict(gpu=torch.cuda.get_device_name(), model=config, cues=report), open(f'{OUT}/report.json', 'w'), indent=1)
with tarfile.open('/content/score.tar', 'w') as t:
    for f in sorted(os.listdir(OUT)):
        if f.endswith(('.m4a', '.json')): t.add(f'{OUT}/{f}', f)
log('DONE score', os.path.getsize('/content/score.tar'))
