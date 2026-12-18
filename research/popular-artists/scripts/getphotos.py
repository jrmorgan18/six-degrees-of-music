# Downloads each candidate at 500 pixels wide from Wikimedia Commons, one at a time with pauses. Usage: getphotos.py <out dir> <candidates.json>...
import json,sys,os,re,time,html,urllib.request,urllib.error
from commons import api,UA
out=sys.argv[1]; C={}
for f in sys.argv[2:]: C.update(json.load(open(f,encoding='utf-8')))
extra={'b-pink-floyd':'Pink Floyd at Live 8, London.jpg','x-pink-floyd-1989':'Pink Floyd (1989).jpg'}
files={i:x['file'].replace('_',' ') for i,x in C.items()}|extra
def retry(f):
    for k in range(8):
        try: return f()
        except urllib.error.HTTPError as e:
            if e.code not in(429,503): raise
            w=int(e.headers.get('Retry-After') or 0) or 15*(k+1); print('wait',w,flush=True); time.sleep(min(w,120))
    raise SystemExit('gave up')
if os.path.exists('photo-final.json'): todo=json.load(open('photo-final.json',encoding='utf-8'))
else:
    meta={}; names=sorted(set(files.values()))
    for k in range(0,len(names),25):
        d=retry(lambda: api(prop='imageinfo',iiprop='url|size|mime|extmetadata',iiurlwidth=500,iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl',titles='|'.join('File:'+n for n in names[k:k+25])))['query']
        back={r['to']:r['from'] for r in d.get('normalized',[])}
        for p in d['pages']:
            if 'imageinfo' in p: meta[back.get(p['title'],p['title'])[5:]]=p['imageinfo'][0]
        time.sleep(3)
    todo={}
    for i,f in files.items():
        m=meta.get(f)
        if not m: print('no file',i,f); continue
        x={a:html.unescape(re.sub(r'<[^>]+>','',str(b['value']))).strip() for a,b in m['extmetadata'].items()}
        lic=x.get('LicenseShortName','')
        if not re.match(r'(Public domain|CC0|CC BY(-SA)? \d)',lic): print('not free',i,lic); continue
        todo[i]={'file':f,'author':' '.join(x.get('Artist','').split())[:120],'license':lic,'license_url':x.get('LicenseUrl','').replace('http:','https:'),'source':m['descriptionurl'],'thumb':m['thumburl'],'mime':m['mime']}
    json.dump(todo,open('photo-final.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(len(todo),'to get',flush=True); n=0; total=0
for i,x in todo.items():
    u=x['thumb']; assert u.startswith(('https://upload.wikimedia.org/','https://thumb.wikimedia.org/')),u
    ext='.png' if u.split('?')[0].lower().endswith('.png') else '.jpg'; dst=os.path.join(out,i+ext)
    if os.path.exists(dst): continue
    def get():
        with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=60) as r: return r.headers.get('Content-Type',''),r.read(6_000_000)
    t,b=retry(get)
    if not t.startswith('image/'): print('not an image',i,t); continue
    open(dst,'wb').write(b); n+=1; total+=len(b); time.sleep(1.2)
    if n%50==0: print(n,round(total/1e6,1),'MB',flush=True)
print('done',n,round(total/1e6,1),'MB')
