"""Gives Gus his lines, spoken by the Kokoro voice engine (Apache 2.0): portal/sound/gus.mp3 and gus.json.

    pip install sherpa-onnx numpy
    python3 tools/sound/voice.py <folder of kokoro-multi-lang-v1_0>     from the releases of k2-fsa/sherpa-onnx, tag tts-models
"""
import json, os, subprocess, sys, tempfile, wave
import numpy as np
import sherpa_onnx

RATE, VOICE, PACE, LOWER = 44100, 27, 0.98, 0.93  # bm_lewis, a little slower and deeper: a tired caretaker
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'portal', 'sound')
LINES = {
    'wake': ["Right. Who is squeaking?", "What is all this noise?"],
    'spot': ["Hey! You there!", "I see you!", "Come here, you!", "That one is running!"],
    'lose': ["Must have been the wind.", "Now where did it go?", "They all look the same to me.", "My eyes are not what they were."],
    'catch': ["Got you!", "Into the cage with you!", "Ha! Every time."],
    'wrong': ["Ow! My back!", "Wrong rat!", "Not again!"],
    'butter': ["Who put butter there?"],
    'cake': ["Nobody touches that cake!"],
    'freeze': ["Everybody freeze!"],
    'mutter': ["Thirty years I have swept this floor.", "In my day, rats had manners.", "That cake cost more than my broom.", "Oh, my knees.", "I should have been a baker."],
}


def main(model):
    f = lambda n: os.path.join(model, n)
    tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
        kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=f('model.onnx'), voices=f('voices.bin'), tokens=f('tokens.txt'), data_dir=f('espeak-ng-data'), lexicon=f('lexicon-gb-en.txt')), num_threads=2)))
    where, parts, at = {}, [np.zeros(int(.15 * RATE))], .15
    for kind, lines in LINES.items():
        for i, text in enumerate(lines):
            said = tts.generate(text, sid=VOICE, speed=PACE)
            with tempfile.TemporaryDirectory() as tmp:
                a, b = os.path.join(tmp, 'a.wav'), os.path.join(tmp, 'b.wav')
                with wave.open(a, 'wb') as w:
                    w.setnchannels(1), w.setsampwidth(2), w.setframerate(said.sample_rate)
                    w.writeframes((np.clip(np.array(said.samples), -1, 1) * 32767).astype('<i2').tobytes())
                # Deeper, a touch of chest, no hiss, even loudness, silence cut off
                chain = f'asetrate={int(said.sample_rate * LOWER)},aresample={RATE},highpass=f=90,equalizer=f=220:t=q:w=1:g=3,equalizer=f=3200:t=q:w=1:g=2,acompressor=threshold=-20dB:ratio=4:attack=5:release=90:makeup=6dB,silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse'
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a, '-af', chain, '-ac', '1', b], check=True)
                x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', b, '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-'], check=True, capture_output=True).stdout, dtype=np.float32).astype(np.float64)
            assert len(x) > .25 * RATE, text
            x = np.tanh(x / np.sqrt((x ** 2).mean()) * .16)
            where[f'{kind}{i}'] = [round(at, 3), round(len(x) / RATE, 3), text]
            gap = np.zeros(int(.15 * RATE))
            parts += [x, gap]
            at += (len(x) + len(gap)) / RATE
    x = np.concatenate(parts)
    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(tmp, 'g.wav')
        with wave.open(w, 'wb') as fw:
            fw.setnchannels(1), fw.setsampwidth(2), fw.setframerate(RATE)
            fw.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-b:a', '56k', os.path.join(OUT, 'gus.mp3')], check=True)
    json.dump(where, open(os.path.join(OUT, 'gus.json'), 'w'), separators=(',', ':'))
    print(len(where), 'lines', round(len(x) / RATE, 1), 's', os.path.getsize(os.path.join(OUT, 'gus.mp3')) // 1024, 'KB')


main(sys.argv[1])
