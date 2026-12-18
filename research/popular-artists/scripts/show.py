import re,sys,collections
from rosters import R
mem=collections.defaultdict(set)
for n,(m,l) in R.items():
    for p,_ in m: mem[p]|={n}|{x for x,_ in m}
    mem[n]|={x for x,_ in m}
start=sys.argv[2] if len(sys.argv)>2 else None; on=not start; me=set()
for l in open(sys.argv[1],encoding='utf-8'):
    if l.startswith('##'):
        if start and start in l: on=True
        me=mem.get(re.sub(r' \(.*','',l[3:].split(' -> ')[-1].strip()),set())
        if on: print(l.strip())
        continue
    n=re.match(r'\s+\* (.*?) \(\d+\): (.*)',l)
    if not on or not n or n.group(1) in me: continue
    s=n.group(2)
    if re.search(r'stage|featur|guest|duet|supergroup|collaborat|contribut|recorded|perform|sang|backing|joined|produced|co-wr',s,re.I) and not re.search(r'influence|inspired|cite|compar|favou?rite|nominat|chart|covers? of|covered|ranked|voted|million|Tonight Show',s,re.I):
        i=s.find(n.group(1)); a=max(0,i-110); print(' *',n.group(1),':',s[a:i+90])
