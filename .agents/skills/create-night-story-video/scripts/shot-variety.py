"""Flag "slideshow" stretches: the same picture held while narration runs on.

Reads a render-keyframes output directory (manifest.json + frame-*.png),
sampled evenly with --auto N where N ~= duration_seconds / 5. Each frame is
reduced to a heavily blurred 16x8 colour signature of the picture area above
the subtitles, so camera setups compare as wholes and small acting (blinks,
breathing, a moving tail) do not count as a new image.

    python -X utf8 .agents/skills/create-night-story-video/scripts/shot-variety.py <keyframes-dir>
        [--same 6] [--max-hold 20] [--max-share 0.2]

Reports distinct setups, setups per minute, the longest hold of one setup and
the share of runtime of the most used setup; writes variety.jpg (contact
sheet with setup letters). Exit 1 when a limit is exceeded. The metric is a
signal for review, not a verdict: an intentional long hold (a silence, a
title card) is fine if the README says why. Requires Pillow.
"""

import argparse
import json
import sys
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFilter
except ImportError:
    sys.exit('Cần Pillow (pip install pillow). Không tự cài.')

parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument('dir')
parser.add_argument('--same', type=float, default=6.0, help='signature distance below which two samples are the same setup')
parser.add_argument('--max-hold', type=float, default=20.0, help='seconds one setup may stay on screen continuously')
parser.add_argument('--max-share', type=float, default=0.2, help='largest share of runtime for one setup')
parser.add_argument('--subtitle-band', type=float, default=0.2, help='bottom fraction ignored (subtitles)')
args = parser.parse_args()

root = Path(args.dir)
manifest = json.loads((root / 'manifest.json').read_text(encoding='utf-8'))
fps = manifest['fps']
duration = manifest['durationInFrames']
frames = sorted(manifest['frames'], key=lambda f: f['frame'])
if len(frames) < 4:
    sys.exit('Cần ít nhất 4 khung lấy mẫu đều (render-keyframes --auto N).')
gaps = [b['frame'] - a['frame'] for a, b in zip(frames, frames[1:])]
if max(gaps) > 2 * min(gaps) + 1:
    print('⚠ Khung không cách đều; nên dùng --auto để thời lượng giữ khung có nghĩa.')


def signature(path):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    im = im.crop((0, 0, w, int(h * (1 - args.subtitle_band))))
    small = im.filter(ImageFilter.GaussianBlur(w / 40)).resize((16, 8))
    pixels = small.get_flattened_data() if hasattr(small, 'get_flattened_data') else small.getdata()
    return list(pixels)


def distance(a, b):
    return sum(abs(x - y) for p, q in zip(a, b) for x, y in zip(p, q)) / (len(a) * 3)


sigs = [signature(root / f['file']) for f in frames]
reps, labels = [], []
for s in sigs:
    best = min(range(len(reps)), key=lambda i: distance(reps[i], s), default=None)
    if best is not None and distance(reps[best], s) < args.same:
        labels.append(best)
    else:
        reps.append(s)
        labels.append(len(reps) - 1)

# Each sample stands for the time until the next one.
spans = [(b['frame'] - a['frame']) for a, b in zip(frames, frames[1:])]
spans.append(duration - frames[-1]['frame'])
share = {}
for lab, span in zip(labels, spans):
    share[lab] = share.get(lab, 0) + span
holds, start = [], 0
for i in range(1, len(labels) + 1):
    if i == len(labels) or labels[i] != labels[start]:
        holds.append((sum(spans[start:i]) / fps, frames[start]['frame'], labels[start]))
        start = i
name = lambda i: f'#{i + 1}'
clock = lambda frame: f'{int(frame / fps // 60):02d}:{int(frame / fps % 60):02d}'
longest = max(holds)
top = max(share, key=share.get)
minutes = duration / fps / 60
print(f"{manifest['comp']}: {len(frames)} mẫu, {len(reps)} bố cục khác nhau, {len(reps) / minutes:.1f} bố cục/phút")
print(f'Giữ lâu nhất: {longest[0]:.0f} s (bố cục {name(longest[2])} từ khung {longest[1]})')
print(f'Bố cục dùng nhiều nhất: {name(top)} chiếm {share[top] / duration:.0%} thời lượng')
problems = [h for h in holds if h[0] > args.max_hold]
for secs, frame, lab in sorted(problems, reverse=True):
    print(f'  ✗ {clock(frame)} (khung {frame}): bố cục {name(lab)} giữ {secs:.0f} s')
for lab, frames_used in sorted(share.items(), key=lambda kv: -kv[1]):
    if frames_used / duration > args.max_share:
        print(f'  ✗ bố cục {name(lab)} chiếm {frames_used / duration:.0%} (> {args.max_share:.0%})')

cols, tw, th = 6, 256, 144
rows = -(-len(frames) // cols)
sheet = Image.new('RGB', (cols * tw, rows * (th + 16)), '#18181c')
draw = ImageDraw.Draw(sheet)
for i, (f, lab) in enumerate(zip(frames, labels)):
    x, y = i % cols * tw, i // cols * (th + 16)
    sheet.paste(Image.open(root / f['file']).convert('RGB').resize((tw, th)), (x, y))
    hot = any(h[1] <= f['frame'] < h[1] + h[0] * fps for h in problems)
    draw.text((x + 4, y + th + 2), f"{f['frame']}  [{name(lab)}]", fill='#ff7a5c' if hot else '#e8dca8')
sheet.save(root / 'variety.jpg', quality=88)
print(f'Xem: {(root / "variety.jpg").as_posix()}')
over_share = any(v / duration > args.max_share for v in share.values())
sys.exit(1 if problems or over_share else 0)
