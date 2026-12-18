# Puts every new musician in one genre. Usage: python genre_add.py <game root>
import json,sys,collections
root=sys.argv[1]; load=lambda p: json.load(open(p,encoding='utf-8'))
raw=open(f'{root}/genres.json',encoding='utf-8').read(); data=json.loads(raw); end='\n' if raw.endswith('\n') else ''; assert json.dumps(data,ensure_ascii=False,indent=1)+end==raw
G,E=load(f'{root}/graph.json'),load(f'{root}/encores.json'); RO=load(f'{root}/research/popular-artists/rosters.json')
W=lambda s:[x.strip() for x in s.replace('\n',' ').split(';') if x.strip()]
SOLO={'hip-hop':W("Lil Wayne; Flo Rida; Future; YoungBoy Never Broke Again; Rod Wave; J. Cole; Lil Baby; Lil Uzi Vert; Juice Wrld; MC Hammer; Nelly; T-Pain; T.I.; Juicy J; Wanz; Wiz Khalifa; Cardi B; Pitbull; Lil Jon; Ludacris; Kid Cudi; French Montana; The Kid Laroi; XXXTentacion; Trippie Redd; 50 Cent; A Boogie wit da Hoodie; Kodak Black; A$AP Rocky; 2 Chainz; Big Sean; E-40; Megan Thee Stallion; Busta Rhymes; DJ Khaled; Chance the Rapper; DRAM; Lil Yachty; Fetty Wap; Jack Harlow; Kyle; Gunna; Meek Mill; 21 Savage; Ty Dolla Sign; Gucci Mane; Roddy Ricch; Mustard; Tyga; Waka Flocka Flame; Roscoe Dash; Wale"),
'soul':W("Chris Brown; Usher; R. Kelly; Luther Vandross; Janelle Monáe; Robin Thicke; John Legend; Bryson Tiller; Jamie Foxx; Ne-Yo; Akon; Static Major; Teddy Swims"),
'pop':W("Adele; Pink; Gloria Estefan; Kelly Clarkson; Robbie Williams; Michael Bolton; Gotye; Kimbra; Carly Rae Jepsen; Colby O'Donis; Jason Mraz; Kesha; Christina Aguilera; Halsey; Christina Perri; Mikky Ekko; Daya; Nayer; Bebe Rexha; Idina Menzel; Shawn Mendes; Sia; Benson Boone; Camila Cabello; James Arthur; Jay Sean; Jessie J; Lewis Capaldi; Lizzo; Ray Dalton; MØ; Meghan Trainor; Rachel Platten; Sam Smith; Kyla; Avril Lavigne; Gwen Stefani; Fergie"),
'country':W("Shania Twain; Luke Bryan; Alan Jackson; Reba McEntire; Kenny Chesney; Faith Hill; Toby Keith; Morgan Wallen; Luke Combs; Billy Ray Cyrus; Zach Bryan; Jason Aldean; Shaboozey; Carrie Underwood; Kane Brown; Sam Hunt; Kacey Musgraves; Brett Young; Lauren Alaina; Thomas Rhett; Jewel; Darius Rucker"),
'world':W("Wizkid; Tems; Luis Fonsi; Daddy Yankee; J Balvin; Sean Paul; Enya"),
'electronic':W("Afrojack; Avicii; DJ Snake; Marshmello; Owl City"),
'alternative':W("Hayley Williams; Kid Rock; Vance Joy; Phoebe Bridgers; Florence Welch; Sinéad O'Connor"),
'jazz':W("Kenny G; Norah Jones"),'rock':W("Bryan Adams")}
BAND={'rock':W("AC/DC; Bon Jovi; Santana; Aerosmith; Genesis; Hootie & the Blowfish"),
'pop':W("Maroon 5; Backstreet Boys; NSYNC; Train; OneRepublic; Lukas Graham; A Great Big World; Fun; Magic!; One Direction"),
'country':W("Alabama; The Chicks; Brooks & Dunn; Florida Georgia Line; Lady A; Dan + Shay; The Band Perry"),
'soul':W("Boyz II Men; Majid Jordan; TLC"),
'hip-hop':W("The Black Eyed Peas; Outkast; Beastie Boys; Macklemore & Ryan Lewis; Rae Sremmurd; Migos; Fugees"),
'electronic':W("LMFAO; The Chainsmokers; Major Lazer"),
'alternative':W("Coldplay; U2; Metallica; Red Hot Chili Peppers; Linkin Park; Guns N' Roses; B'z; Def Leppard; Mötley Crüe; Pearl Jam; R.E.M.; Imagine Dragons; Oasis; Green Day; Creed; Nickelback; Awolnation; The Neighbourhood; Foster the People; Walk the Moon; Twenty One Pilots; Evanescence; Lord Huron; The Fray; Fall Out Boy; Goo Goo Dolls; Glass Animals; Bastille; Panic! at the Disco; System of a Down; The All-American Rejects; The Killers; Three Days Grace; No Doubt; Matchbox Twenty; Sublime; The Smashing Pumpkins; Alter Bridge")}
people={n['name']:n['id'] for n in G['nodes']+E['nodes'] if n['kind']=='person'}
done={i for g in data['genres'] for i in g['artists']}; out={}
solo={n:g for g,ns in SOLO.items() for n in ns}
assert sum(map(len,SOLO.values()))==len(solo); missing=[n for n in solo if n not in people]; assert not missing,missing
for n,i in people.items():
    if i not in done and n in solo: out[i]=solo[n]
where={b:g for g,bs in BAND.items() for b in bs}
for b,r in RO.items():
    for m,_ in r['members']:
        i=people.get(m)
        if i and i not in done and i not in out: out[i]=where[b]
left=[n for n,i in people.items() if i not in done and i not in out]; assert not left,left
for g in data['genres']: g['artists']=sorted(g['artists']+[i for i,x in out.items() if x==g['id']])
open(f'{root}/genres.json','w',encoding='utf-8',newline='\n').write(json.dumps(data,ensure_ascii=False,indent=1)+end)
print(len(out),[(g['label'],len(g['artists'])) for g in data['genres']],sum(len(g['artists']) for g in data['genres']))
