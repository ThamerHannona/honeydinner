# add-to-share-sheet.mp4

Onboarding "Add Honey, Dinner? to your share sheet" walkthrough, cut from Thamer's real iPhone screen
recording (Nov 30, 2026) plus three of his real screenshots of the iOS Apps list / share sheet (his red
annotations removed). Contacts in the Instagram "Send to" grid and the iOS share-sheet people row are blurred.

Private inputs are not committed. To re-render:

1. `ffmpeg -i add-app.mp4 -vf "fps=30,scale=720:1566:flags=lanczos" -q:v 2 -start_number 0 $WORK/src30/%04d.jpg`
2. Put the cleaned screenshots at `$WORK/fix3.png` (Apps list, + next to Honey, Dinner?), `$WORK/fix4.png`
   (Honey, Dinner? in Favorites) and `$WORK/fix5.png` (share sheet showing Honey, Dinner?).
3. `WORK=... python3 render.py ../../../mobile/assets/onboarding/add-to-share-sheet.mp4`

Output: 720x1566, 30 fps, H.264 High, no audio, faststart, ~15 s, ~2.2 MB.
