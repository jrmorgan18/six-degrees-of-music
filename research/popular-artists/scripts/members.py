import json,re,sys
from fetch import *
def clean(s):
    s=re.sub(r'<!--.*?-->','',s,flags=re.S); s=re.sub(r'<ref[^>]*/>','',s); s=re.sub(r'<ref[^>]*>.*?</ref>','',s,flags=re.S)
    s=re.sub(r'\{\{nowrap\|([^}]*)\}\}',r'\1',s); s=re.sub(r'\[\[([^|\]]*\|)?([^\]]*)\]\]',r'\2',s)
    s=re.sub(r'\{\{(?:hlist|flatlist|plainlist|plain list|flat list|ubl|unbulleted list)\s*\|?','',s,flags=re.I); s=re.sub(r'<br\s*/?>','\n',s); return re.sub(r"'{2,}",'',s)
def info(t):
    s=text(t); r={}
    for f in('current_members','members','past_members','former_members','spinoffs','spinoff_of'):
        m=re.search(r'\|\s*'+f+r'\s*=(.*?)(?=\n\s*\|\s*\w+\s*=|\n\}\})',s,re.S)
        if m:
            v=[x.strip(' *|{}\n') for x in re.split(r'[\n|]',clean(m.group(1)))]; v=[x for x in v if x and x not in('class=nowrap',)]
            if v: r[f]=v
    return r
if __name__=='__main__':
    acts=json.load(open('acts.json',encoding='utf-8'))
    for k,d in acts.items():
        if not index.get(d['page']): continue
        i=info(d['page'])
        if i.get('current_members') or i.get('past_members') or i.get('members'):
            print(('* ' if d['have'] else '')+k,'||',' / '.join(f"{a[:4]}: {', '.join(v)}" for a,v in i.items())[:600])
