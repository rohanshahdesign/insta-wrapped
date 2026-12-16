# Reel 3 v2: energetic explainer (43 s)

Voice: Gemini TTS, voice Puck, one call per line (`vo/lines.txt`), lead-in cut, joined with short gaps (`vo/timing.json`);
word times in `vo/words.json`.

Build and render (assets `cards/`, `fonts/`, `shots/` next to the HTML, not committed):

```bash
python3 build.py                     # injects timing + words into reel4.html
node events.cjs > events.json        # exact animation event times for the sound timeline
python3 sfx4.py && python3 beat4.py 42.78
bash ~/.claude/skills/insta-reel-pipeline/scripts/mix.sh vo/vo_full.wav sfx_track.wav beat4.wav 42.78 mix4.wav
node render-mb.cjs reel4.html frames 30 4   # motion blur: 4 sub-frames per frame
```
