# Merges additions.py into one game's encores.json. Usage: python apply.py <game root> <rachel|music> [--check]
import json, re, sys, unicodedata
sys.path.insert(0, '.')
from additions import PEOPLE, BANDS, LINKS, MISSING_MEMBERS, RETYPE, COLLECTION, W

root, game = sys.argv[1], sys.argv[2]
added_on = '2026-12-18'
pins = json.load(open(f'before-{game}.json', encoding='utf-8'))


def dump(data):
    lines = ['{']
    keys = list(data)
    for i, key in enumerate(keys):
        value, comma = data[key], ',' if i < len(keys) - 1 else ''
        if isinstance(value, list) and value and isinstance(value[0], dict):
            lines.append(f'  "{key}": [')
            lines += [f'    {json.dumps(item, ensure_ascii=False)}' + (',' if j < len(value) - 1 else '') for j, item in enumerate(value)]
            lines.append(f'  ]{comma}')
        else:
            lines.append(f'  "{key}": {json.dumps(value, ensure_ascii=False)}{comma}')
    return '\n'.join(lines + ['}']) + '\n'


path = f'{root}/encores.json'
raw = open(path, encoding='utf-8').read()
encores = json.loads(raw)
assert dump(encores) == raw, 'serializer does not reproduce the file'
if '--check' in sys.argv:
    print('round trip ok'); sys.exit()

graph = json.load(open(f'{root}/graph.json', encoding='utf-8'))
nodes = graph['nodes'] + encores['nodes']
ids = {}
for node in nodes:
    assert node['name'] not in ids, f'duplicate name {node["name"]}'
    ids[node['name']] = node['id']
taken = {node['id'] for node in nodes}


def slug(name):
    plain = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', plain.lower().replace('&', 'and').replace("'", '')).strip('-')


def add_node(kind, name, extra):
    if name in ids:
        return
    new_id = ('p-' if kind == 'person' else 'b-') + slug(name)
    assert new_id not in taken, new_id
    node = {'kind': kind, 'id': new_id, 'name': name, **extra}
    if game == 'rachel' and kind == 'person':
        node['daily_from'] = added_on
    encores['nodes'].append(node)
    ids[name] = new_id
    taken.add(new_id)


for name, instruments, aliases in PEOPLE:
    add_node('person', name, {'primary_instruments': instruments, **({'aliases': aliases} if aliases else {})})
for band, _, _ in BANDS:
    add_node('band', band, {})

edges = graph['edges'] + encores['edges']
existing = {(frozenset((e['from'], e['to'])), e['type']) for e in edges}
count = 0


def add_edge(a, b, kind, years, page, note):
    global count
    key = (frozenset((ids[a], ids[b])), kind)
    if key in existing:
        return
    existing.add(key)
    encores['edges'].append({'from': ids[a], 'to': ids[b], 'type': kind, 'years': years,
                             'source_url': W + page, 'source_note': note, 'verified': 'yes'})
    count += 1


for band, page, members in BANDS:
    for member, years, note in members:
        add_edge(member, band, 'member_of', years, page, note)
for a, b, kind, years, page, note in LINKS + MISSING_MEMBERS:
    add_edge(a, b, kind, years, page, note)

for person, band, kind, note in RETYPE:
    for store in (graph['edges'], encores['edges']):
        for edge in store:
            if {edge['from'], edge['to']} == {ids[person], ids[band]} and edge['type'] != kind:
                edge.update(type=kind, source_url=W + band.replace(' ', '_'), source_note=note, verified='yes')
                print('retyped', person, band)

collection = {**COLLECTION, 'artists': [ids[name] for name in COLLECTION['artists']]}
encores['collections'] = [group for group in encores['collections'] if group['id'] != collection['id']] + [collection]
if game == 'music' and 'p-billy-strings' not in encores['popular']:
    encores['popular'].append('p-billy-strings')
for date, puzzle in pins.items():
    encores['daily_picks'].setdefault(date, puzzle)
encores['daily_picks'] = dict(sorted(encores['daily_picks'].items()))

open(path, 'w', encoding='utf-8', newline='\n').write(dump(encores))
graph_raw = open(f'{root}/graph.json', encoding='utf-8').read()
indent = 1 if graph_raw.startswith('{\n "') else 2
open(f'{root}/graph.json', 'w', encoding='utf-8', newline='\n').write(json.dumps(graph, ensure_ascii=False, indent=indent) + ('\n' if graph_raw.endswith('\n') else ''))
new_people = sum(1 for n in encores['nodes'] if n['kind'] == 'person') - sum(1 for n in json.loads(raw)['nodes'] if n['kind'] == 'person')
print(f'{game}: +{new_people} people, +{len(BANDS)} bands listed, +{count} links')
