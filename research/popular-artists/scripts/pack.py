# Crops the downloaded photos and packs them into sheets, then records positions and credits in images.json.
# Usage: python -I pack.py <folder of photos> <photo-final.json> <game root> <crops.json> [--write]
# crops.json: {"id": [center x, center y, width]} as fractions of the photo, plus a cell height for bands, for photos whose default crop misses the face,
#             or {"id": null} to leave a photo out.
import sys, os, json, site
sys.path.append(site.getusersitepackages())
from PIL import Image, ImageOps, ImageDraw
Image.MAX_IMAGE_PIXELS = 40_000_000
photos_dir, final, root, crops_file = sys.argv[1:5]
write = '--write' in sys.argv
load = lambda p: json.load(open(p, encoding='utf-8'))
META, CROPS = load(final), load(crops_file)
G, E = load(f'{root}/graph.json'), load(f'{root}/encores.json')
nodes = {n['id']: n for n in G['nodes'] + E['nodes']}
links = {}
for e in G['edges'] + E['edges']:
    for i in (e['from'], e['to']): links[i] = links.get(i, 0) + 1
def dump(d):
    one = lambda v: json.dumps(v, ensure_ascii=False)
    part = lambda m: '{\n' + ',\n'.join(f'    {one(k)}: {one(v)}' for k, v in m.items()) + '\n  }'
    return '{\n' + ',\n'.join(f'  {one(k)}: {part(v)}' for k, v in d.items()) + '\n}\n'


raw = open(f'{root}/images.json', encoding='utf-8').read()
data = json.loads(raw)
assert dump(data) == raw
out = f'{root}/images' if write else os.path.join(os.path.dirname(os.path.abspath(crops_file)), 'preview')
os.makedirs(out, exist_ok=True)


def opened(i):
    for ext in ('.jpg', '.png'):
        path = os.path.join(photos_dir, i + ext)
        if os.path.exists(path):
            with Image.open(path, formats=('JPEG', 'PNG', 'GIF')) as im:
                im = ImageOps.exif_transpose(im)
                if im.mode in ('RGBA', 'LA', 'P'):
                    im = im.convert('RGBA'); flat = Image.new('RGB', im.size, 'white'); flat.paste(im, mask=im.split()[3]); return flat
                return im.convert('RGB')


def box(i, w, h, aspect):
    crop = CROPS.get(i)
    if crop:
        cx, cy, size = crop[:3]
        bw = size * w; bh = bw / aspect; x = cx * w - bw / 2; y = cy * h - bh / 2
    else:
        bw, bh = (w, w / aspect) if w / h < aspect else (h * aspect, h)
        x = (w - bw) / 2; y = (h - bh) * (.12 if i[0] == 'p' else .35)
    bw, bh = min(bw, w), min(bh, h)
    x = min(max(0, x), w - bw); y = min(max(0, y), h - bh)
    return (x, y, x + bw, y + bh)


have = [i for i in META if i in nodes and i not in data['photos'] and CROPS.get(i, 1) is not None and opened(i)]
have.sort(key=lambda i: (-links.get(i, 0), i))
people = [i for i in have if i[0] == 'p']; bands = [i for i in have if i[0] == 'b']
placed, sheets = {}, {}


def save(name, im):
    im.save(os.path.join(out, name), 'JPEG', quality=76, optimize=True, progressive=True)
    sheets[name] = {'width': im.width, 'height': im.height}


for s in range(0, len(people), 36):
    group = people[s:s + 36]; name = f'people-{12 + s // 36}.jpg'
    im = Image.new('RGB', (1056, 176 * -(-len(group) // 6)), '#1b1b1f')
    for k, i in enumerate(group):
        src = opened(i); x, y = k % 6 * 176, k // 6 * 176
        im.paste(src.resize((176, 176), Image.LANCZOS, box=box(i, *src.size, 1)), (x, y))
        placed[i] = (name, x, y, 176, 176)
    save(name, im)
shape = {}
for i in bands:
    w, h = opened(i).size
    if i in CROPS: shape[i] = (400, CROPS[i][3])
    elif h / w > .85: shape[i] = (max(224, min(400, round(336 * w / h / 16) * 16)), 336)
    else: shape[i] = (400, max(144, min(288, round(400 * h / w / 16) * 16)))
bands.sort(key=lambda i: (-shape[i][1], i))
rows = []
for i in bands:
    if not rows or sum(shape[j][0] for j in rows[-1]) + shape[i][0] > 1200: rows.append([])
    rows[-1].append(i)
for s in range(0, len(rows), 5):
    group = rows[s:s + 5]; name = f'bands-{8 + s // 5:02d}.jpg'
    im = Image.new('RGB', (1200, sum(shape[r[0]][1] for r in group)), '#1b1b1f'); y = 0
    for r in group:
        x = 0
        for i in r:
            src = opened(i); ww, hh = shape[i]
            im.paste(src.resize((ww, hh), Image.LANCZOS, box=box(i, *src.size, ww / hh)), (x, y))
            placed[i] = (name, x, y, ww, hh); x += ww
        y += shape[r[0]][1]
    save(name, im)
json.dump(placed, open(os.path.join(out if not write else os.path.dirname(os.path.abspath(crops_file)), 'placed.json'), 'w'), indent=0)
print(len(people), 'people', len(bands), 'bands', {n: os.path.getsize(os.path.join(out, n)) // 1000 for n in sheets}, 'KB')
if write:
    LICENSE = {'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/'}
    for name, size in sheets.items(): data['sheets'][name] = size
    for i in people + bands:
        m = META[i]; sheet, x, y, w, h = placed[i]
        entry = {'sheet': sheet, 'x': x, 'y': y, 'width': w, 'height': h, 'author': m['author'], 'license': m['license']}
        link = m['license_url'] or LICENSE.get(m['license'], '')
        if m['license'].startswith('CC'):
            assert link.startswith('https://creativecommons.org/'), (i, m)
        if link: entry['license_url'] = link
        entry['source'] = m['source']
        assert entry['author'] and entry['source'].startswith('https://commons.wikimedia.org/wiki/File:'), (i, m)
        data['photos'][i] = entry
    open(f'{root}/images.json', 'w', encoding='utf-8', newline='\n').write(dump(data))
