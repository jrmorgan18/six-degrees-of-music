# Checks that every cited Wikipedia page was fetched and names both ends of each link.
import json, re, sys, urllib.parse
sys.path.insert(0, '.')
from additions import PEOPLE, BANDS, LINKS, MISSING_MEMBERS, RETYPE

pages = {}
for folder in ['wiki', 'wikib']:
    for info in json.load(open(f'{folder}/index.json', encoding='utf-8')).values():
        pages[info['title']] = open(f'{folder}/{info["file"]}', encoding='utf-8').read()

aliases = {name: alias for name, _, alias in PEOPLE}
problems = 0

def text_for(slug):
    title = urllib.parse.unquote(slug).replace('_', ' ')
    return pages.get(title)

def mentioned(name, text):
    plain = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', text)
    options = [name] + aliases.get(name, []) + [name.split()[-1]]
    if name.startswith('The '):
        options.append(name[4:])
    return any(option.lower() in plain.lower() for option in options if len(option) > 2)

def check(page, *names):
    global problems
    text = text_for(page)
    if text is None:
        print('NOT FETCHED', page, names); problems += 1; return
    for name in names:
        if not mentioned(name, text):
            print('NOT ON PAGE', page, '->', name); problems += 1

for band, page, members in BANDS:
    for member, *_ in members:
        check(page, member)
for a, b, _, _, page, _ in LINKS + MISSING_MEMBERS:
    check(page, a, b)
print('problems:', problems)
