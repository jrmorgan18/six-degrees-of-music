# Merges the popular artists into encores.json. Usage: python merge.py <game root>
import json,re,sys,unicodedata,collections
from urllib.parse import quote
from years import find
root=sys.argv[1]; D=f'{root}/research/popular-artists/'
load=lambda p: json.load(open(p,encoding='utf-8'))
A,RO,L=load(D+'acts.json'),load(D+'rosters.json'),load(D+'links.json')
DROP={'Ayumi Hamasaki','Mannheim Steamroller','Foster The People','DJ Mustard'}
RENAME={'Fun':'Fun.'}
SOLO_EXTRA=['Mustard']
def words(s): return [x.strip() for x in s.split(';') if x.strip()]
RAP=words("Lil Wayne; Flo Rida; Future; YoungBoy Never Broke Again; Rod Wave; J. Cole; Lil Baby; Lil Uzi Vert; Juice Wrld; MC Hammer; Nelly; T.I.; Juicy J; Wanz; Wiz Khalifa; Cardi B; Pitbull; Ludacris; Kid Cudi; French Montana; The Kid Laroi; XXXTentacion; Trippie Redd; 50 Cent; A Boogie wit da Hoodie; Kodak Black; A$AP Rocky; 2 Chainz; Big Sean; E-40; Megan Thee Stallion; Busta Rhymes; Chance the Rapper; DRAM; Lil Yachty; Fetty Wap; Jack Harlow; Kyle; Gunna; Meek Mill; 21 Savage; Gucci Mane; Roddy Ricch; Tyga; Waka Flocka Flame; Roscoe Dash; Wale")
RAPSING=words("T-Pain; Ty Dolla Sign")
PRODUCER={'DJ Khaled':['producer'],'Mustard':['producer'],'Lil Jon':['rap','producer'],'Afrojack':['producer'],'Avicii':['producer'],'DJ Snake':['producer'],'Marshmello':['producer'],'Kenny G':['saxophone']}
INST={'Norah Jones':['vocals','piano'],'Alan Jackson':['vocals','guitar'],'Bryan Adams':['vocals','guitar'],'Kid Rock':['vocals','rap'],'John Legend':['vocals','piano'],'Zach Bryan':['vocals','guitar'],'Jewel':['vocals','guitar'],'Jason Mraz':['vocals','guitar'],'Phoebe Bridgers':['vocals','guitar'],'Gotye':['vocals','drums'],'Owl City':['vocals','keyboards'],'Vance Joy':['vocals','guitar'],'Enya':['vocals','keyboards']}
ALIAS={'Pink':['P!nk','Alecia Moore'],'A$AP Rocky':['ASAP Rocky'],'Kesha':['Ke$ha'],'2 Chainz':['Tity Boi'],'YoungBoy Never Broke Again':['NBA YoungBoy'],'Mustard':['DJ Mustard'],'50 Cent':['Curtis Jackson','Fifty Cent'],'MC Hammer':['Hammer'],'Owl City':['Adam Young'],'Left Eye':['Lisa Lopes'],'MCA':['Adam Yauch'],'Ad-Rock':['Adam Horovitz'],'Mike D':['Michael Diamond'],'Sia':['Sia Furler'],'DRAM':['Shelley FKA DRAM'],'Gloria Estefan':['Miami Sound Machine'],'Florence Welch':['Florence and the Machine'],'Hayley Williams':['Paramore'],'Nasri':['Nasri Atweh'],'Ludacris':['Chris Bridges'],'Kyle':['SuperDuperKyle'],'T.I.':['Clifford Harris'],'Ty Dolla Sign':['Ty Dolla $ign'],'Will.i.am':['William Adams'],'Fergie':['Stacy Ferguson'],'André 3000':['André Benjamin'],'Phoebe Bridgers':['Boygenius'],'Marshmello':['Chris Comstock'],'Avicii':['Tim Bergling'],'Busta Rhymes':['Trevor Smith'],'T-Boz':['Tionne Watkins'],'Chilli':['Rozonda Thomas'],'Pitbull':['Armando Pérez'],'Macklemore':['Ben Haggerty'],'Emily Strayer':['Dixie Chicks'],'Natalie Maines':['Dixie Chicks'],'Martie Maguire':['Dixie Chicks'],'Hillary Scott':['Lady Antebellum'],'Charles Kelley':['Lady Antebellum'],'Dave Haywood':['Lady Antebellum']}
YEARS={('AC/DC','Malcolm Young'):'1973–2014',('AC/DC','Bon Scott'):'1974–1980',('Red Hot Chili Peppers','Hillel Slovak'):'1982–1988',('Red Hot Chili Peppers','Dave Navarro'):'1993–1998',('Red Hot Chili Peppers','Josh Klinghoffer'):'2009–2019',('Red Hot Chili Peppers','Jack Irons'):'1982–1988',("Guns N' Roses",'Izzy Stradlin'):'1985–1991',("Guns N' Roses",'Steven Adler'):'1985–1990',("Guns N' Roses",'Matt Sorum'):'1990–1997',('Santana','Gregg Rolie'):'1966–1971',('Santana','Michael Shrieve'):'1969–1974',('Santana','Neal Schon'):'1971–1972',('Santana','Michael Carabello'):'1969–1971',('Santana','Cindy Blackman Santana'):'2015–present',('Def Leppard','Steve Clark'):'1978–1991',('Oasis','Alan White'):'1995–2004',('Foster the People','Cubbie Fink'):'2009–2015',('Bastille','Kyle Simmons'):'2010–present',('Matchbox Twenty','Paul Doucette'):'1995–2004, 2007–present',('The Fray','Joe King'):'2002–present',('Panic! at the Disco','Spencer Smith'):'2004–2015',('Genesis','Peter Gabriel'):'1967–1975',('Genesis','Steve Hackett'):'1971–1977',('Migos','Quavo'):'2008–2023',('Migos','Offset'):'2008–2023',('Migos','Takeoff'):'2008–2022',('Red Hot Chili Peppers','Anthony Kiedis'):'1982–present'}
for n in RO['The Killers']['members']: YEARS['The Killers',n[0]]='2002–present' if n[0] in('Mark Stoermer','Ronnie Vannucci Jr.') else '2001–present'
for n in RO['R.E.M.']['members']: YEARS['R.E.M.',n[0]]='1980–1997' if n[0]=='Bill Berry' else '1980–2011'
# Other people's groups are groups; the rest are bands.
GROUPS={'The Black Eyed Peas','Backstreet Boys','NSYNC','Boyz II Men','TLC','Migos','Fugees','One Direction','Beastie Boys','Lady A','The Chicks','Public Enemy','The Isley Brothers','Haim'}
DUOS={"B'z",'Brooks & Dunn','Outkast','LMFAO','Florida Georgia Line','Macklemore & Ryan Lewis','The Chainsmokers','A Great Big World','Dan + Shay','Majid Jordan','Rae Sremmurd','Daft Punk','Eurythmics','Twenty One Pilots'}
sort_of=lambda b:'group' if b in GROUPS else 'duo' if b in DUOS else 'band'
EXTRA='''
Darius Rucker|Mike Mills|P|2025|Howl Owl Howl|Both play in the band Howl Owl Howl.
Eddie Vedder|Neil Young|R|1995|Mirror Ball (Neil Young album)|Vedder’s band Pearl Jam plays on Young’s album Mirror Ball.
Koshi Inaba|Slash|R|2009|Slash (album)|Inaba sings on Slash’s single “Sahara.”
Tak Matsumoto|Matt Sorum|P|2024|Tak Matsumoto Group|Sorum drums for the Tak Matsumoto Group.
Flea|Alanis Morissette|R|1995|You Oughta Know|Flea plays bass on Morissette’s “You Oughta Know.”
Anthony Kiedis|George Clinton|R|1985|Freaky Styley|Clinton produced Freaky Styley by the Red Hot Chili Peppers, Kiedis’s band.
Anthony Kiedis|Bruno Mars|P|2014|Super Bowl XLVIII halftime show|The Red Hot Chili Peppers, Kiedis’s band, joined Mars in the Super Bowl halftime show.
Chad Smith|Ozzy Osbourne|R|2020|Ordinary Man (Ozzy Osbourne album)|Smith plays drums on Osbourne’s album Ordinary Man.
Duff McKagan|Ozzy Osbourne|R|2020|Ordinary Man (Ozzy Osbourne album)|McKagan plays bass on Osbourne’s album Ordinary Man.
Tom Morello|Ozzy Osbourne|R|2020|Ordinary Man (Ozzy Osbourne album)|Morello plays guitar on two songs on Osbourne’s album Ordinary Man.
Chad Smith|Iggy Pop|R|2023|Chad Smith|Smith plays on seven songs on Pop’s album Every Loser.
Chad Smith|Eddie Vedder|P|2022|Eddie Vedder|Smith drums in Vedder’s band the Earthlings.
Robert Trujillo|Ozzy Osbourne|P|1990s–2000s|Robert Trujillo|Trujillo played bass in Osbourne’s band.
Miley Cyrus|Yo-Yo Ma|R|2021|Nothing Else Matters|Both are credited on Cyrus’s version of “Nothing Else Matters.”
Miley Cyrus|Robert Trujillo|R|2021|Nothing Else Matters|Both are credited on Cyrus’s version of “Nothing Else Matters.”
Miley Cyrus|Chad Smith|R|2021|Nothing Else Matters|Both are credited on Cyrus’s version of “Nothing Else Matters.”
Slash|Iggy Pop|R|1990|Duff McKagan|Slash plays on Pop’s album Brick by Brick.
Duff McKagan|Iggy Pop|R|1990|Duff McKagan|McKagan plays on Pop’s album Brick by Brick.
Duff McKagan|Dave Grohl|R|2010|Duff McKagan|Both play on “Watch This” from Slash’s solo album.
Axl Rose|Angus Young|P|2016|AC/DC|Rose sang with AC/DC, Young’s band, on tour in 2016.
Axl Rose|Cliff Williams|P|2016|AC/DC|Rose sang with AC/DC, Williams’s band, on tour in 2016.
Brian Johnson|Lars Ulrich|P|2022|Brian Johnson|They played two AC/DC songs at the Taylor Hawkins tribute concert.
Brian Johnson|Dave Grohl|P|2022|Brian Johnson|Johnson sang with Foo Fighters, Grohl’s band, at the Taylor Hawkins tribute concert.
Joe Elliott|Taylor Swift|P|2008|Def Leppard|Def Leppard, Elliott’s band, and Swift played CMT Crossroads together.
Nikki Sixx|Dolly Parton|R|2023|Nikki Sixx|Sixx plays bass on Parton’s “Bygones.”
Tommy Lee|Billy Corgan|R|2014|Monuments to an Elegy|Lee plays drums on Monuments to an Elegy by the Smashing Pumpkins, Corgan’s band.
Billy Corgan|David Bowie|P|1997|Billy Corgan|They sang “All the Young Dudes” at Bowie’s 50th birthday concert.
Tommy Lee|Snoop Dogg|R|1999|Methods of Mayhem|Snoop Dogg appears on the first album by Methods of Mayhem, Lee’s band.
Tommy Lee|Kid Rock|R|1999|Methods of Mayhem|Kid Rock appears on the first album by Methods of Mayhem, Lee’s band.
Tommy Lee|George Clinton|R|1999|Methods of Mayhem|Clinton appears on the first album by Methods of Mayhem, Lee’s band.
Billie Joe Armstrong|Norah Jones|R|2013|Foreverly|They recorded the album Foreverly together.
Liam Gallagher|Dave Grohl|R|2022|Everything's Electric|Grohl co-wrote Gallagher’s “Everything’s Electric.”
PSY|MC Hammer|P|2012|MC Hammer|They performed together at the American Music Awards.
MC Hammer|Tupac Shakur|R|1990s|MC Hammer|They recorded “Too Late Playa” together.
Matt Walst|Chad Kroeger|R|2010|Porn Star Dancing|Kroeger is featured on “Porn Star Dancing” by My Darkest Days, Walst’s first band.
Darius Rucker|Charles Kelley|R|2013|Wagon Wheel (song)|Lady A, Kelley’s group, sings on Rucker’s “Wagon Wheel.”
Darius Rucker|Hillary Scott|R|2013|Wagon Wheel (song)|Lady A, Scott’s group, sings on Rucker’s “Wagon Wheel.”
Darius Rucker|David Crosby|R|1994|Hold My Hand (Hootie & the Blowfish song)|Crosby sings on “Hold My Hand” by Hootie & the Blowfish, Rucker’s band.
Carrie Underwood|Sam Hunt|R|2015|Heartbeat (Carrie Underwood song)|Hunt sings on Underwood’s “Heartbeat.”
Adele|Ryan Tedder|R|2011|Rumour Has It (Adele song)|Tedder co-wrote and produced Adele’s “Rumour Has It.”
Adele|Mark Ronson|R|2008|Cold Shoulder (Adele song)|Ronson produced Adele’s “Cold Shoulder.”
Enya|Sinéad O'Connor|R|1987|The Lion and the Cobra|Enya speaks in Irish on O’Connor’s “Never Get Old.”
Sinéad O'Connor|The Edge|R|1986|Sinéad O'Connor|They wrote “Heroine” together, and O’Connor sings it.
John Rzeznik|Avril Lavigne|P|2004|Avril Lavigne|They sang “Iris” together at Fashion Rocks.
George Strait|Alan Jackson|R|2000|Murder on Music Row|They recorded “Murder on Music Row” as a duet.
Christina Perri|David Hodges|R|2011|A Thousand Years (Christina Perri song)|Hodges co-wrote and produced Perri’s “A Thousand Years.”
James Hetfield|Lady Gaga|P|2017|Moth into Flame|Metallica, Hetfield’s band, and Gaga played “Moth into Flame” at the Grammys.
Chris Martin|Bruno Mars|P|2016|Super Bowl 50 halftime show|Mars joined Coldplay, Martin’s band, in the Super Bowl halftime show.
Chris Martin|Beyoncé|P|2016|Super Bowl 50 halftime show|Beyoncé joined Coldplay, Martin’s band, in the Super Bowl halftime show.
Steven Tyler|Britney Spears|P|2001|Super Bowl XXXV halftime show|They sang “Walk This Way” in the Super Bowl halftime show.
Steven Tyler|Justin Timberlake|P|2001|Super Bowl XXXV halftime show|They sang “Walk This Way” in the Super Bowl halftime show.
Tyler Joseph|Shania Twain|R|2023|Tyler Joseph|Joseph features on Twain’s “The Hardest Stone.”
Nicholas Petricca|Taylor Swift|P|2015|Walk the Moon|Walk the Moon, Petricca’s band, played “Shut Up and Dance” with Swift on her 1989 tour.
Tyson Ritter|Patrick Stump|P|2005|The All-American Rejects|Their bands played “Good Times Roll” together on MTV.
Dan Smith|Pink|P|2019|Dan Smith (singer)|They sang “Just Give Me a Reason” together at the Brit Awards.
Benson Boone|Brian May|P|2025|Benson Boone|May played with Boone on stage.
Brett Young|Ronnie Dunn|R|2019|Reboot (Brooks & Dunn album)|Young features on Reboot by Brooks & Dunn, Dunn’s duo.
Brett Young|Kix Brooks|R|2019|Reboot (Brooks & Dunn album)|Young features on Reboot by Brooks & Dunn, Brooks’s duo.
Lewis Capaldi|Niall Horan|P|2022|Niall Horan|Capaldi joined Horan in the TV special The Road to Mullingar.
Michael Bolton|Plácido Domingo|P|Year not listed|Michael Bolton|They have performed together.
Michael Bolton|Ray Charles|P|Year not listed|Michael Bolton|They have performed together.
Michael Bolton|Celine Dion|P|Year not listed|Michael Bolton|They have performed together.
Serj Tankian|Tom Morello|P|2002|Axis of Justice|They founded the group Axis of Justice together.
Pat Monahan|Brandi Carlile|R|2007|Pat Monahan|They sing a duet on Monahan’s album Last of Seven.
Michael Stipe|Aaron Dessner|R|2020|Michael Stipe|They recorded “No Time for Love Like Now” together.
Billie Joe Armstrong|Ryan Adams|R|2003|Ryan Adams|Armstrong is a guest on Adams’s album Rock n Roll.
Adam Lambert|Brian May|P|2011–present|Queen (band)|Lambert sings with Queen, May’s band, on tour.
Ben Moody|Kelly Clarkson|R|2004|Because of You (Kelly Clarkson song)|They wrote Clarkson’s “Because of You” together.
Dave Bayley|Florence Welch|R|2022|My Love (Florence and the Machine song)|They wrote and produced “My Love” by Florence and the Machine, Welch’s band.
Gwen Stefani|Bradley Nowell|R|1994|Robbin' the Hood|Stefani sings on “Saw Red” by Sublime, Nowell’s band.
Kimberly Perry|Patrick Stump|P|2013|The Band Perry|The Band Perry and Fall Out Boy, their bands, played a CMT performance together.
'''
BAD={frozenset(('Enya','Lauryn Hill')),frozenset(('Enya','Wyclef Jean')),frozenset(('Renée Fleming','Andrea Bocelli'))}
TITLE={'[[Perfect (Ed Sheeran song)#"Perfect Duet':'Perfect Duet',"[[Keep Bouncin'|Keep Bouncin{{'":"Keep Bouncin'"}
FIXYEAR={frozenset(('Bryan Adams','Tina Turner')):1985}
def dump(data):
    lines=['{']; keys=list(data)
    for i,key in enumerate(keys):
        value,comma=data[key],',' if i<len(keys)-1 else ''
        if isinstance(value,list) and value and isinstance(value[0],dict):
            lines.append(f'  "{key}": ['); lines+=[f'    {json.dumps(x,ensure_ascii=False)}'+(',' if j<len(value)-1 else '') for j,x in enumerate(value)]; lines.append(f'  ]{comma}')
        else: lines.append(f'  "{key}": {json.dumps(value,ensure_ascii=False)}{comma}')
    return '\n'.join(lines+['}'])+'\n'
path=f'{root}/encores.json'; raw=open(path,encoding='utf-8').read(); E=json.loads(raw); assert dump(E)==raw
G=load(f'{root}/graph.json'); nodes=G['nodes']+E['nodes']; ids={n['name']:n['id'] for n in nodes}; taken=set(ids.values())
def slug(n): return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFKD',n.replace('ø','o').replace('Ø','O')).encode('ascii','ignore').decode().lower().replace('&','and').replace("'",'').replace('$','s')).strip('-')
new=[]
def add(kind,name,extra):
    if name in ids: return
    i=('p-' if kind=='person' else 'b-')+slug(name); assert i not in taken,i
    E['nodes'].append({'kind':kind,'id':i,'name':name,**extra}); ids[name]=i; taken.add(i); new.append(name)
members={m:(b,ins) for b,r in RO.items() if b not in DROP for m,ins in r['members']}
def person(name,ins,aliases):
    add('person',name,{'primary_instruments':ins,**({'aliases':aliases} if aliases else {})})
for k in [k for k in A if k not in RO and k not in DROP and k not in members]+SOLO_EXTRA:
    ins=INST.get(k) or PRODUCER.get(k) or (['rap'] if k in RAP else ['vocals','rap'] if k in RAPSING else ['vocals'])
    person(k,ins,ALIAS.get(k,[]))
for b,r in RO.items():
    if b in DROP: continue
    name=RENAME.get(b,b); add('band',name,{}); ids[b]=ids[name]
    for m,ins in r['members']:
        bands=[RENAME.get(x,x) for x,q in RO.items() if any(m==y for y,_ in q['members'])]
        person(m,[x.strip() for x in ins.split(',')],bands+ALIAS.get(m,[]))
used={frozenset((x['from'],x['to'])) for x in G['edges']+E['edges']}; seen=collections.Counter()
curly=lambda s: re.sub(r'(^|[\s(])"',r'\1“',s.replace("'",'’')).replace('"','”')
def edge(a,b,kind,years,page,note):
    key=frozenset((ids[a],ids[b])); assert len(key)==2,(a,b)
    if key in used: seen['skipped']+=1; return
    used.add(key); seen[kind]+=1
    E['edges'].append({'from':ids[a],'to':ids[b],'type':kind,'years':years,'source_url':'https://en.wikipedia.org/wiki/'+quote(page.replace(' ','_'),safe="()_,:'!/.-~*"),'source_note':note,'verified':'yes'})
JOB={'vocals':'sings','rap':'raps','guitar':'plays guitar','bass':'plays bass','drums':'plays drums','keyboards':'plays keyboards','piano':'plays piano','producer':'produces','DJ':'is a DJ','fiddle':'plays fiddle','banjo':'plays banjo','congas':'plays congas','turntables':'plays turntables','multi-instrumentalist':'plays several instruments','mandolin':'plays mandolin'}
PAST={'sings':'sang','raps':'rapped','produces':'produced','is a DJ':'was a DJ'}
for b,r in RO.items():
    if b in DROP: continue
    for m,ins in r['members']:
        y,_,page=find(b,m); y=YEARS.get((b,m),y); assert y and '<' not in y and len(y)<60,(b,m,y)
        job=JOB[ins.split(',')[0].strip()]
        if 'present' not in y: job=PAST.get(job,job.replace('plays','played'))
        label={'Fun':'Fun'}.get(b,b)
        edge(m,b,'member_of',y,page,curly(f"{m} {job} in {label}."))
def quoted(t): t=curly(t); return f'“{t}”' 
EX=[l.split('|') for l in EXTRA.strip().split('\n')]
for a,b,t,y,page,note in EX: edge(a,b,{'P':'performed_with','R':'recorded_with'}[t],y,page,note)
poss=lambda n: curly(n)+'’s'
for x in sorted(L,key=lambda x:(x['a'],x['b'])):
    k=frozenset((x['a'],x['b']))
    if k in BAD: continue
    t=TITLE.get(x['title'],x['title']).strip(); y=FIXYEAR.get(k,x['year']); assert y and not re.search(r'[\[\]{}|<>]',t),(x)
    if x['via']:
        who=[(f"{curly(RENAME.get(x['via'][p],x['via'][p])).rstrip('.')}, {poss(p)} {sort_of(x['via'][p])}" if p in x['via'] else curly(p)) for p in sorted((x['a'],x['b']),key=lambda p:p in x['via'])]
        note=f"{quoted(t)} credits {who[0]}{',' if len(x['via'])==2 else ''} and {who[1]}."
    else: note=f"Both are credited on “{curly(t)}{'' if t[-1] in '.?!' else '.'}”"
    edge(x['a'],x['b'],'recorded_with',str(y),x['page'],note)
E['daily_picks'].update({k:v for k,v in load('pins.json').items() if k not in E['daily_picks']}); E['daily_picks']=dict(sorted(E['daily_picks'].items()))
for n in E['nodes']:
    if n['name']=='Tom Hamilton Jr.' : n['aliases']=[x for x in n.get('aliases',[]) if x!='Tom Hamilton']; n['aliases'] or n.pop('aliases')
open(path,'w',encoding='utf-8',newline='\n').write(dump(E))
json.dump([[n,ids[n]] for n in new],open('new.json','w',encoding='utf-8'),ensure_ascii=False)
print(len([n for n in new if ids[n][0]=='p']),'people',len([n for n in new if ids[n][0]=='b']),'bands',dict(seen))
if '-v' in sys.argv:
    import random; random.seed(2); new_e=E['edges'][-2500:]
    for z in random.sample(new_e,30): print(z['from'],z['to'],z['type'],z['years'],z['source_url'][30:],'|',z['source_note'])
