import re,sys
from fetch import *
from collabs import POOL,clean,unlink,R
VERB=re.compile(r'\b(with|featur|duet|joined|guest|perform|record|produc|collaborat|alongside|played|toured|backing|appear|member|supergroup|band)\w*',re.I)
def mentions(page,skip=()):
    t=unlink(clean(text(page) or '')); t=re.sub(r'\{\{[^{}]*\}\}','',t); t=re.sub(r"'{2,}|<[^>]+>",'',t); out={}
    for s in re.split(r'(?<=[.!?])\s+|\n',t):
        if not VERB.search(s) or len(s)<25: continue
        for a,c in POOL.items():
            if len(a)<4 or c in skip or a in('Train','Future','Queen','Prince','Pink','Creed','Alabama','Fun','Switch','Taboo','Sting','Cher','Lisa','Offset','Wale','Kyle','Usher','Daya','Cream','Mountain','Faces','Wings','Haim','Goose','Galactic','Lettuce','Ween','The Band','The Dead','The Edge','Bono','Flea','Slash','Tems','Nico','V') and not re.search(r'\b'+re.escape(a)+r'\b',s): continue
            if re.search(r'(?<![\w])'+re.escape(a)+r'(?![\w])',s): out.setdefault(c,[]).append(s.strip())
    return out
if __name__=='__main__':
    ps=[x for x in sys.argv[2:]]; fetch(ps); n=int(sys.argv[1])
    for p in ps:
        if not index.get(p): print('##',p,'MISSING'); continue
        me={index[p]['title'],re.sub(r' \(.*\)','',p)}; b=next((k for k in R if k in me),None); me|={x for x,_ in R[b][0]} if b else set()
        print('##',p,'->',index[p]['title'])
        for c,s in mentions(p,me).items(): print('  *',c,f'({len(s)}):',' || '.join(x[:210] for x in s[:n]))
