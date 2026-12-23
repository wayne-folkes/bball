"""Records the MC. The words come from src/mc.js, so change them there, then run this from the project folder:

    uv venv -p 3.11 /tmp/mc && uv pip install -p /tmp/mc/bin/python chatterbox-tts lameenc 'setuptools<81'
    /tmp/mc/bin/python tools/mc.py tools/mc-voice.wav assets [ID...]      # every line, or just the ones named

Nobody real is being copied. The voice was invented by Maya1 (maya-research/maya1, Apache 2.0) from this description, seed 2:

    Male voice in his 30s with a New York American accent. Streetball MC on a microphone, deep raspy timbre, fast energetic pacing,
    hyped excited tone at high intensity.

Chatterbox (MIT) then reads every line in that voice. To change the MC, swap tools/mc-voice.wav for another few seconds of clean speech
that you have the right to use. Each line gets a few takes. Whisper writes down what it hears, and the liveliest take with every word right is kept.
"""
import difflib, json, os, re, subprocess, sys
import numpy as np, torch, librosa, lameenc
from chatterbox.tts import ChatterboxTTS
from transformers import pipeline

voice, out, only = sys.argv[1], sys.argv[2], sys.argv[3:]; os.makedirs(f'{out}/mc', exist_ok=True)
LINES = json.loads(subprocess.run(['node', '--input-type=module', '-e', "import { LINES } from './src/mc.js'; console.log(JSON.stringify([...LINES].map(([id, l]) => [id, l.text])))"], capture_output=True, text=True, check=True).stdout)
dev = 'mps' if torch.backends.mps.is_available() else 'cuda' if torch.cuda.is_available() else 'cpu'
tts = ChatterboxTTS.from_pretrained(device=dev); SR = tts.sr; tts.prepare_conditionals(voice, exaggeration=.9); ear = pipeline('automatic-speech-recognition', 'openai/whisper-large-v3-turbo', device=dev, torch_dtype=torch.float16)
words = lambda s: re.sub(r'[^a-z ]', '', s.lower().replace('6th', 'sixth').replace('-', ' ').replace('’', '').replace('timeout', 'time out')).replace(' ', '')
SPELL = {'Sixth Ave ': 'Sixth Avenue ', 'Hive Mind': 'Hive-Mind', '’': "'"}      # how to write things so the voice says them right
def say(s):
    for a, b in SPELL.items(): s = s.replace(a, b)
    return s

def tidy(x):      # trim the silence, then make it a microphone through a pair of park speakers
    x, _ = librosa.effects.trim(x, top_db=32); x = np.concatenate([x, np.zeros(int(.45 * SR))]); X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (140 / np.maximum(f, 1)) ** 6) * (1 + .5 * np.exp(-((f - 2800) / 1500) ** 2)); x = np.fft.irfft(X, len(x))
    x = np.tanh(x / np.sqrt((x[np.abs(x) > .02] ** 2).mean()) * .42) ; y = x.copy()
    for d, g in ((.07, .2), (.13, .12), (.21, .07)): n = int(d * SR); y[n:] += x[:-n] * g      # the sound coming back off the buildings
    y *= np.clip((len(y) - np.arange(len(y))) / (.12 * SR), 0, 1); return y / np.abs(y).max() * .92

for id, text in LINES:
    if only and id not in only: continue
    takes = []
    for k in range(14):
        torch.manual_seed(100 + k); x = tts.generate(say(text), exaggeration=.9, cfg_weight=.35, temperature=.8).squeeze().cpu().numpy(); x, _ = librosa.effects.trim(x, top_db=32)
        heard = ear({'raw': librosa.resample(x, orig_sr=SR, target_sr=16000), 'sampling_rate': 16000}, generate_kwargs={'language': 'en'})['text']; right = difflib.SequenceMatcher(None, words(say(text)), words(heard)).ratio(); rate = len(words(text)) / (len(x) / SR)
        p = librosa.yin(x, fmin=80, fmax=500, sr=SR); e = librosa.feature.rms(y=x)[0][:len(p)]; p = p[:len(e)][e > e.max() * .2]; life = np.median(p) * (np.percentile(p, 90) / np.percentile(p, 10)) ** .5
        takes.append((right > .97 and 8 < rate < 24, life if right > .97 else right, k, x, heard, right))
        if sum(t[0] for t in takes) == 2: break
    ok, _, k, x, heard, right = max(takes, key=lambda t: t[:2]); y = tidy(x); e = lameenc.Encoder(); e.set_bit_rate(64); e.set_in_sample_rate(SR); e.set_channels(1); e.set_quality(2); e.silence()
    open(f'{out}/mc/{id}.mp3', 'wb').write(e.encode((y * 32767).astype('<i2').tobytes()) + e.flush()); print('ok   ' if right > .97 else 'CHECK', id, f'take {k} of {len(takes)}, {len(y) / SR:.1f} s, heard {right:.2f}:', heard.strip(), flush=True)
