import json,re,collections,sys
from parse import g,e
from fetch import text,index,discogs
from rosters import R,LEADS
acts=json.load(open('acts.json',encoding='utf-8'))
NODES={n['name']:n for n in g['nodes']+e['nodes']}
low={k.lower():k for k in R}
RENAME={'Foster The People':'Foster the People','YoungBoy Never Broke Again':'YoungBoy Never Broke Again','Juice Wrld':'Juice Wrld','XXXTentacion':'XXXTentacion','DJ Mustard':'Mustard','Ty Dolla Sign':'Ty Dolla Sign','Fun':'Fun'}
SKIP={'Pinkfong','Cast Recording','2Pac'}
# Not on the sales lists: singers of listed bands with solo catalogues, people already in the game, and four singers who join an otherwise isolated act to the rest
EXTRA={'Phoebe Bridgers':'Phoebe Bridgers','Florence Welch':'Florence Welch','Avril Lavigne':'Avril Lavigne',"Sinéad O'Connor":"Sinéad O'Connor",'Niall Horan':'Niall Horan','Liam Payne':'Liam Payne','Louis Tomlinson':'Louis Tomlinson','Gwen Stefani':'Gwen Stefani','will.i.am':'Will.i.am','Fergie':'Fergie (singer)','Big Boi':'Big Boi','André 3000':'André 3000','Macklemore':'Macklemore','Rob Thomas':'Rob Thomas (musician)','Slash':'Slash (musician)','Tyler Hubbard':'Tyler Hubbard','Nate Ruess':'Nate Ruess','Adam Levine':'Adam Levine','Brendon Urie':'Brendon Urie','Serj Tankian':'Serj Tankian','Takeoff':'Takeoff (rapper)','Harry Styles':'Harry Styles','Zayn Malik':'Zayn Malik','Mary J. Blige':'Mary J. Blige','Nas':'Nas','Dr. Dre':'Dr. Dre','Wyclef Jean':'Wyclef Jean','Miranda Lambert':'Miranda Lambert','Keith Urban':'Keith Urban','Eric Church':'Eric Church','Sheryl Crow':'Sheryl Crow','Sabrina Carpenter':'Sabrina Carpenter','Noah Kahan':'Noah Kahan','Steven Tyler':'Steven Tyler','Patrick Stump':'Patrick Stump','Diplo':'Diplo','Skrillex':'Skrillex','Adam Lambert':'Adam Lambert','Left Eye':'Lisa Lopes'}
IDN={n['name']:n['id'] for n in g['nodes']+e['nodes']}
for n_,p_ in EXTRA.items():
    if n_ not in acts: acts[n_]={'page':p_,'have':IDN.get(n_),'why':[],'extra':True}
SOLO=[k for k in acts if k.lower() not in low and k not in SKIP and not (acts[k]['have'] or '').startswith('b-')]
# every name that may appear in a credit -> canonical name in the game
POOL={}
for n,d in NODES.items():
    POOL[n]=n
    for a in d.get('aliases') or []: POOL.setdefault(a,n)
for k in acts:
    if k in SKIP: continue
    c=low.get(k.lower(),RENAME.get(k,k)); h=acts[k]['have']
    if h and c not in R:
        c=next((n for n,d in NODES.items() if d['id']==h and h.startswith('p-')),c)
    POOL.setdefault(k,c); POOL.setdefault(c,c); POOL.setdefault(re.sub(r' \(.*\)','',acts[k]['page']),c)
for n,(m,l) in R.items():
    POOL[n]=n
    for p,_ in m: POOL.setdefault(p,p)
POOL.update({'Migos':'Migos','Fugees':'Fugees','The Fugees':'Fugees','One Direction':'One Direction','Aerosmith':'Aerosmith','Genesis':'Genesis','Matchbox 20':'Matchbox Twenty','Smashing Pumpkins':'The Smashing Pumpkins','Zayn':'Zayn Malik','Lisa Lopes':'Left Eye','Lisa "Left Eye" Lopes':'Left Eye','Florence + the Machine':'Florence Welch','Florence and the Machine':'Florence Welch','Lauryn Hill':'Lauryn Hill','JAY-Z':'Jay-Z','Jay Z':'Jay-Z','Beyoncé Knowles':'Beyoncé','2Pac':'Tupac Shakur','Notorious B.I.G.':'The Notorious B.I.G.','Ye':'Kanye West','P!nk':'Pink','Ty Dolla $ign':'Ty Dolla Sign','Ke$ha':'Kesha','Puff Daddy':'Puff Daddy','Pharrell':'Pharrell Williams','Juice WRLD':'Juice Wrld','XXXTENTACION':'XXXTentacion','Dixie Chicks':'The Chicks','Black Eyed Peas':'The Black Eyed Peas','Lady Antebellum':'Lady A','Tiësto':'Tiësto','YoungBoy NBA':'YoungBoy Never Broke Again','Tip':'T.I.','Mø':'MØ','Andre 3000':'André 3000','*NSYNC':'NSYNC',"'N Sync":'NSYNC','N Sync':'NSYNC','OutKast':'Outkast','Cee Lo Green':'CeeLo Green','fun.':'Fun','Shelley FKA DRAM':'DRAM','D.R.A.M.':'DRAM','ASAP Rocky':'A$AP Rocky','Chance The Rapper':'Chance the Rapper','Fergie':'Fergie','Foster The People':'Foster the People','Mustard':'Mustard','Santana':'Santana','Childish Gambino':'Childish Gambino','Lil\' Wayne':'Lil Wayne','Snoop Lion':'Snoop Dogg','Love and Theft':None,'Big Boi':'Big Boi','Pitbull':'Pitbull','The-Dream':None,'Tip "T.I." Harris':'T.I.'})
POOL={a:c for a,c in POOL.items() if c and (c in NODES or c in R or c in [RENAME.get(k,k) for k in acts] or any(c==p for m,_ in R.values() for p,_ in m))}
KW=r'(?:featuring|feat\.?|ft\.?|with|and|vs\.?|versus|or|presents|presenting|introducing|starring|by|x|X|duet with|plus|meets|also|solo|the|con)'
BEFORE=r'(?:^|[(\[,&/+;:–—]|(?<![\w])'+KW+r')\s*$'
AFTER=r'^\s*(?:$|[)\],&/+;–—]|'+KW+r'(?![\w]))'
NAMES=sorted(POOL,key=len,reverse=True); BIG=re.compile('|'.join(r'(?<![\w$])'+re.escape(n)+r'(?![\w$])' for n in NAMES))
def clean(s):
    s=re.sub(r'<!--.*?-->','',s,flags=re.S); s=re.sub(r'<ref[^>]*/>','',s); s=re.sub(r'<ref[^>]*>.*?</ref>','',s,flags=re.S)
    s=re.sub(r'\{\{(?:efn|refn|Ref|ref|sfn|cite|Cite|dagger|double-dagger|Double-dagger|n/a|N/a|r\||rp)[^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*\}\}','',s)
    s=re.sub(r'\{\{(?:nowrap|small|smaller|nobold|nobr|lang\|\w+|big|center|normal)\|([^{}]*)\}\}',r'\1',s); s=re.sub(r'\{\{(?:nowrap|small|nobold|nobr)\|([^{}]*)\}\}',r'\1',s)
    s=re.sub(r"\{\{-?'s?\}\}|\{\{'\}\}","'",s); s=re.sub(r'\{\{nbsp\}\}|&nbsp;',' ',s); s=s.replace('{{!}}','|').replace('&amp;','&')
    return s
def unlink(s): return re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]',r'\1',s)
TARGETS=collections.defaultdict(collections.Counter)
def credits(s):
    for t,d in re.findall(r'\[\[([^\]|]+)(?:\|([^\]]+))?\]\]',s):
        if (d or t) in POOL: TARGETS[POOL[d or t]][t]+=1
    s=re.sub(r'<br\s*/?>',' ',s); s=re.sub(r'<[^>]+>','',unlink(s)); s=re.sub(r"'{2,}",'',s); s=re.sub(r'\s+',' ',s); s=re.sub(r'\{\{|\}\}',' ',s)
    out=[]
    masked=s
    for m in BIG.finditer(s):
        if re.search(BEFORE,s[:m.start()]) and re.search(AFTER,s[m.end():]): out.append(POOL[m.group()])
    others=len(re.findall(r',|&|\band\b|\bfeaturing\b',s))
    return list(dict.fromkeys(out)),s
def split_title(cell):
    c=re.sub(r'^[^"“]*?(?=["“])','',cell,count=1); m=re.match(r'\s*["“](.*?)["”](?![\w])(.*)$',c,re.S)
    if not m: return None,None
    return re.sub(r"'{2,}",'',unlink(m.group(1))).strip(' "'),m.group(2)
def tables(page):
    s=clean(text(page)); sec=''
    for part in re.split(r'(\n=+[^=\n]+=+)',s):
        if re.match(r'\n=+[^=\n]+=+$',part): sec=part.strip('\n= '); continue
        for tb in re.findall(r'\{\|.*?\n\|\}',part,re.S): yield sec,tb
def rows(tb):
    hdr=[];carry={}
    for r in re.split(r'\n\|-[^\n]*',tb):
        cells=[]
        for raw in re.split(r'\n\s*[|!](?![}\-+])',r)[1:]:
            for x in re.split(r'\|\||!!',raw):
                at=re.match(r'((?:\s*[\w-]+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s|"]+)\s*)+)\|(?!\|)',x); a=at.group(1) if at else ''
                cells.append((a,x[at.end():] if at else x))
        yield cells
def scan(page,self):
    out=[]
    for sec,tb in tables(page):
        if re.search(r'video|film|tour|production|writing|written',sec,re.I): continue
        head=' '.join(re.findall(r'!([^\n]*)',tb)[:14]); year=None; left=0; oc=re.search(r'(?:Other|Lead|Main|Primary)?\s*(?:performer|artist)\(?s?\)?',head,re.I)
        if re.search(r'Director',head): continue
        for cells in rows(tb):
            if not cells: continue
            i=next((i for i,(a,x) in enumerate(cells) if re.search(r'["“]',x[:200]) and ('row' in a or i==0)),None)
            # the year cell may span rows
            for a,x in cells[:3]:
                y=re.match(r"^\s*'*\(?((?:19|20)\d{2})\b",unlink(x).strip())
                if y:
                    sp=re.search(r'rowspan\s*=\s*"?(\d+)',a); year=int(y.group(1)); left=int(sp.group(1)) if sp else 1; break
            if i is None: left-=1; continue
            t,rest=split_title(cells[i][1])
            if t:
                who,s=credits(rest)
                guest=False
                if not who and oc and len(cells)>i+2:
                    for a,x in cells[i+1:i+3]:
                        if re.match(r"^\s*'*\(?(?:19|20)\d{2}",x.strip()): continue
                        who,s=credits(x.strip()); guest=bool(who); break
                who=[w for w in who if w!=self]
                if who: out.append({'title':t,'year':year if left>0 else None,'who':who,'credit':s.strip()[:160],'section':sec,'guest':guest,'page':index[page]['title']})
            left-=1
    return out
if __name__=='__main__':
    allc={}
    for k in SOLO+[x for x in acts if x.lower() in low]+[x for x in acts if (acts[x]['have'] or '').startswith('b-') and x.lower() not in low]:
        p=acts[k]['page']
        if not index.get(p): continue
        ds=[x for x in discogs(p) if index.get(x) and 'production' not in x.lower() and 'videograph' not in x.lower()]
        seen=set(); got=[]
        for x in ds+[p]:
            f=index[x]['file']
            if f in seen: continue
            seen.add(f); got+=scan(x,POOL.get(k,k))
        allc[POOL.get(k,k)]=got
    json.dump(allc,open('collabs.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
    for k,v in allc.items():
        ppl=collections.Counter(w for c in v for w in c['who']); print(f"{k}: {len(v)} songs, {len(ppl)} people |",', '.join(list(ppl)[:9]))
    odd=[(n,dict(t)) for n,t in TARGETS.items() if len(t)>1 or not next(iter(t)).startswith(n.split(' ')[0])]
    json.dump(odd,open('targets.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
