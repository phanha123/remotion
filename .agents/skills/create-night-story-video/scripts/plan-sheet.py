"""Put the planned shot next to the rendered picture.

A shot list can say "low angle through the stick, the chief steps forward"
while the render shows two figures standing side by side at eye level. Pixel
metrics cannot see that gap; a reviewer reading the plan under each frame can.

    bun .agents/skills/create-night-story-video/scripts/shot-plan.mjs <story.ts> [--narration narration.json] --json plan.json
    python -X utf8 .agents/skills/create-night-story-video/scripts/plan-sheet.py <keyframes-dir> plan.json --out plan-sheet.jpg

<keyframes-dir> is any render-keyframes output (manifest.json + PNGs) of the
same cut the plan was timed on, e.g. frames from `shot-plan --frames` or one
frame per cue. For each shot the frame closest to its middle inside the shot
is used; shots with no rendered frame are listed as missing. Read-only on the
keyframes dir; writes only --out. Requires Pillow.
"""

import argparse
import json
import sys
import textwrap
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    sys.exit('Cần Pillow (pip install pillow). Không tự cài.')


def label_font(size):
    # Pillow's built-in bitmap font has no Vietnamese glyphs; use a local TTF.
    for name in ('segoeui.ttf', 'arial.ttf', 'DejaVuSans.ttf', 'NotoSans-Regular.ttf'):
        for folder in ('C:/Windows/Fonts', '/usr/share/fonts/truetype/dejavu', '/System/Library/Fonts/Supplemental', ''):
            try:
                return ImageFont.truetype(str(Path(folder) / name) if folder else name, size)
            except OSError:
                continue
    return ImageFont.load_default()

parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument('dir')
parser.add_argument('plan')
parser.add_argument('--out', required=True)
parser.add_argument('--cols', type=int, default=4)
args = parser.parse_args()

root = Path(args.dir)
manifest = json.loads((root / 'manifest.json').read_text(encoding='utf-8'))
plan = json.loads(Path(args.plan).read_text(encoding='utf-8'))
fps = manifest['fps']
frames = sorted(manifest['frames'], key=lambda f: f['frame'])

cells, missing = [], []
for shot in plan['shots']:
    start = round(shot['start'] * fps)
    end = round((shot['start'] + shot['seconds']) * fps)
    inside = [f for f in frames if start <= f['frame'] < end]
    if not inside:
        missing.append(shot)
        continue
    best = min(inside, key=lambda f: abs(f['frame'] - shot['frame']))
    cells.append((best, shot))

tw, th, text_h = 400, 225, 74
cols = args.cols
rows = -(-len(cells) // cols) if cells else 1
sheet = Image.new('RGB', (cols * tw, rows * (th + text_h)), '#16161a')
draw = ImageDraw.Draw(sheet)
head, body = label_font(13), label_font(12)
for i, (frame, shot) in enumerate(cells):
    x, y = i % cols * tw, i // cols * (th + text_h)
    with Image.open(root / frame['file']) as image:
        sheet.paste(image.convert('RGB').resize((tw, th)), (x, y))
    tag = ' · '.join(filter(None, [shot['lens'], shot.get('size') or 'cỡ?', shot.get('angle') or 'ngang']))
    minutes, seconds = divmod(int(shot['start']), 60)
    draw.text((x + 4, y + th + 2), f"{minutes:02d}:{seconds:02d} {frame['frame']}  {tag}", fill='#ffd27a', font=head)
    for n, line in enumerate(textwrap.wrap(shot.get('text', ''), 64)[:4]):
        draw.text((x + 4, y + th + 18 + n * 14), line, fill='#e8e2d0', font=body)
out = Path(args.out)
out.parent.mkdir(parents=True, exist_ok=True)
sheet.save(out, quality=86)
print(f'{len(cells)} góc có khung, {len(missing)} góc chưa có khung render → {out.as_posix()}')
for shot in missing[:12]:
    print(f"  ⚠ chưa có khung: {shot['scene']} {shot['lens']} ({shot['start']:.1f} s)")
