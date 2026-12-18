# Finds the free lead image, author and license for each page. Text only: no pictures are downloaded.
import json,re,sys,time,urllib.parse,html,collections
from fetch import call
want=json.load(open('photo-pages.json')); inv=collections.defaultdict(list)
for i,p in want.items(): inv[p].append(i)
titles=list(inv); file={}
for k in range(0,len(titles),50):
    d=call({'action':'query','prop':'pageimages','piprop':'name','pilicense':'free','pilimit':50,'titles':'|'.join(titles[k:k+50]),'redirects':1,'format':'json','formatversion':2})['query']
    back={}
    for r in d.get('normalized',[])+d.get('redirects',[]): back.setdefault(r['to'],[]).append(r['from'])
    def up(t): return [t]+[y for x in back.get(t,[]) for y in up(x)]
    for p in d['pages']:
        if p.get('pageimage'):
            for t in up(p['title']):
                for i in inv.get(t,[]): file[i]=p['pageimage']
    time.sleep(2)
meta={}; names=sorted(set(file.values()))
for k in range(0,len(names),25):
    d=call({'action':'query','prop':'imageinfo','iiprop':'url|size|extmetadata|mime','iiurlwidth':330,'iiextmetadatafilter':'Artist|LicenseShortName|LicenseUrl','titles':'|'.join('File:'+n for n in names[k:k+25]),'format':'json','formatversion':2})['query']
    nm={r['to']:r['from'] for r in d.get('normalized',[])}
    for p in d['pages']:
        if 'imageinfo' in p: meta[nm.get(p['title'],p['title'])[5:]]=p['imageinfo'][0]
    time.sleep(2)
out={}
for i,f in file.items():
    m=meta.get(f)
    if not m or 'commons.wikimedia.org' not in m['descriptionurl']: continue
    x={a:html.unescape(re.sub(r'<[^>]+>','',b['value'])).strip() for a,b in m['extmetadata'].items()}
    if not re.match(r'(Public domain|CC0|CC BY(-SA)? \d)',x.get('LicenseShortName','')): continue
    out[i]={'file':f,'author':' '.join(x.get('Artist','').split())[:120],'license':x['LicenseShortName'],'license_url':x.get('LicenseUrl','').replace('http:','https:'),'source':m['descriptionurl'],'thumb':m['thumburl'],'size':[m['thumbwidth'],m['thumbheight']]}
json.dump(out,open(sys.argv[1]+'/research/popular-artists/photo-candidates.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(len(want),'wanted',len(out),'free;','people',sum(i[0]=='p' for i in out),'| none:',[i for i in want if i not in out]); print(collections.Counter(x['license'] for x in out.values())); print([i for i,x in out.items() if not x['author']])
