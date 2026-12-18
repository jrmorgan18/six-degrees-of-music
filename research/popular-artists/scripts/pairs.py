import json,re,collections
from collabs import POOL,R,LEADS,NODES,acts
C=json.load(open('collabs.json',encoding='utf-8')); SONGS=json.load(open('songs.json',encoding='utf-8'))
BAD=re.compile(r'\bcover\b|original|sampl|interpol|tribute|written|writer|produced|remix by|remixed|mashup|parody|medley|\bvs\b|response|cameo|uncredited|based on|performed by|as part of|artists for|dedicated|from the|live at|demo',re.I)
BADSEC=re.compile(r'remix|cover|sampl|writ|produc|video|film|unreleased|credits|tour|cameo|live|tribute|personnel|track',re.I)
JOIN=re.compile(r'featuring|feat\.|ft\.|\bwith\b|\band\b|&|,|/|\bx\b|duet|presents|\+',re.I)
def tier(c):
    s=c['section'].lower()
    if c['guest']: return 4
    if re.search(r'single|lead|featur|main|collab|promo',s) or re.fullmatch(r'(19|20)\d0s',s): return 1 if 'guest' not in s and 'other' not in s else 3
    if re.search(r'chart|certif',s): return 2
    return 3
P={}  # frozenset(a,b)->list
def put(a,b,**k):
    if a!=b: P.setdefault(frozenset((a,b)),[]).append(k)
for self,cs in C.items():
    for c in cs:
        if BAD.search(c['credit']) or BADSEC.search(c['section']): continue
        if re.search(r'remix|mix\)|version',c['credit'],re.I) and not re.search(r'featuring|feat|with',c['credit'],re.I): continue
        if not c['guest'] and not JOIN.search(c['credit']): 
            # "(Drake)" style credits are fine in an "as featured artist" table
            if not re.search(r'featur|guest',c['section'],re.I): continue
        t=tier(c)
        who=[w for w in c['who'] if w!=self]
        for w in who: put(self,w,title=c['title'],year=c['year'],page=c['page'],t=t,by=self,sec=c['section'],credit=c['credit'])
dia={}
for t,y,n,p in SONGS:
    n=[POOL.get(x) or POOL.get(re.sub(r' \(.*\)','',x)) for x in n]; n=[x for x in n if x]
    for i in range(len(n)):
        for j in range(i+1,len(n)):
            put(n[i],n[j],title=t,year=y,page='List of highest-certified digital singles in the United States',t=0,by='diamond',sec='Diamond',credit='')
def norm(t): return re.sub(r'[^a-z0-9]','',re.sub(r'\(.*?\)','',t.lower()))
BEST={}
for k,v in P.items():
    if len(k)<2: continue
    by=collections.defaultdict(list)
    for x in v: by[norm(x['title'])].append(x)
    score=lambda xs:(min(x['t'] for x in xs),-len({x['by'] for x in xs}),xs[0]['year'] or 3000)
    xs=min(by.values(),key=score); x=min(xs,key=lambda x:(x['t'],x['year'] is None))
    year=x['year'] or next((z['year'] for z in xs if z['year']),None)
    src=next((z['page'] for z in xs if z['by']!='diamond'),x['page'])
    BEST[k]={'title':x['title'],'year':year,'page':src,'t':x['t'],'both':len({z['by'] for z in xs if z['by']!='diamond'})>1,'n':len(by),'credit':x['credit'],'sec':x['sec'],'by':x['by']}
if __name__=='__main__':
    print(len(BEST),collections.Counter((b['t'],b['both']) for b in BEST.values()))
    deg=lambda f:collections.Counter(a for k,b in BEST.items() if f(b) for a in k)
    for f,l in((lambda b:b['t']<=1,'singles'),(lambda b:b['t']<=2,'+charted'),(lambda b:b['t']<=3 ,'+other'),(lambda b:1,'+guest')):
        d=deg(f); print(l,sum(1 for b in BEST.values() if f(b)),d.most_common(14))
    print(collections.Counter(c['section'] for cs in C.values() for c in cs).most_common(70))
