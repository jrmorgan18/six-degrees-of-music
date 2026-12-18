import json,sys
from merge_dump import dump
root=sys.argv[1]; path=f'{root}/encores.json'; E=json.load(open(path,encoding='utf-8')); G=json.load(open(f'{root}/graph.json',encoding='utf-8'))
ids={n['name']:n['id'] for n in G['nodes']+E['nodes']}; W=lambda s:[ids[x.strip()] for x in s.split(';')]
new=[('hits','Pop hits',W("Adele; Ariana Grande; Britney Spears; Bruno Mars; Katy Perry; Justin Bieber; Christina Aguilera; Pink; Kelly Clarkson; Ed Sheeran; Celine Dion; Mariah Carey; Janet Jackson; Shakira; Miley Cyrus; Justin Timberlake; Nick Carter; Harry Styles; Adam Levine; Gwen Stefani; Avril Lavigne; Sia; Kesha; Shawn Mendes; Halsey; Sam Smith; Lizzo; Camila Cabello; Ryan Tedder; Carly Rae Jepsen")),
('hip-hop','Hip-hop',W("Drake; Eminem; Jay-Z; Kanye West; Lil Wayne; Nicki Minaj; Snoop Dogg; 50 Cent; Kendrick Lamar; Tupac Shakur; The Notorious B.I.G.; Cardi B; Travis Scott; Megan Thee Stallion; Ludacris; Busta Rhymes; T.I.; Nelly; André 3000; Big Boi; will.i.am; Missing" .replace('; Missing','')+"; J. Cole; Future; Lauryn Hill; Wyclef Jean; Pitbull; Wiz Khalifa; Mike D; Macklemore; MC Hammer")),
('country','Country',W("Garth Brooks; Shania Twain; Dolly Parton; Johnny Cash; Willie Nelson; George Strait; Reba McEntire; Alan Jackson; Tim McGraw; Faith Hill; Kenny Chesney; Toby Keith; Carrie Underwood; Luke Combs; Morgan Wallen; Chris Stapleton; Zach Bryan; Kacey Musgraves; Miranda Lambert; Keith Urban; Luke Bryan; Darius Rucker; Ronnie Dunn; Natalie Maines; Tyler Hubbard; Kane Brown; Jason Aldean; Billy Ray Cyrus; Shaboozey; Hank Williams")),
('modern-rock','Modern rock',W("Dave Grohl; Kurt Cobain; Eddie Vedder; Billie Joe Armstrong; Anthony Kiedis; Flea; Chris Martin; Bono; Axl Rose; Slash; James Hetfield; Chester Bennington; Michael Stipe; Billy Corgan; Amy Lee; Brandon Flowers; Hayley Williams; Patrick Stump; Brendon Urie; Serj Tankian; Chad Kroeger; Scott Stapp; Rob Thomas; John Rzeznik; Dan Reynolds; Tyler Joseph; Liam Gallagher; Damon Albarn; Florence Welch; Alanis Morissette"))]
for _,l,a in new: assert len(a)==len(set(a)),l
keep=[c for c in E['collections'] if c['id'] not in {x[0] for x in new}]
E['collections']=[{'id':i,'label':l,'artists':a} for i,l,a in new]+keep
for n in W("Adele; Drake; Red Hot Chili Peppers; Guns N' Roses; Green Day; Mariah Carey; AC/DC; Britney Spears; Kanye West; Shania Twain; Pearl Jam; Nicki Minaj; Backstreet Boys; Bruno Mars; Jay-Z; Garth Brooks; Ed Sheeran; Katy Perry; Maroon 5; Lil Wayne; Outkast; R.E.M.; One Direction; Snoop Dogg; The Killers; Celine Dion; The Black Eyed Peas; Aerosmith"):
    if n not in E['popular']: E['popular'].append(n)
# Mix the new names in with the old ones after the first dozen, so the first page shows both.
add=E['popular'][49:] if len(E['popular'])==77 else None
if add:
    old=E['popular'][:49]; mix=old[:6]; rest=old[6:]
    while rest or add: mix+=add[:1]; add=add[1:]; mix+=rest[:2]; rest=rest[2:]
    E['popular']=mix
open(path,'w',encoding='utf-8',newline='\n').write(dump(E)); print(len(E['popular']),[c['label'] for c in E['collections']])
N={v:k for k,v in ids.items()}; print([N[x] for x in E['popular'][:26]])
