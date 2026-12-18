import sys,re,time
from fetch import call,fetch,index
from mention import mentions
from collabs import POOL,clean,unlink
from fetch import text
def search(q,n=25):
    d=call({'action':'query','list':'search','srsearch':q,'srlimit':n,'srprop':'','format':'json','formatversion':2}); return [x['title'] for x in d['query']['search']]
for who in sys.argv[1:]:
    ts=search(f'"{who}" (featuring OR duet OR "performed with" OR "on stage" OR guest)'); time.sleep(3); fetch(ts); print('##',who)
    for t in ts:
        s=text(t)
        if not s: continue
        s=re.sub(r"'{2,}|<[^>]+>",'',re.sub(r'\{\{[^{}]*\}\}','',unlink(clean(s))))
        for x in re.split(r'(?<=[.!?])\s+|\n',s):
            if who in x and len(x)<420:
                o=[c for a,c in POOL.items() if len(a)>4 and a in x and a!=who and c not in who]
                if o: print('  -',index[t]['title'],'|',x.strip()[:300],'|',list(dict.fromkeys(o))[:5])
