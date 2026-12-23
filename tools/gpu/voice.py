"""Cast and record every spoken line on a CUDA GPU (Colab L4).

Voices are designed from the written descriptions below with Qwen3-TTS VoiceDesign
(Apache 2.0), then held steady across lines with the Base model. No recording of any
real person is used. Whisper reads each take back; the closest take to the script wins.
"""
import json, os, re, subprocess, sys, tarfile, time
import numpy as np, soundfile as sf, torch, librosa

OUT = '/content/voice'
os.makedirs(OUT, exist_ok=True)
# Pass a second file to record pickups after the main session. The cast stays the same.
pickup = len(sys.argv) > 1
lines = json.load(open(sys.argv[1] if pickup else '/content/lines.json'))
prior = json.load(open(OUT + '/report.json'))['lines'] if pickup else []
A = 'American accent. Clean studio recording, close microphone, natural conversational acting. '
CAST = {
 'narrator': (90, 150, A + 'A warm, dry-witted male storyteller in his fifties with a low, textured voice. Unhurried, amused, like a late-night radio host.', 'The city wakes up slowly. Somebody is already making coffee, and somebody else is already making trouble.'),
 'announcer': (110, 210, A + 'A booming male boxing ring announcer in his forties. Huge energy, crisp consonants, showman projection.', 'Ladies and gentlemen, welcome to Fight Night! In this corner, the pride of the neighborhood!'),
 'dispatch': (150, 230, A + 'A calm, alert woman in her thirties working a dispatch desk. Clear, quick and quietly urgent, with a kind undertone.', 'I have you on the board. Two blocks up, then left at the light. You are doing great, keep going.'),
 'iris': (165, 250, A + 'A bright, clever woman in her late twenties who runs a print shop and a pirate radio station. Warm, a little breathless, full of conviction.', 'Okay, listen. If the signal holds for one more minute, the whole neighborhood is going to hear this.'),
 'nadia': (150, 230, A + 'A confident market owner, a woman in her fifties. Rich, slightly husky voice, motherly and sharp, no patience for nonsense.', 'I have run this shop for twenty two years. You think one little pop-up is going to scare me? Please.'),
 'rafi': (100, 175, A + 'A friendly mechanic, a man in his forties with a gravelly, relaxed voice. Deadpan humor, always half smiling.', 'She runs fine. She just needs somebody to stop hitting things with her. I am looking at you.'),
 'beth': (170, 260, A + 'A cheerful office manager, a woman in her thirties. Bright, brisk and organized, with a laugh hiding in her voice.', 'Good morning, everybody. Quick update. The coffee is gone, the wall is orange, and I have questions.'),
 'melissa': (170, 250, A + 'An upbeat event planner, a woman in her late twenties. Fast, smiling, persuasive, very expressive.', 'Trust me, this is going to be great. We have the crowd, we have the music, we just need the stage.'),
 'sean': (95, 160, A + 'An easygoing man in his thirties with a full, steady baritone. Dry sense of humor, encouraging, like a team captain.', 'All right, nice and easy. Keep your hands up, keep your feet moving, and nobody has to explain anything.'),
 'mac': (105, 180, A + 'An energetic man in his thirties with a clear tenor voice. Upbeat, quick and confident, always ready to go.', 'Okay, here is the plan. We go in, we get him back, and then we are absolutely getting lunch.'),
 'dillon': (100, 170, A + 'A focused man in his late twenties with a smooth, medium-low voice. Calm, sincere and a little playful.', 'I know how this looks. Give me five minutes and I will have him home before the coffee gets cold.'),
 'jesse': (100, 175, A + 'A charismatic, street-smart man in his thirties. Lively, fast and funny, with a big smile in his voice.', 'Listen, I got the truck, I got the lunches, and I got about ten minutes. Let us make some money.'),
 'jason': (110, 185, A + 'A worried but likeable salesman, a man in his late twenties. Slightly nasal, quick and earnest.', 'So I picked up the phone, right? And then every single phone in the building picked up too.'),
 'tess': (175, 260, A + 'A daring street racer, a woman in her twenties. Cool, low-key, teasing, with a competitive edge.', 'You can have the inside lane. You are going to need it. I will wait for you at the finish.'),
 'theo': (105, 185, A + 'A laid-back street racer, a man in his twenties. Smooth, amused and confident.', 'Easy on the brakes, loud on the exits. That is all I am going to tell you for free.'),
 'crowne': (85, 150, 'Refined transatlantic accent. Clean studio recording. A wealthy, silky villain, a man in his sixties. Slow, polished, polite and faintly menacing.', 'My dear friend, everything has a price. The only real question is whether you will enjoy paying it.'),
 'brayden': (120, 210, A + 'A cocky online influencer, a man in his early twenties. Loud, showy, a little whiny when things go wrong.', 'What is up, everybody! Before we get started, make sure you hit that button, because this is going to be huge.'),
 'crownie': (200, 340, 'A tiny, timid toy robot with a high, soft, childlike synthetic voice. Hesitant and sweet.', 'Um. Hello? They told me to say yes. I am not sure that I want to say yes.'),
 'momo': (200, 360, 'A small, brave toy robot with a high, round, playful synthetic voice. Cute, stubborn and sincere.', 'I can do it. I can carry both of the coffees. Look! No hands!'),
 'kit': (140, 230, A + 'A raspy late-night DJ in their thirties, androgynous voice. Intimate, close to the microphone, wistful and cool.', 'You are up late. Good. The best songs only come out after midnight, when nobody is selling anything.'),
 'sol': (90, 160, 'Gentle Latino American accent. Clean studio recording. A bicycle courier, a man in his fifties. Weathered, thoughtful and warm.', 'I know every hill in this city. My knees remember them better than I do. Come on, ride with me.'),
 'wynn': (140, 225, A + 'A thoughtful sign painter in their forties, soft androgynous voice. Careful, regretful, quietly proud.', 'I painted that letter four times. Nobody would ever notice. But I would notice, every single day.'),
 'rue': (140, 215, A + 'A dockworker and engineer, a woman in her forties. Low, strong alto voice, plainspoken, tired and brave.', 'The river does not care who owns it. It just keeps moving. So do we. Hand me that wrench.'),
 'rook': (90, 160, A + 'A stocky bike messenger, a man in his thirties. Deep, blunt, short sentences, good hearted.', 'Package goes here. Package goes there. You run, I run. Nobody drops anything. Simple.'),
 'echo': (165, 260, A + 'A musical young courier, a woman in her twenties. Dreamy, rhythmic and quick, like she is hearing a beat.', 'Do you hear that? That little hum under the street? That is the bass line. Do not be late for it.'),
 'prism': (150, 245, A + 'A slick, competitive courier, a woman in her twenties. Sharp, fast and teasing, very sure of herself.', 'Clock is running, sweetheart. I do not lose shipments, and I really do not lose races.'),
}
need = {l['role'] for l in lines}
assert need <= set(CAST), need - set(CAST)
# "speak" is what the actor reads; the caption on screen never changes.
SPEAK = {}
def spoken(t):
    t = SPEAK.get(t, t)
    t = t.replace('N… no?', 'Nnn. No?').replace('88.8', 'eighty-eight point eight').replace('WMOM', 'W Mom')
    t = t.replace('LOCAL 1, COMPOUND INTEREST 0', 'local one, compound interest zero').replace('SOLD OUT', 'sold out').replace('ACQUIRED', 'acquired')
    t = re.sub(r'\bNO\b', 'No', t).replace('Q4', 'Q four').replace('HQ', 'H Q')
    return t.replace('“', '"').replace('”', '"').replace('’', "'").replace('…', '...')

def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
from qwen_tts import Qwen3TTSModel
from transformers import pipeline
asr = pipeline('automatic-speech-recognition', 'openai/whisper-large-v3-turbo', torch_dtype=torch.float16, device='cuda:0')
from transformers.models.whisper.english_normalizer import EnglishTextNormalizer
norm = EnglishTextNormalizer(asr.tokenizer.english_spelling_normalizer)
def wer(ref, hyp):
    a, b = norm(ref).split(), norm(hyp).split()
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j-1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))
def hear(wavs, sr):
    xs = [{'raw': librosa.resample(np.asarray(w, np.float32), orig_sr=sr, target_sr=16000), 'sampling_rate': 16000} for w in wavs]
    return [r['text'].strip() for r in asr(xs, batch_size=16, generate_kwargs={'language': 'english', 'task': 'transcribe'})]
def pitch(w, sr):
    f = librosa.yin(np.asarray(w, np.float32), fmin=65, fmax=450, sr=sr, frame_length=2048)
    e = librosa.feature.rms(y=np.asarray(w, np.float32), frame_length=2048, hop_length=512)[0][:len(f)]
    f = f[:len(e)][e > e.max() * .2]
    return float(np.median(f)) if len(f) else 0
def trim(w, sr):
    w = np.asarray(w, np.float32)
    y, _ = librosa.effects.trim(w, top_db=38)
    pad = np.zeros(int(sr * .04), np.float32)
    y = np.concatenate([pad, y, pad * 2 if len(pad) else pad])
    n = int(sr * .012); y[:n] *= np.linspace(0, 1, n); y[-n:] *= np.linspace(1, 0, n)
    act = np.abs(y) > .02
    rms = np.sqrt(np.mean(y[act] ** 2)) if act.any() else .1
    y = y * (10 ** (-19 / 20) / rms)
    peak = np.abs(y).max()
    if peak > .89: y = np.tanh(y / peak * 1.35) / np.tanh(1.35) * .89
    return y

roles = [r for r in CAST if r in need]
cast_file = '/content/cast.pt'
if not os.path.exists(cast_file):
    log('casting', len(roles), 'roles')
    design = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign', device_map='cuda:0', dtype=torch.bfloat16, attn_implementation='sdpa')
    best = {}
    for r in roles:
        lo, hi, how, ref = CAST[r]
        wavs, sr = design.generate_voice_design(text=[ref] * 5, language=['English'] * 5, instruct=[how] * 5, max_new_tokens=400)
        heard = hear(wavs, sr)
        rank = []
        for w, h in zip(wavs, heard):
            p = pitch(w, sr); off = max(0, lo - p, p - hi) / 40
            words = len(ref.split()) / (len(w) / sr)
            rank.append((wer(ref, h) * 4 + off + max(0, 1.7 - words) + max(0, words - 4.3), p, h, w))
        rank.sort(key=lambda t: t[0]); best[r] = dict(score=rank[0][0], f0=rank[0][1], heard=rank[0][2], wav=rank[0][3], sr=sr)
        log('cast', r, 'score', round(rank[0][0], 2), 'f0', round(rank[0][1]))
    torch.save(best, cast_file); del design; torch.cuda.empty_cache()
best = torch.load(cast_file, weights_only=False)
base = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-Base', device_map='cuda:0', dtype=torch.bfloat16, attn_implementation='sdpa')
report, prompts, embeds = {}, {}, {}
for r in roles:
    prompts[r] = base.create_voice_clone_prompt(ref_audio=(best[r]['wav'], best[r]['sr']), ref_text=CAST[r][3])
    try: embeds[r] = prompts[r][0].ref_spk_embedding.float().flatten().cpu().numpy()
    except Exception: pass

def chirps(text, sr=24000):
    """Momo's own language: rounded sine chirps, one per beep, shaped by the punctuation."""
    out = []; beeps = re.findall(r'be+p', text, re.I)
    for i, b in enumerate(beeps):
        n = int(sr * (.17 + .11 * max(0, len(b) - 4))); t = np.arange(n) / sr
        lift = 1.5 if text.endswith('?') and i == len(beeps) - 1 else 1.22 if text.endswith('!') else 1.0
        f = np.linspace(740 * (1 + .12 * (i % 2)), 740 * (1 + .12 * (i % 2)) * lift, n) * (1 + .012 * np.sin(2 * np.pi * 26 * t))
        ph = 2 * np.pi * np.cumsum(f) / sr
        y = np.sin(ph) + .33 * np.sin(2 * ph + .4) + .12 * np.sin(3 * ph)
        out += [y * np.minimum(1, t / .012) * np.minimum(1, (t[-1] - t) / .05), np.zeros(int(sr * .11))]
    return np.concatenate(out).astype(np.float32)
def robot(w, sr):
    t = np.arange(len(w)) / sr
    ring = w * (.62 + .38 * np.sin(2 * np.pi * 62 * t))
    d = int(sr * .009); e = np.copy(ring); e[d:] += .42 * ring[:-d]
    return e.astype(np.float32)

todo = [l for l in lines if not (l['role'] == 'momo' and re.search('be+p', l['text'], re.I))]
for l in lines:
    if l not in todo:
        y = trim(chirps(l['text']), 24000); sf.write(f"{OUT}/{l['id']}.wav", y, 24000)
        report[l['id']] = dict(l, wer=None, heard='(chirps)', seconds=round(len(y) / 24000, 2), take='synth')
takes = {l['id']: [] for l in todo}
def record(batch, n):
    batch = sorted(batch, key=lambda l: len(l['text']))
    for i in range(0, len(batch), 12):
        part = batch[i:i + 12]
        ps = [prompts[l['role']][0] for l in part]
        wavs, sr = base.generate_voice_clone(text=[spoken(l['text']) for l in part], language=['English'] * len(part), voice_clone_prompt=ps, max_new_tokens=420)
        for l, w, h in zip(part, wavs, hear(wavs, sr)):
            e = wer(spoken(l['text']), h); y = trim(w, sr); sec = len(y) / sr
            words = len(spoken(l['text']).split())
            slow = max(0, sec - words / 1.75 - .7) + max(0, words / 4.6 - sec)
            late = max(0, sec - l.get('limit', 99))
            takes[l['id']].append((e * 5 + slow + late * 1.5, e, h, sec, y, sr))
        torch.cuda.empty_cache()
        log('take', n, i + len(part), '/', len(batch))
for n in range(3): record(todo, n + 1)
for n in range(4, 9):
    again = [l for l in todo if min(t[1] for t in takes[l['id']]) > .12 or min(t[0] for t in takes[l['id']]) > .9]
    if not again: break
    log('retry', len(again)); record(again, n)
for l in todo:
    s, e, h, sec, y, sr = min(takes[l['id']], key=lambda t: t[0])
    if l['role'] in ('momo', 'crownie'): y = robot(y, sr); y = y / np.abs(y).max() * .8
    tempo = 1
    if sec > l.get('limit', 99): tempo = min(1.22, sec / l['limit']); y = librosa.effects.time_stretch(y, rate=tempo); sec = len(y) / sr
    sf.write(f"{OUT}/{l['id']}.wav", y, sr)
    report[l['id']] = dict(l, wer=round(e, 3), heard=h, seconds=round(sec, 2), tempo=round(tempo, 2), take=len(takes[l['id']]))
for i in list(report):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{OUT}/{i}.wav', '-ac', '1', '-ar', '24000', '-c:a', 'aac', '-b:a', '48k', '-movflags', '+faststart', '-map_metadata', '-1', f'{OUT}/{i}.m4a'], check=True)
sim = {}
if embeds:
    k = list(embeds); M = np.stack([embeds[x] / np.linalg.norm(embeds[x]) for x in k]); C = M @ M.T
    sim = {k[i] + '/' + k[j]: round(float(C[i, j]), 3) for i in range(len(k)) for j in range(i)}
for r in prior: report.setdefault(r['id'], r)
w = [r['wer'] for r in report.values() if r['wer'] is not None]
summary = dict(gpu=torch.cuda.get_device_name(), lines=len(report), mean_wer=round(float(np.mean(w)), 4), perfect=sum(x == 0 for x in w), over_12=[r for r in report.values() if (r['wer'] or 0) > .12],
               seconds=round(sum(r['seconds'] for r in report.values()), 1), closest=sorted(sim.items(), key=lambda t: -t[1])[:8], cast={r: dict(f0=round(best[r]['f0']), score=round(best[r]['score'], 2), how=CAST[r][2]) for r in roles})
json.dump(dict(summary=summary, lines=list(report.values())), open(f'{OUT}/report.json', 'w'), indent=1, ensure_ascii=False)
with tarfile.open('/content/voice.tar', 'w') as t:
    for f in sorted(os.listdir(OUT)):
        if f.endswith(('.m4a', '.json')): t.add(f'{OUT}/{f}', f)
print(json.dumps({k: v for k, v in summary.items() if k not in ('cast',)}, indent=1), flush=True); log('DONE voice')
