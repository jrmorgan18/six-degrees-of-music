# Decides which acts qualify. Era: a Diamond album or song first released in 1986 or later, or a breakthrough in 1980 or later.
import json,re
A=json.load(open('sales3.json',encoding='utf-8'))
COMPILATION={'Greatest Hits','Legend','Eagles Greatest Hits, Vol. 2','Chronicle, Vol. 1'}
# US top-100 albums list and 75M list: acts that broke through in 1980 or later (first chart year from the list, or checked by hand where the list has none)
HAND={'Alabama','Alan Jackson','Reba McEntire','Kenny Chesney','The Chicks','Michael Bolton','NSYNC','Brooks & Dunn','Boyz II Men','Luther Vandross','Outkast','Faith Hill','Creed','Toby Keith','Nickelback','Mannheim Steamroller','Bryan Adams'}
SAME={'Dixie Chicks':'The Chicks','Ty Dolla $ign':'Ty Dolla Sign','Lady Antebellum':'Lady A','Fun':'Fun','fun.':'Fun','Macklemore & Ryan Lewis':'Macklemore & Ryan Lewis'}
out={}; left=[]
for k,d in A.items():
    dia=[w for w in d['why'] if w[1]>=1986 and w[2] not in COMPILATION]
    late=(d.get('first') or 0)>=1980 or k in HAND or (d.get('us_singles') and not d.get('first'))
    big=d.get('world') or d.get('us_albums') or d.get('us_singles')
    if dia or (big and late):
        n=SAME.get(k,k); o=out.setdefault(n,{'page':d['page'],'have':d['have'],'why':[],'world':None,'us_albums':None,'us_singles':None})
        o['why']+=dia
        for f in('world','us_albums','us_singles'): o[f]=o[f] or d.get(f)
    elif not d['have']: left.append((k,d.get('world'),d.get('us_albums'),d.get('first')))
json.dump(out,open('acts.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
if __name__=='__main__':
    print(len(out),'qualify;',sum(not d['have'] for d in out.values()),'missing'); print('LEFT OUT',left)
    print('MISSING:',', '.join(k for k,d in out.items() if not d['have']))
    from parse import g,e
    print('BANDS:',', '.join(sorted(n['name'] for n in g['nodes']+e['nodes'] if n['kind']=='band')))
