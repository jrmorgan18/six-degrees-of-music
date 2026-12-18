import json
from pairs import BEST,C
have={k for k,v in C.items() if v}
sus=[];oth=[]
for k,b in BEST.items():
    if b['t']<=1 and not b['both'] and b['by']!='diamond':
        a=b['by'];o=next(iter(k-{a}))
        (sus if o in have else oth).append((a,o,b['title'],b['year'],b['credit'][:80],b['sec'][:18]))
print('## partner has no fetched list',len(oth))
for x in sorted(oth,key=lambda x:x[1]): print(*x,sep=' | ')
json.dump(sus,open('sus.json','w',encoding='utf-8'),ensure_ascii=False)
print('## suspicious',len(sus))
