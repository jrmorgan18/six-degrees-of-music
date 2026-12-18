import re,json
R='../../../'
g=json.load(open(R+'graph.json',encoding='utf-8')); e=json.load(open(R+'encores.json',encoding='utf-8'))
names={}
for n in g['nodes']+e['nodes']:
    for a in [n['name']]+list(n.get('aliases') or []): names[a.lower().replace('the ','')]=n
def strip(s):
    s=re.sub(r'<!--.*?-->','',s,flags=re.S); s=re.sub(r'<ref[^>]*/>','',s); s=re.sub(r'<ref[^>]*>.*?</ref>','',s,flags=re.S); return s
def have(n):
    k=re.sub(r' \(.*\)','',n).lower().replace('the ','')
    return names.get(k)
out={}
t=strip(open('lists/List_of_best-selling_music_artists.wiki',encoding='utf-8').read())
for sec in re.split(r'\n\|-',t):
    m=re.search(r'\n! scope="row" ?\|? ?\[\[([^\]|]+)(?:\|([^\]]+))?\]\]',sec)
    if not m: continue
    cells=[c.strip() for c in re.split(r'\n\| ?',sec)]
    first=re.search(r'\d{4}',cells[3] if len(cells)>3 else '')
    claim=re.findall(r'([\d.]+) million',cells[-1]); us=re.search(r'US\]*: ([\d.]+) million',sec)
    out[m.group(1)]={'show':m.group(2) or m.group(1),'world':float(claim[0]) if claim else None,'active':cells[2],'first':int(first.group()) if first else None,'genre':cells[4][:60] if len(cells)>4 else ''}
t=strip(open('lists/List_of_highest-certified_music_artists_in_the_United_States.wiki',encoding='utf-8').read())
alb,sing=t.split('==Top 50 certified digital singles artists==')
for part,key in ((alb,'us_albums'),(sing,'us_singles')):
    units=None; span=0
    for sec in re.split(r'\n\|-',part):
        c=[re.sub(r'^rowspan="?\d+"?\s*\|\s*','',x).strip() for x in re.split(r'\n\|\s*',sec)[1:]]
        m=re.search(r'\[\[([^\]|]+)(?:\|([^\]]+))?\]\]',sec)
        nums=[x for x in c if re.fullmatch(r'[\d.]+',x)]
        if not m or 'File:' in m.group(1): continue
        if len(nums)>=2: units=float(nums[1])
        elif len(nums)==1: units=units
        d=out.setdefault(m.group(1),{'show':m.group(2) or m.group(1),'active':c[-1] if c else ''})
        d[key]=units
for k,d in out.items():
    h=have(d['show']) or have(k); d['have']=h['id'] if h else None
json.dump(out,open('sales.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
if __name__=='__main__':
    print(len(out), sum(1 for d in out.values() if d.get('world')), sum(1 for d in out.values() if d.get('us_albums')), sum(1 for d in out.values() if d.get('us_singles')))
    for lab,f in (('MISSING',lambda d:not d['have']),('HAVE',lambda d:d['have'])):
        print('##',lab)
        for k,d in sorted(out.items(),key=lambda x:-(x[1].get('world') or 0)):
            if f(d): print(k,'|',d.get('world'),d.get('us_albums'),d.get('us_singles'),'|',d.get('first'),re.sub(r"\{\{.*?\}\}|'''",'',d['active'])[:45], '|', d['have'] or '')
