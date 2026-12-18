# Adds the 31 acts that broke through before 1980. Usage: python merge2.py <game root>
import json, re, sys, unicodedata, collections
from urllib.parse import quote
from fetch import text, index
from rosters2 import R2
from merge_dump import dump
import years

root = sys.argv[1]
load = lambda p: json.load(open(p, encoding='utf-8'))
for band, (page, _, _) in R2.items():
    years.BAND_PAGE_EXTRA[band] = page
    years.low.pop(band.lower(), None)
SOLO = {
    'Cliff Richard': (['vocals'], 'pop', []), 'Julio Iglesias': (['vocals'], 'world', []),
    'Roberto Carlos': (['vocals'], 'world', []), 'Meat Loaf': (['vocals'], 'rock', []),
    'Olivia Newton-John': (['vocals'], 'pop', []), 'Donna Summer': (['vocals'], 'soul', []),
    'Johnny Hallyday': (['vocals'], 'world', []), 'Barry Manilow': (['vocals', 'piano'], 'pop', []),
    'Patsy Cline': (['vocals'], 'country', []), 'Brenda Lee': (['vocals'], 'country', []),
}
GENRE = {'ABBA': 'pop', 'Bee Gees': 'pop', 'The Carpenters': 'pop', 'Earth, Wind & Fire': 'soul', 'The Supremes': 'soul'}
ALIAS = {'Anni-Frid Lyngstad': ['Frida'], 'Jeff Baxter': ['Skunk Baxter'], 'Patrick Simmons': ['Pat Simmons'], 'Richard Wright': ['Rick Wright']}
YEARS = {}
for line in '''
ABBA|Agnetha Fältskog|1972–1982, 2018–2021
ABBA|Björn Ulvaeus|1972–1982, 2018–2021
ABBA|Benny Andersson|1972–1982, 2018–2021
ABBA|Anni-Frid Lyngstad|1972–1982, 2018–2021
Journey|Steve Perry|1977–1987, 1995–1998
Journey|Gregg Rolie|1973–1980
Journey|Ross Valory|1973–1985, 1995–2020
Journey|Steve Smith|1978–1985, 1995–1998, 2015–2020
Journey|Aynsley Dunbar|1974–1978
Journey|Randy Jackson|1985–1987, 2020–2021
Journey|Deen Castronovo|1998–2015, 2021–2026
Foreigner|Lou Gramm|1976–1990, 1992–2003
Foreigner|Ian McDonald|1976–1980
Foreigner|Al Greenwood|1976–1980
Foreigner|Dennis Elliott|1976–1993
Foreigner|Ed Gagliardi|1976–1979
Foreigner|Rick Wills|1979–1991
Chicago|Terry Kath|1967–1978
Chicago|Peter Cetera|1967–1985
Chicago|Danny Seraphine|1967–1990
Chicago|Bill Champlin|1981–2009
Chicago|Walter Parazaider|1967–2018
The Carpenters|Karen Carpenter|1965–1983
The Carpenters|Richard Carpenter|1965–1983
Earth, Wind & Fire|Maurice White|1969–1984, 1987–2016
Earth, Wind & Fire|Al McKay|1973–1980
Earth, Wind & Fire|Larry Dunn|1972–1984
Earth, Wind & Fire|Andrew Woolfolk|1973–1984, 1987–1993
Earth, Wind & Fire|Fred White|1974–1984
The Supremes|Diana Ross|1959–1970
Boston|Brad Delp|1975–1989, 1994–2007
Boston|Barry Goudreau|1975–1981
Boston|Fran Sheehan|1975–1983
Boston|Sib Hashian|1975–1983
Creedence Clearwater Revival|Tom Fogerty|1968–1971
Lynyrd Skynyrd|Johnny Van Zant|1987–present
Lynyrd Skynyrd|Rickey Medlocke|1971–1972, 1996–present
REO Speedwagon|Dave Amato|1989–2024
Toto|Jeff Porcaro|1977–1992
Toto|Steve Porcaro|1977–1987, 2010–2019
Toto|Bobby Kimball|1977–1984, 1998–2008
Toto|David Hungate|1977–1982, 2014–2015
Toto|Mike Porcaro|1982–2007
The Doobie Brothers|Jeff Baxter|1974–1979
The Doobie Brothers|Tiran Porter|1971–1980, 1987–1991
The Doobie Brothers|John Hartman|1970–1979, 1987–1991
The Doobie Brothers|Michael Hossack|1971–1973, 1987–1991, 1993–2012
The Doobie Brothers|Keith Knudsen|1973–1982, 1993–2005
Lynyrd Skynyrd|Bob Burns|1964–1974
Lynyrd Skynyrd|Artimus Pyle|1975–1977, 1979, 1987–1991
'''.strip().split('\n'):
    band, member, span = line.split('|')
    YEARS[band, member] = span
JOB = {'vocals': 'sings', 'guitar': 'plays guitar', 'bass': 'plays bass', 'drums': 'plays drums', 'keyboards': 'plays keyboards',
       'piano': 'plays piano', 'saxophone': 'plays saxophone', 'trombone': 'plays trombone', 'trumpet': 'plays trumpet', 'percussion': 'plays percussion'}

path = f'{root}/encores.json'
raw = open(path, encoding='utf-8').read()
E = json.loads(raw)
assert dump(E) == raw
G = load(f'{root}/graph.json')
ids = {n['name']: n['id'] for n in G['nodes'] + E['nodes']}
taken = set(ids.values())
new = []


def slug(name):
    plain = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', plain.replace('&', 'and').replace("'", '')).strip('-')


def add(kind, name, extra):
    if name in ids:
        print('already in:', name)
        return
    new_id = ('p-' if kind == 'person' else 'b-') + slug(name)
    assert new_id not in taken, new_id
    E['nodes'].append({'kind': kind, 'id': new_id, 'name': name, **extra})
    ids[name] = new_id
    taken.add(new_id)
    new.append(name)


genre = {}
for name, (instruments, where, aliases) in SOLO.items():
    add('person', name, {'primary_instruments': instruments, **({'aliases': aliases} if aliases else {})})
    genre[name] = where
for band, (_, members, _) in R2.items():
    add('band', band, {})
    for member, instruments in members:
        fresh = member not in ids
        add('person', member, {'primary_instruments': [x.strip() for x in instruments.split(',')], 'aliases': [band] + ALIAS.get(member, [])})
        if fresh:
            genre[member] = GENRE.get(band, 'rock')

used = {frozenset((x['from'], x['to'])) for x in G['edges'] + E['edges']}
count = collections.Counter()
curly = lambda s: s.replace("'", '’')


def edge(a, b, kind, span, page, note):
    for name in (a, b):
        if name not in ids:
            print('not in game, link skipped:', a, '–', b)
            return
    assert index.get(page), page
    key = frozenset((ids[a], ids[b]))
    assert len(key) == 2
    if key in used:
        count['already linked'] += 1
        print('already linked:', a, '–', b)
        return
    used.add(key)
    count[kind] += 1
    E['edges'].append({'from': ids[a], 'to': ids[b], 'type': kind, 'years': span,
                       'source_url': 'https://en.wikipedia.org/wiki/' + quote(page.replace(' ', '_'), safe="()_,:'!/.-~*"),
                       'source_note': note, 'verified': 'yes'})


for band, (page, members, _) in R2.items():
    for member, instruments in members:
        span = YEARS.get((band, member)) or years.find(band, member)[0]
        assert span and '<' not in span and len(span) < 60, (band, member, span)
        job = JOB[instruments.split(',')[0].strip()]
        if 'present' not in span:
            job = 'sang' if job == 'sings' else job.replace('plays', 'played')
        edge(member, band, 'member_of', span, page, curly(f'{member} {job} in {band}.'))
for line in open('links2.txt', encoding='utf-8').read().strip().split('\n'):
    a, b, kind, span, page, note = line.split('|')
    edge(a, b, {'P': 'performed_with', 'R': 'recorded_with'}[kind], span, page, note)

# Put the best known at the front of the picker's rock list and spread the rest through Popular.
front = ['Pink Floyd', 'Eagles', 'ABBA', 'Bee Gees', 'The Beach Boys', 'Van Halen', 'Kiss', 'Journey', 'Earth, Wind & Fire', 'The Supremes',
         'Creedence Clearwater Revival', 'Lynyrd Skynyrd', 'Rush', 'ZZ Top', 'Chicago', 'Donna Summer', 'Olivia Newton-John', 'Barry Manilow',
         'Patsy Cline', 'The Carpenters', 'Boston', 'Foreigner', 'Toto', 'The Doobie Brothers', 'Meat Loaf']
popular = [x for x in E['popular'] if x not in {ids[n] for n in front}]
for spot, name in enumerate(front):
    popular.insert(7 + spot * 3, ids[name])
E['popular'] = popular
classic = ['David Gilmour', 'Roger Waters', 'Don Henley', 'Joe Walsh', 'Glenn Frey', 'Eddie Van Halen', 'David Lee Roth', 'Sammy Hagar', 'Steve Perry',
           'Gene Simmons', 'Paul Stanley', 'Brian Wilson', 'John Fogerty', 'Billy Gibbons', 'Geddy Lee', 'Neil Peart', 'Ronnie Van Zant', 'Peter Cetera',
           'Lou Gramm', 'Tom Scholz', 'Kevin Cronin', 'Steve Lukather', 'Meat Loaf', 'Michael McDonald', 'Mick Jagger', 'Eric Clapton', 'Jimmy Page',
           'Stevie Nicks', 'Tom Petty', 'Freddie Mercury', 'Pete Townshend', 'Elton John', 'Billy Joel', 'Phil Collins', 'Bob Seger']
group = {'id': 'classic-rock', 'label': 'Classic rock', 'artists': [ids[n] for n in classic if n in ids]}
print('not in classic list:', [n for n in classic if n not in ids])
E['collections'] = [c for c in E['collections'] if c['id'] != 'classic-rock']
E['collections'].insert(next(i for i, c in enumerate(E['collections']) if c['id'] == 'modern-rock'), group)
open(path, 'w', encoding='utf-8', newline='\n').write(dump(E))

raw = open(f'{root}/genres.json', encoding='utf-8').read()
data = json.loads(raw)
end = '\n' if raw.endswith('\n') else ''
assert json.dumps(data, ensure_ascii=False, indent=1) + end == raw
done = {i for g in data['genres'] for i in g['artists']}
for g in data['genres']:
    g['artists'] = sorted(g['artists'] + [ids[n] for n, where in genre.items() if where == g['id'] and ids[n] not in done])
open(f'{root}/genres.json', 'w', encoding='utf-8', newline='\n').write(json.dumps(data, ensure_ascii=False, indent=1) + end)
print(sum(ids[n][0] == 'p' for n in new), 'people', sum(ids[n][0] == 'b' for n in new), 'bands', dict(count))
