import json,collections
from parse import g,e
A=json.load(open('sales3.json',encoding='utf-8'))
N={n['id']:n for n in g['nodes']+e['nodes']}; deg=collections.Counter(); bl=collections.defaultdict(list)
for x in g['edges']+e['edges']:
    deg[x['from']]+=1; deg[x['to']]+=1
    for a,b in((x['from'],x['to']),(x['to'],x['from'])):
        if b.startswith('b-') and a.startswith('p-'): bl[b].append(N[a]['name']+('' if x['type']=='member_of' else '*'))
        if a.startswith('p-') and b.startswith('p-'): bl[a].append(N[b]['name'])
for k,d in A.items():
    if d['have']:
        h=d['have']; print(k,'->',N[h]['name'] if N[h]['name']!=k else '=',h[0],deg[h],'|',', '.join(bl[h])[:170])
gg=json.load(open('../../../genres.json',encoding='utf-8'))
for G in gg['genres']:
    if G['id'] in('pop','hip-hop','alternative','electronic','world','k-pop','soul','country'): print('##',G['id'],', '.join(N[i]['name'] for i in G['artists']))
