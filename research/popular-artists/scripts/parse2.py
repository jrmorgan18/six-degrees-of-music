import re,json
from parse import strip,have,out as first
L='lists/'
def names(cell):
    r=[]
    cell=re.sub(r'\{\{[Ss]ortname\|([^|}]*)\|([^|}]*)(?:\|([^|}=]*))?[^}]*\}\}',lambda m:'[['+((m.group(3) or '').strip() or (m.group(1)+' '+m.group(2)).strip())+']]',cell)
    return [(a.strip(),(b or a).strip()) for a,b in re.findall(r'\[\[([^\]|]+)(?:\|([^\]]+))?\]\]',cell) if not a.startswith('File:')]
A={}  # artist -> facts
def add(link,show,**k):
    show=re.sub(r' \(.*\)','',show)
    d=A.setdefault(show,{'page':link,'why':[]}); 
    for a,b in k.items():
        if a=='why': d['why'].append(b)
        else: d[a]=b
for k,v in first.items():
    if v.get('world'): add(k,v['show'],world=v['world'],first=v['first'],active=v['active'])
t=strip(open(L+'List_of_highest-certified_music_artists_in_the_United_States.wiki',encoding='utf-8').read())
alb,sing=t.split('==Top 50 certified digital singles artists==')
sing=sing.split('==See also==')[0]
for part,key in ((alb,'us_albums'),(sing,'us_singles')):
    u=None
    for row in re.split(r'\n\|-',part.split('{|',1)[1]):
        cells=[re.sub(r'^\s*(?:(?:rowspan|style|align)="?[^|"]*"?\s*)+\|\s*','',c).strip() for c in re.split(r'\n\|',row)[1:]]
        n=next((names(c) for c in cells if names(c)),None)
        if not n: continue
        nums=[float(c) for c in cells if re.fullmatch(r'\d+(\.\d+)?',c)]
        if nums: u=nums[-1]
        add(n[0][0],n[0][1],**{key:u,'active_us':cells[-1]})
t=strip(open(L+'List_of_best-selling_albums_in_the_United_States.wiki',encoding='utf-8').read()).split('== See also')[0]
for row in re.split(r'\n\|-',t):
    c=[x.strip() for x in re.split(r'\n\|',row)[1:]]
    if len(c)<5: continue
    y=re.search(r'\d{4}',c[0]); 
    if not y: print('??',c[:3]); continue
    n=names(c[1]); title=re.sub(r"'{2,}|\[\[(?:[^\]|]*\|)?|\]\]",'',c[2])
    if not n: print('no artist',c[:3]); n=[(c[1],c[1])]
    for a,b in n: add(a,b,why=['album',int(y.group()),title,c[4]])
t=strip(open(L+'List_of_best-selling_singles_in_the_United_States.wiki',encoding='utf-8').read())
t=t.split('== Digital singles ==')[1].split('== See also')[0]
for row in re.split(r'\n\|-',t):
    c=[x.strip() for x in re.split(r'\n[|!]',row)[1:]]
    if len(c)<3: continue
    y=re.search(r'\b(19|20)\d{2}\b',' '.join(c[1:])); title=re.sub(r"\[\[(?:[^\]|]*\|)?|\]\]|scope=\"?row\"?\s*\|\s*",'',c[0])
    n=names(c[1])
    if not n: print('no artist',c[:4]); continue
    plat=re.findall(r'(\d+)×',' '.join(c))
    for a,b in n: add(a,b,why=['single',int(y.group()) if y else None,title,plat[-1]+'x' if plat else c[-1][:20]])
for k,d in A.items():
    h=have(k) or have(d['page']); d['have']=h['id'] if h else None
json.dump(A,open('sales2.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
if __name__=='__main__':
    for k,d in A.items():
        print(('HAVE ' if d['have'] else 'MISS ')+k,'|',d.get('world'),d.get('us_albums'),d.get('us_singles'),'|',d.get('first'),'|',[f"{w[1]} {w[2]} {w[3]}" for w in d['why']][:3],'|',d['have'] or d['page'])
