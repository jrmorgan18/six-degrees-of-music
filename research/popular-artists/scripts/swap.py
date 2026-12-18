# Replaces lead images that aren't usable photos, and tidies credits. Usage: swap.py <photo dir> [id=File name ...]
import json,sys,os,re,html,time,urllib.request
from commons import api,UA
out=sys.argv[1]; d=json.load(open('photo-final.json',encoding='utf-8'))
for a in sys.argv[2:]:
    i,f=a.split('=',1)
    m=api(prop='imageinfo',iiprop='url|extmetadata|mime',iiurlwidth=500,iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl',titles='File:'+f)['query']['pages'][0]['imageinfo'][0]
    x={k:html.unescape(re.sub(r'<[^>]+>','',str(v['value']))).strip() for k,v in m['extmetadata'].items()}
    assert re.match(r'(Public domain|CC0|CC BY(-SA)? \d)',x['LicenseShortName']),x
    u=m['thumburl']; assert u.startswith(('https://upload.wikimedia.org/','https://thumb.wikimedia.org/')),u
    with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=60) as r:
        assert r.headers['Content-Type'].startswith('image/'); b=r.read(6_000_000)
    for e in('.jpg','.png'):
        if os.path.exists(os.path.join(out,i+e)): os.remove(os.path.join(out,i+e))
    open(os.path.join(out,i+('.png' if u.split('?')[0].lower().endswith('.png') else '.jpg')),'wb').write(b)
    d[i]={'file':f,'author':' '.join(x.get('Artist','').split())[:120],'license':x['LicenseShortName'],'license_url':x.get('LicenseUrl','').replace('http:','https:'),'source':m['descriptionurl'],'thumb':u,'mime':m['mime']}
    print(i,d[i]['author'],d[i]['license'],len(b)); time.sleep(4)
fix={'b-maroon-5':'Justin Higuchi, Lunchbox LP, Eva Rinaldi, and amanda_munoz','b-r-e-m':'CityFeedback, from several photos','b-aerosmith':'daigooliva, c32, edvill, and others on Flickr','p-syd-barrett':'Hit Parader magazine','p-sammy-hagar':'Matt Becker, melodicrockconcerts.com','p-cindy-birdsong':'General Artists Corporation'}
for i,a in fix.items(): d[i]['author']=a
d.pop('x-pink-floyd-1989',None)
json.dump(d,open('photo-final.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
