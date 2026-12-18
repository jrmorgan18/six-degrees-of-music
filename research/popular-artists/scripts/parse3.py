import re,json
import parse2
from parse2 import A,names,add,strip,have
for k in list(A):
    if k in('album-equivalent units','digital singles','Soundtrack'): del A[k]
for d in A.values(): d['why']=[w for w in d['why'] if w[0]=='album']
t=strip(open('lists/List_of_highest-certified_digital_singles_in_the_United_States.wiki',encoding='utf-8').read()).split('==Entries by artist==')[0]
SONGS=[]
for row in re.split(r'\n\|-',t):
    c=[x.strip() for x in re.split(r'\n[|!]',row)[1:]]
    if len(c)<4: continue
    title=re.sub(r"\[\[(?:[^\]|]*\|)?|\]\]|scope=\"?row\"?\s*\|\s*|\"",'',c[0])
    n=names(c[1]); y=re.search(r'(19|20)\d{2}',c[2]); p=re.search(r'(\d+)\s*×',c[3])
    if not n or not y: print('skip',c[:4]); continue
    SONGS.append((title,int(y.group()),[b for a,b in n],p and int(p.group(1))))
    for a,b in n: add(a,b,why=['single',int(y.group()),title,p.group(1)+'x' if p else '?'])
for k,d in A.items():
    h=have(k) or have(d['page']); d['have']=h['id'] if h else None
json.dump(A,open('sales3.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
json.dump(SONGS,open('songs.json','w',encoding='utf-8'),ensure_ascii=False)
if __name__=='__main__':
    print(len(SONGS),'songs',len(A),'acts')
    new=[(k,d) for k,d in A.items() if not d['have']]
    print('missing',len(new))
    for k,d in new:
        if d['why'] and any(w[0]=='single' for w in d['why']): print(k,'|',[f"{w[1]} {w[2]} {w[3]}" for w in d['why'] if w[0]=='single'][:3],'|',d['page'])
