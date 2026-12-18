# Lists freely licensed lead images for artists without a photo. Reads only names, sizes and licenses; downloads no pictures.
import json,sys,re,urllib.parse
from fetch import call
from collabs import acts
root=sys.argv[1]; load=lambda p: json.load(open(p,encoding='utf-8'))
G,E,P=load(f'{root}/graph.json'),load(f'{root}/encores.json'),load(f'{root}/images.json')['photos']
RO=load(f'{root}/research/popular-artists/rosters.json'); ids={n['name']:n['id'] for n in G['nodes']+E['nodes']}; new={n for n,_ in load('new.json')}
from rosters import BAND_PAGE_EXTRA
low={k.lower():k for k in acts}
want={}
for k,v in acts.items():
    n='Mustard' if k=='DJ Mustard' else k
    if ids.get(n) and ids[n] not in P: want[ids[n]]=v['page']
for b,r in RO.items():
    n={'Fun':'Fun.'}.get(b,b)
    if ids.get(n) and ids[n] not in P: want[ids[n]]=acts[low[b.lower()]]['page'] if b.lower() in low else BAND_PAGE_EXTRA.get(b,b)
json.dump(want,open('photo-pages.json','w',encoding='utf-8'),indent=1)
print(len(want),sum(i[0]=='p' for i in want))
