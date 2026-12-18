import sys,re
from fetch import *
from collabs import clean,unlink
def ev(page,*words,n=2,w=330):
    if page not in index: fetch([page])
    s=text(page)
    if not s: print('!! no page',page); return
    s=re.sub(r"'{2,}|<[^>]+>",'',re.sub(r'\{\{(?:cite|Cite)[^{}]*\}\}','',unlink(clean(s))))
    hit=[x.strip() for x in re.split(r'(?<=[.!?])\s+(?=[A-Z])|\n',s) if all(re.search(z,x) for z in words)]
    print(f'[{page}] {words}:',' || '.join(x[:w] for x in hit[:n]) or '!! NOTHING')
if __name__=='__main__':
    for l in sys.stdin:
        l=l.strip()
        if l: p,*ws=[x.strip() for x in l.split('|')]; ev(p,*ws)
