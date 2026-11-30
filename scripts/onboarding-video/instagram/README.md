# Instagram share walkthrough video

Source for `mobile/assets/onboarding/share-instagram.mp4` (the looping Instagram how-to on the
onboarding "Save your first recipe" step and Profile → How to save).

There is no real Instagram screen recording (unlike `share-tiktok.mp4`), so this is an HTML mock of
Instagram's Reel UI → paper-plane share sheet → "Share to…" → iOS share sheet → Honey, Dinner?
share extension (copy and colors match `plugins/native-share/ShareExtensionViewController.swift`),
with the same green numbered captions and honey tap rings as the TikTok video. `index.html`
exposes `render(t)` for any time `t` (0–15 s), so frames are deterministic.

Re-render (Chrome + ffmpeg):

```sh
cd scripts/onboarding-video/instagram
mkdir -p fonts frames
curl -sL -o fonts/Inter.ttf   "https://github.com/google/fonts/raw/main/ofl/inter/Inter%5Bopsz,wght%5D.ttf"
curl -sL -o fonts/Gelasio.ttf "https://github.com/google/fonts/raw/main/ofl/gelasio/Gelasio%5Bwght%5D.ttf"
npm i --no-save playwright-core
node render.mjs frames 30          # 450 PNGs at 720×1566
ffmpeg -y -framerate 30 -i frames/f%04d.png -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p \
  -profile:v high -movflags +faststart -an ../../../mobile/assets/onboarding/share-instagram.mp4
```

`reel.jpg` is a generated food still (no third-party creator content).
