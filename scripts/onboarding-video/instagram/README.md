# Instagram share walkthrough video

`mobile/assets/onboarding/share-instagram.mp4` is Thamer's real iPhone screen recording of saving an
Instagram Reel to Honey, Dinner? (1206x2622, 26.2 s), edited the same way as `share-tiktok.mp4`:

- muted, scaled to 720x1566, H.264 with faststart
- the Explore grid is cut; waiting is sped up (the Reel at 1.6x, row swipe and iOS sheet at 2x,
  "Reading your post…" at 4x); all frames are real footage
- contacts in the Instagram share sheet and the iOS share-sheet people row are blurred
- green numbered caption bar at the top and honey tap rings on each real tap

Re-render (the source .mov is not committed):

```sh
cd scripts/onboarding-video/instagram
mkdir -p fonts && curl -sL -o fonts/Inter.ttf "https://github.com/google/fonts/raw/main/ofl/inter/Inter%5Bopsz,wght%5D.ttf"
npm i --no-save playwright-core
python3 edit.py /path/to/ig-recording.mov ../../../mobile/assets/onboarding/share-instagram.mp4
```

Cut list, blur boxes, tap times/positions and caption text are at the top of `edit.py`.
The earlier HTML mock (rejected) is in git history at 78a14c7.
