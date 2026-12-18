import json,re,html,sys
from urllib.parse import urlencode
import urllib.request
UA='wiki-lookup/1.0 (python-urllib)'
def api(**q):
    q|={'format':'json','formatversion':2,'action':'query'}
    r=urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urlencode(q),headers={'User-Agent':UA})
    return json.load(urllib.request.urlopen(r,timeout=60))
if __name__=='__main__':
    for s in sys.argv[1:]:
        print('##',s)
        d=api(generator='search',gsrsearch=s+' filetype:bitmap',gsrnamespace=6,gsrlimit=15,prop='imageinfo',iiprop='size|extmetadata',iiextmetadatafilter='Artist|LicenseShortName|ImageDescription|DateTimeOriginal')
        for p in sorted(d.get('query',{}).get('pages',[]),key=lambda p:p['index']):
            i=p['imageinfo'][0]; x={k:re.sub(r'<[^>]+>','',html.unescape(str(v['value']))).strip().replace('\n',' ') for k,v in i['extmetadata'].items()}
            print(p['title'],i['width'],i['height'],'|',x.get('LicenseShortName'),'|',x.get('DateTimeOriginal','')[:12],'|',x.get('Artist','')[:40],'|',x.get('ImageDescription','')[:130])
