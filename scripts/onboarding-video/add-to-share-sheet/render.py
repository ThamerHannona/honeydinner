"""Render mobile/assets/onboarding/add-to-share-sheet.mp4 from Thamer's real iPhone recording.

Inputs (not committed, private): WORK/src30/%04d.jpg = add-app.mp4 decoded at 30fps, 720x1566;
WORK/fix3.png, fix4.png, fix5.png = his real screenshots of the Apps list / share sheet with his
red annotations removed. Output: 720x1566, 30fps, H.264, no audio.
Style matches share-tiktok.mp4: green numbered caption bar, honey tap rings, contacts blurred.
"""
import os, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

WORK = os.environ.get('WORK', '/workspace/hd-addapp-work')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(WORK, 'add-to-share-sheet.mp4')
W, H, FPS = 720, 1566, 30
FOREST, INK, HONEY, WHITE = (20, 112, 42), (20, 17, 13), (244, 170, 34), (255, 255, 255)
FONT = '/usr/share/fonts/truetype/sand-box/google/Nunito/Nunito-VariableFont_wght.ttf'
font = ImageFont.truetype(FONT, 29); font.set_variation_by_name('ExtraBold')
nfont = ImageFont.truetype(FONT, 22); nfont.set_variation_by_name('Black')

IG_GRID = (0, 770, 720, 1312)       # Instagram "Send to" people grid
IOS_PEOPLE = (20, 795, 700, 1000)   # iOS share sheet contact row (Wifey, Instinct, Minions, Ameel)

# Segments: real footage (src window, speed[, hold]) or a real screenshot (still, dur). Taps are source seconds for
# footage and seconds-into-segment for stills. bottom=True moves the caption down so it doesn't cover the blue Done check.
SEGS = [
    dict(src=(4.0, 4.5), speed=0.5, cap=1, text='Tap Share, then Share to…', taps=[(4.3, 664, 1153)], blur=[]),
    dict(src=(5.0, 6.85), speed=1.25, cap=1, text='Tap Share, then Share to…', taps=[(6.72, 368, 1384)], blur=[IG_GRID]),
    dict(src=(7.8, 10.35), speed=1.1, cap=2, text='Swipe the apps to the end, tap More', taps=[(10.18, 596, 1147)], blur=[IOS_PEOPLE]),
    dict(still='fix3.png', dur=2.3, cap=3, text='Tap + next to Honey, Dinner?', bottom=True, taps=[(0.9, 86, 752)], blur=[]),
    dict(still='fix4.png', dur=2.0, cap=4, text='Added! Tap the blue check', bottom=True, taps=[(1.0, 650, 180)], blur=[]),
    dict(still='fix5.png', dur=2.0, cap=5, text='Tap Honey, Dinner?', taps=[(1.0, 379, 1139)], blur=[IOS_PEOPLE]),
    dict(src=(18.6, 24.5), speed=2.8, cap=6, text='Honey, Dinner? reads the post', taps=[], blur=[]),
    dict(src=(24.5, 25.7), speed=1.0, hold=0.7, cap=7, text='Saved! You only add it once', taps=[], blur=[]),
]

def blur(im, box):
    x0, y0, x1, y1 = box
    region = im.crop(box).filter(ImageFilter.GaussianBlur(22))
    mask = Image.new('L', (x1 - x0, y1 - y0), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, x1 - x0 - 1, y1 - y0 - 1), 24, fill=255)
    im.paste(region, (x0, y0), mask.filter(ImageFilter.GaussianBlur(3)))

def caption(im, n, text, bottom=False):
    d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = (29, 1420, 689, 1497) if bottom else (29, 115, 689, 192)
    d.rounded_rectangle((x0 + 8, y0 + 8, x1 + 8, y1 + 8), 16, fill=INK)          # hard shadow
    d.rounded_rectangle((x0, y0, x1, y1), 16, fill=FOREST, outline=INK, width=3)
    cx, cy, r = 66, (y0 + y1) // 2, 19
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=HONEY, outline=INK, width=3)
    d.text((cx, cy + 1), str(n), font=nfont, fill=INK, anchor='mm')
    d.text((cx + r + 16, cy + 1), text, font=font, fill=WHITE, anchor='lm')

def ring(im, x, y, age):
    """age in seconds relative to the tap (-0.2 .. 0.6)."""
    if age < -0.25 or age > 0.6: return
    ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    if age < 0:  # finger arriving: dot fades in
        a = int(255 * (1 + age / 0.25)); r = 30
        d.ellipse((x - r, y - r, x + r, y + r), fill=HONEY + (int(a * 0.45),), outline=HONEY + (a,), width=7)
    else:
        p = age / 0.6
        r = 30 + 34 * p; a = int(255 * (1 - p))
        d.ellipse((x - 30, y - 30, x + 30, y + 30), fill=HONEY + (int(110 * (1 - p)),))
        d.ellipse((x - r - 2, y - r - 2, x + r + 2, y + r + 2), outline=INK + (int(a * 0.5),), width=11)
        d.ellipse((x - r, y - r, x + r, y + r), outline=HONEY + (a,), width=7)
    im.paste(Image.alpha_composite(im.convert('RGBA'), ov).convert('RGB'))

def src_frame(t):
    i = min(823, max(0, round(t * 30)))
    return Image.open(os.path.join(WORK, 'src30', f'{i:04d}.jpg')).convert('RGB')

ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                       '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', os.environ.get('CRF', '21'), '-pix_fmt', 'yuv420p',
                       '-profile:v', 'high', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
total = 0
stills = {}
for seg in SEGS:
    if 'still' in seg:
        n = round(seg['dur'] * FPS)
        base = stills.setdefault(seg['still'], Image.open(os.path.join(WORK, seg['still'])).convert('RGB').resize((W, H)))
        for k in range(n):
            t = k / FPS; im = base.copy()
            for b in seg['blur']: blur(im, b)
            for (tt, x, y) in seg['taps']: ring(im, x, y, t - tt)
            caption(im, seg['cap'], seg['text'], seg.get('bottom', False)); ff.stdin.write(im.tobytes())
        total += n
    else:
        a, b = seg['src']; n = round((b - a) / seg['speed'] * FPS)
        for k in range(n + round(seg.get('hold', 0) * FPS)):
            st = a + min(k, n - 1) / FPS * seg['speed']
            im = src_frame(st)
            for bx in seg['blur']: blur(im, bx)
            for (tt, x, y) in seg['taps']: ring(im, x, y, (st - tt) / seg['speed'])
            caption(im, seg['cap'], seg['text']); ff.stdin.write(im.tobytes())
            total += 1
ff.stdin.close(); ff.wait()
print('frames', total, 'seconds', total / FPS)
