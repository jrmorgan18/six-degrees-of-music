import json
def dump(data):
    lines=['{']; keys=list(data)
    for i,key in enumerate(keys):
        value,comma=data[key],',' if i<len(keys)-1 else ''
        if isinstance(value,list) and value and isinstance(value[0],dict):
            lines.append(f'  "{key}": ['); lines+=[f'    {json.dumps(x,ensure_ascii=False)}'+(',' if j<len(value)-1 else '') for j,x in enumerate(value)]; lines.append(f'  ]{comma}')
        else: lines.append(f'  "{key}": {json.dumps(value,ensure_ascii=False)}{comma}')
    return '\n'.join(lines+['}'])+'\n'
