"""Build the fake microphone for the voice test: spoken candidate answers (espeak-ng) with pauses for Sam.
Usage: python3 tests/e2e/candidate-voice.py out.wav   (needs espeak-ng)"""
import subprocess, sys, tempfile, wave, os

RATE = 22050
PARTS = [  # (seconds of silence before, what the candidate says)
    (9, "Yes, I'm ready."),
    (8, "We had two weeks to launch the payments page. I cut the saved cards feature and shipped the core checkout on time."),
    (14, "We measured both options on one endpoint and kept REST for now, because it was faster for the team."),
    (14, "The bug is that it sorts by number. I will sort the keys by their count instead, most frequent first."),
    (20, ""),
]

def speak(text):
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        path = f.name
    subprocess.run(["espeak-ng", "-v", "en-us", "-s", "150", "-w", path, text], check=True)
    with wave.open(path) as w:
        assert w.getframerate() == RATE and w.getsampwidth() == 2 and w.getnchannels() == 1, w.getparams()
        frames = w.readframes(w.getnframes())
    os.remove(path)
    return frames

out = wave.open(sys.argv[1], "wb")
out.setnchannels(1); out.setsampwidth(2); out.setframerate(RATE)
for pause, text in PARTS:
    out.writeframes(b"\x00\x00" * int(RATE * pause))
    if text:
        out.writeframes(speak(text))
out.close()
with wave.open(sys.argv[1]) as w:
    print(f"{sys.argv[1]}: {w.getnframes() / RATE:.1f} s")
