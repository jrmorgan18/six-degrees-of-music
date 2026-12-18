import json,urllib.request,urllib.parse,os,time,re,sys
UA={'User-Agent':'wiki-lookup/1.0 (python-urllib)'}
IDX='pages/index.json'
index=json.load(open(IDX,encoding='utf-8')) if os.path.exists(IDX) else {}
def call(p):
    url='https://en.wikipedia.org/w/api.php?'+urllib.parse.urlencode(p)
    for n in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=90) as r: return json.load(r)
        except Exception as x:
            print('retry',x); time.sleep(15*(n+1))
    raise SystemExit('failed')
def fetch(titles,quiet=True):
    todo=[t for t in dict.fromkeys(titles) if t not in index]
    for i in range(0,len(todo),20):
        b=todo[i:i+20]; base={'action':'query','prop':'revisions','rvprop':'content','rvslots':'main','titles':'|'.join(b),'redirects':1,'format':'json','formatversion':2,'maxlag':5}
        red={};norm={};pages={};cont={}
        while True:
            d=call({**base,**cont})
            if 'query' not in d: print(d.get('error')); time.sleep(6); continue
            q=d['query']; red.update({r['from']:r['to'] for r in q.get('redirects',[])}); norm.update({r['from']:r['to'] for r in q.get('normalized',[])})
            for p in q['pages']:
                if p.get('missing') or 'revisions' in p: pages[p['title']]=p
            if 'continue' in d: cont=d['continue']
            else: break
        for t in b:
            f=norm.get(t,t); f=red.get(f,f); f=red.get(f,f); p=pages.get(f)
            if not p or p.get('missing'): index[t]=None; continue
            fn=re.sub(r'[^\w\-]+','_',f)+'.wiki'
            open('pages/'+fn,'w',encoding='utf-8').write(p['revisions'][0]['slots']['main']['content']); index[t]={'title':f,'file':fn}
        json.dump(index,open(IDX,'w',encoding='utf-8'),ensure_ascii=False,indent=0); time.sleep(3)
def text(t):
    i=index.get(t); return open('pages/'+i['file'],encoding='utf-8').read() if i else None
def discogs(t):
    s=text(t) or ''; base=re.sub(r' \(.*\)','',index[t]['title']) if index.get(t) else t
    found=[base+' discography',base+' singles discography',base+' albums discography']
    found+=[x.split('#')[0].strip() for x in re.findall(r'(?:\[\[|\||\{\{[Mm]ain\|)\s*([^\[\]|{}\n]*[Dd]iscography[^\[\]|{}\n]*)',s) if x.lower().startswith(base.lower()[:5])]
    return list(dict.fromkeys(found))
