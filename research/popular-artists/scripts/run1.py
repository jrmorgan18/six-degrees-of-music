import json
from fetch import *
acts=json.load(open('acts.json',encoding='utf-8'))
fetch([d['page'] for d in acts.values()])
for k,d in acts.items():
    if not index.get(d['page']): print('NO PAGE',k,d['page'])
fetch([x for d in acts.values() if index.get(d['page']) for x in discogs(d['page'])])
n=0
for k,d in acts.items():
    ds=[x for x in discogs(d['page']) if index.get(x)] if index.get(d['page']) else []
    n+=bool(ds); 
    if not ds: print('no discography:',k,'->',index.get(d['page']) and index[d['page']]['title'])
print(n,'with discographies',sum(1 for v in index.values() if v),'pages')
