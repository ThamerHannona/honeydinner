#!/usr/bin/env python3
"""Edit Thamer's real Instagram screen recording into share-instagram.mp4 (same treatment as share-tiktok.mp4).

Usage: python3 edit.py <ig-recording.mov> <out.mp4>
Needs ffmpeg, node + playwright-core, Google Chrome, and fonts/Inter.ttf (see README).
"""
import json, os, subprocess, sys, shutil

SRC, OUT = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = 720, 1566, 30
K = W / 1206  # source is 1206x2622

# (src_start, src_end, speed): real footage only; waits are sped up, nothing is synthesized.
SEGS = [
    (0.80, 5.10, 1.6),   # Reel playing (skips the Explore grid)
    (5.10, 6.90, 1.0),   # tap paper plane -> IG share sheet slides up
    (6.90, 9.50, 2.0),   # swipe the bottom row
    (9.50, 9.95, 1.0),   # tap Share to...
    (9.95, 10.45, 2.0),
    (10.45, 12.40, 2.0), # iOS share sheet
    (12.40, 13.60, 1.0), # tap Honey, Dinner? -> share extension
    (13.60, 21.85, 4.0), # "Reading your post..." (wait sped up 4x)
    (21.85, 23.55, 1.0), # Saved -> tap Cook it now
    (23.55, 25.00, 2.5), # "Bringing your recipe over..."
    (25.00, 26.15, 1.0), # cook mode, step 1
]

def out_t(s):
    t = 0.0
    for a, b, sp in SEGS:
        if s <= b:
            return t + max(0.0, s - a) / sp
        t += (b - a) / sp
    return t

DUR = out_t(SEGS[-1][1])

# Blur boxes in 720-wide coords, on the source timeline: (t0, t1, x, y, w, h)
BLURS = [
    (5.38, 5.57, 0, 746, 720, 820),    # IG share sheet sliding up (contacts)
    (5.57, 9.76, 0, 770, 720, 540),    # IG share sheet contacts grid (names + avatars)
    (9.76, 10.04, 0, 658, 720, 908),    # IG share sheet sliding down
    (10.555, 10.62, 300, 776, 420, 260), # iOS share sheet zooming in (lower right)
    (10.62, 13.50, 12, 776, 696, 240),  # iOS share sheet people row
]

# Taps on the source timeline, positions in source px (1206x2622)
TAPS = [
    (5.33, 1112, 1837),   # paper plane
    (9.72, 594, 2308),    # Share to...
    (12.88, 985, 1932),   # Honey, Dinner?
    (23.08, 598, 2389),   # Cook it now
]
CAPS = [
    (0.0, '1', 'Find a dinner on Instagram'),
    (out_t(4.45), '2', 'Tap the paper plane'),
    (out_t(5.50), '3', 'Swipe the row, tap Share to…'),
    (out_t(10.50), '4', 'Tap Honey, Dinner?'),
    (out_t(13.45), '5', 'I read the whole post for you'),
    (out_t(21.90), '6', 'Saved! Tap Cook it now'),
    (out_t(23.55), '7', 'Cook it, step by step'),
]
cfg = {
    'dur': DUR, 'fps': FPS,
    'caps': CAPS,
    'taps': [{'t': out_t(t), 'x': x * K / 2, 'y': y * K / 2} for t, x, y in TAPS],  # CSS px (DPR 2)
}
work = os.path.join(HERE, 'work'); shutil.rmtree(work, ignore_errors=True); os.makedirs(work + '/ov')
json.dump(cfg, open(work + '/cfg.json', 'w'), indent=1)
print(json.dumps(cfg, indent=1))

# 1) overlay layer (captions + tap rings) as transparent PNGs
subprocess.run(['node', os.path.join(HERE, 'render-overlay.mjs'), work + '/cfg.json', work + '/ov'], check=True)

# 2) footage: scale, blur, cut/speed, overlay, encode
f = [f'[0:v]fps=60,scale={W}:{H}:flags=lanczos,setsar=1,split={len(BLURS)+1}[base]' + ''.join(f'[c{i}]' for i in range(len(BLURS)))]
cur = 'base'
for i, (t0, t1, x, y, w, h) in enumerate(BLURS):
    f.append(f'[c{i}]crop={w}:{h}:{x}:{y},boxblur=luma_radius=28:luma_power=3:chroma_radius=14:chroma_power=2[b{i}]')
    f.append(f"[{cur}][b{i}]overlay={x}:{y}:enable='between(t,{t0},{t1})'[o{i}]")
    cur = f'o{i}'
f.append(f'[{cur}]split={len(SEGS)}' + ''.join(f'[s{i}]' for i in range(len(SEGS))))
for i, (a, b, sp) in enumerate(SEGS):
    f.append(f'[s{i}]trim={a}:{b},setpts=(PTS-STARTPTS)/{sp}[t{i}]')
f.append(''.join(f'[t{i}]' for i in range(len(SEGS))) + f'concat=n={len(SEGS)}:v=1:a=0,fps={FPS}[cut]')
f.append('[cut][1:v]overlay=0:0:shortest=1,format=yuv420p[v]')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', SRC, '-framerate', str(FPS), '-i', work + '/ov/f%04d.png',
                '-filter_complex', ';'.join(f), '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27',
                '-profile:v', 'high', '-movflags', '+faststart', OUT], check=True)
print('wrote', OUT, f'{DUR:.2f}s')
