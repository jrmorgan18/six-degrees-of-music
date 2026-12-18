import json,re,collections
from pairs import BEST,P
from collabs import R,LEADS,NODES,POOL,acts,SOLO
from parse import g,e
DEAD={'Elvis Presley','Hank Williams','Nat King Cole','Frank Sinatra','Bob Marley','Johnny Cash','Judy Garland','Bing Crosby','Ivie Anderson','Loretta Lynn','Ray Charles','Louis Armstrong','John Lennon','Jimi Hendrix','Janis Joplin','Patsy Cline','Marvin Gaye','Sam Cooke','Otis Redding','James Brown','Mike Marshall','Kurt Cobain','Freddie Mercury','Chuck Berry','Muddy Waters','Miles Davis'}
BADTITLE=re.compile(r'across the universe|where\'?s? (is )?the love|say her name|hey, good lookin|words are your wheels|^sing$|team, ball|it takes two|everybody hurts|we are the world|bitch i.m from dade|stranded \(haiti|diamonds are invincible|santa claus is coming|nothing else matters|arturo sandoval$',re.I)
KEEP={frozenset(('Miley Cyrus','Elton John'))}
IDS={n['name']:n['id'] for n in NODES.values()}; NAME={n['id']:n['name'] for n in NODES.values()}
old=set()
for x in g['edges']+e['edges']: old.add(frozenset((NAME[x['from']],NAME[x['to']])))
def is_band(n): return n in R or IDS.get(n,'p-').startswith('b-')
def heads(n): return R[n][1] if n in R else LEADS.get(n,[])
MEM=collections.defaultdict(set)
for n,(m,l) in R.items():
    for p,_ in m: MEM[p].add(n)
for x in g['edges']+e['edges']:
    if x['type']=='member_of': MEM[NAME[x['from']]].add(NAME[x['to']])
OUT={}
def consider(k,b,force=False):
    a,c=tuple(k)
    if BADTITLE.search(b['title']): return
    if a in DEAD or c in DEAD: return
    if a in MEM.get(c,()) or c in MEM.get(a,()) or MEM.get(a,set())&MEM.get(c,set()): return
    A=heads(a) if is_band(a) else [a]; D=heads(c) if is_band(c) else [c]
    for x in A:
        for y in D:
            if x==y or MEM.get(x,set())&MEM.get(y,set()): continue
            f=frozenset((x,y))
            if f in old: continue
            v={'a':x,'b':y,'title':b['title'],'year':b['year'],'page':b['page'],'t':b['t'],'both':b['both'],'via':{p:q for p,q in((x,a),(y,c)) if p!=q}}
            if f not in OUT or (v['t'],len(v['via']))<(OUT[f]['t'],len(OUT[f]['via'])): OUT[f]=v
for k,b in BEST.items():
    if b['t']<=1 or (b['t']==2 and b['both']): consider(k,b)
if __name__=='__main__':
    deg=collections.Counter(p for f in OUT for p in f)
    print(len(OUT),'links',len({l for l in deg}),'people'); print(deg.most_common(25))
    print('LOW:')
    for n in SOLO:
        c=POOL.get(n,n)
        if deg[c]<3: print(' ',c,deg[c],[ (next(iter(f-{c})),v['title']) for f,v in OUT.items() if c in f], '| weaker:',[(next(iter(k-{c})),b['title'][:30],b['t'],b['credit'][:40]) for k,b in BEST.items() if c in k and (b['t']>2 or (b['t']==2 and not b['both']))][:7], '| old',sum(1 for f in old if c in f))
    for n,(m,l) in R.items():
        d=sum(deg[p] for p,_ in m)
        if d<3: print(' B',n,d,[(tuple(f),v['title']) for f,v in OUT.items() if any(p in f for p,_ in m)],'| weaker:',[(next(iter(k-{n})),b['title'][:30],b['t']) for k,b in BEST.items() if n in k and b['t']>1][:6])
