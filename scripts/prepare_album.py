"""Build web copies from the selected files only. Run in the repository root."""
import base64
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys

from PIL import Image, ImageOps

SOURCE = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('大哥的QQ空间')
OUT = Path('assets/album')
FFMPEG = os.environ.get('FFMPEG', 'ffmpeg')
# The order gives each selected file a stable, anonymous id. Never glob this folder.
PHOTOS = '''1798110724456_896.jpg 1798110727505_832.png 1798110730178_29.jpg
1798110733374_903.jpg 1798110735890_350.jpg 1798110738578_234.jpg
1798110741506_785.jpg 1798110743949_138.jpg 1798110747686_585.jpg'''.split()
VIDEOS = '''1798110632981_993 1798110640415_959 1798110662156_274 1798110670420_521
1798110676369_445 1798110783659_207 1798110800062_544 1798110813449_476
1798110824160_754 1798110839902_550 1798110853596_440 1798110867499_654
1798110877745_171 1798110905568_243 1798110925706_684 1798110940643_813
1798110961945_555'''.split()
# Poster times in seconds. These do not trim the actual videos.
TIMES = [2.1, 12.4, 12.2, 5.85, 0.6, 15.4, 6.1, 32.8, 5.8, 14.3, 2.4, 11.2, 0.86, 15.4, 2.4, 11.3, 2.4]


def probe(path):
    info = subprocess.run([FFMPEG, '-hide_banner', '-i', path], capture_output=True).stderr.decode(errors='replace')
    h, m, s = map(float, re.search(r'Duration: (\d+):(\d+):([\d.]+)', info).groups())
    size = re.search(r'Video: .*?, (\d+)x(\d+)', info).groups()
    return int(size[0]), int(size[1]), h * 3600 + m * 60 + s, info


def cover(image, width, height, duration=0):
    buf = io.BytesIO()
    image.save(buf, 'WEBP', quality=77, method=5)
    data = base64.b64encode(buf.getvalue()).decode('ascii')
    return dict(width=width, height=height, seconds=duration, poster='data:image/webp;base64,' + data)


def prepare():
    OUT.mkdir(parents=True, exist_ok=True)
    covers = {}
    for i, file in enumerate(PHOTOS, start=1):
        name = f'p{i:02}'
        with Image.open(SOURCE / ('Image_' + file)) as raw:
            photo = ImageOps.exif_transpose(raw).convert('RGB')
        photo.thumbnail((1800, 2160), Image.Resampling.LANCZOS)
        photo.save(OUT / f'{name}.webp', quality=90, method=5)
        # Keep the face or text in the square Polaroid. The viewer shows the full image.
        focus = {3: 0.22, 4: 0.25, 6: 0.39, 8: 0.12}.get(i, 0.5)
        small = ImageOps.fit(photo, (360, 360), Image.Resampling.LANCZOS, centering=(0.5, focus))
        covers[name] = cover(small, *photo.size)
    for i, (file, time) in enumerate(zip(VIDEOS, TIMES, strict=True), start=1):
        name = f'v{i:02}'
        src = SOURCE / f'Video_{file}.mp4'
        dest = OUT / f'{name}.mp4'
        _, _, length, info = probe(src)
        video = ['-c:v', 'copy'] if 'Video: h264' in info else [
            '-vf', 'scale=810:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'medium',
            '-crf', '20', '-maxrate', '2850k', '-bufsize', '5700k', '-pix_fmt', 'yuv420p']
        audio = ['-c:a', 'copy'] if 'Audio: aac' in info else ['-c:a', 'aac', '-b:a', '160k']
        cmd = [FFMPEG, '-v', 'error', '-nostdin', '-y']
        subprocess.run([*cmd, '-i', src, '-map', '0:v:0', '-map', '0:a:0', *video, *audio,
                        '-map_metadata', '-1', '-map_chapters', '-1', '-movflags', '+faststart', dest], check=True)
        width, height, seconds, check = probe(dest)
        if abs(length - seconds) > 0.08 or 'Video: h264' not in check or 'Audio: aac' not in check:
            raise ValueError(f'{name}: duration, video or audio mismatch')
        frame = subprocess.check_output([*cmd, '-ss', str(time), '-i', dest, '-frames:v', '1',
                                         '-f', 'image2pipe', '-vcodec', 'png', '-'])
        poster = Image.open(io.BytesIO(frame)).convert('RGB')
        poster.thumbnail((680, 680), Image.Resampling.LANCZOS)
        covers[name] = cover(poster, width, height, seconds)
        print(name, width, height, seconds, f'{dest.stat().st_size / 1e6:.2f} MB', flush=True)
    (OUT / 'covers.json').write_text(json.dumps(covers, separators=(',', ':')), encoding='utf8')
    print(len(covers), 'entries ready')


if __name__ == '__main__':
    prepare()
