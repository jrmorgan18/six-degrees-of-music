# Finds each member's years on the band's page.
import re,json
from fetch import text,index
from rosters import R,BAND_PAGE_EXTRA
from collabs import acts
low={k.lower():k for k in acts}
def plain(s):
    s=re.sub(r'<!--.*?-->','',s,flags=re.S); s=re.sub(r'<ref[^>]*/>|<ref.*?</ref>','',s,flags=re.S)
    s=re.sub(r'\{\{(?:circa|c\.)\|?(\d{4})?[^}]*\}\}',r'\1',s)
    s=re.sub(r'\{\{(?:nowrap|small|nobr)\|(.*?)\}\}',r'\1',s)
    return re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]",r'\1',s).replace("'''",'').replace('&ndash;','–').replace('&nbsp;',' ').replace('{{ndash}}','–').replace('{{En dash}}','–')
Y=r'(?:19|20)\d\d'
def find(band,member):
    page=acts[low[band.lower()]]['page'] if band.lower() in low else BAND_PAGE_EXTRA.get(band,band)
    t=plain(text(page)); 
    ya=re.search(r'years_active\s*=\s*(.*?)\n\s*\|',t,re.S); active=re.findall(Y+r'|present',ya.group(1)) if ya else []
    nm=member.replace('“','"').replace('”','"')
    for l in t.split('\n'):
        if l.lstrip().startswith('*') and nm in l[:len(nm)+40]:
            m=re.search(r'\(([^()]*'+Y+r'[^()]*)\)',l) or re.search(r'[–—-]\s*('+Y+r'.*)$',l)
            if m: return re.sub(r'\s*[-—]\s*','–',re.split(r'[;:]',m.group(1))[0].strip()),'own',page
    return (f'{active[0]}–{active[-1]}' if len(active)>1 else (active[0] if active else '')),'band',page
if __name__=='__main__':
    for b,(m,l) in R.items(): print(b,'|',[(p,)+find(b,p)[:2] for p,_ in m])
