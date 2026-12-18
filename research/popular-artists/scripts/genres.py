import json, sys, unicodedata
from collections import defaultdict
sys.stdout.reconfigure(encoding='utf-8')
root='../../../'
g=json.load(open(root+'graph.json',encoding='utf-8')); e=json.load(open(root+'encores.json',encoding='utf-8'))
N={n['id']:n for n in g['nodes']+e['nodes']}
key=lambda s: ''.join(c for c in unicodedata.normalize('NFKD',s).lower() if c.isalnum())
people={key(n['name']):n['id'] for n in N.values() if n['kind']=='person'}
bands={key(n['name']):n['id'] for n in N.values() if n['kind']=='band'}
GENRES=[('rock','Classic rock'),('jam','Jam bands'),('jazz','Jazz'),('bluegrass','Bluegrass'),('country','Country & folk'),('blues','Blues'),
 ('soul','Soul, funk & R&B'),('alternative','Alternative & metal'),('pop','Pop'),('hip-hop','Hip-hop'),('world','World'),('classical','Classical'),('electronic','Electronic'),('k-pop','K-pop'),('actors','Actors & writers')]
P=dict(
jam='''Devon Allman; Vieux Farka Touré>world; Anders Osborne; Trombone Shorty>soul; Grace Potter; Duane Betts; Amy Helm>country; Taylor Goldsmith>country; Karl Denson; Nels Cline>alternative; Michael Franti; Keller Williams; Jonathan Sloane; Marvin King; Ron Holloway; Rachel Ann Morgan; Jeff Coffin; Neal Evans>soul; Branford Marsalis>jazz; Cory Henry>soul; Oteil Burbridge; John Popper; Bruce Hornsby; Joan Osborne; John Scofield>jazz; Derek Trucks; Susan Tedeschi; Warren Haynes; Duane Allman; Gregg Allman; Chuck Leavell; Larry Campbell>country; Teresa Williams>country; Robben Ford>blues; Ryan Adams>country; Jackie Greene; Jimmy Herring; Robert Randolph; Marcus King; Luther Dickinson>blues; John Mayer>rock; Don Was>rock; Eric Krasno>soul; Les Claypool; Trey Anastasio; Samantha Fish>blues''',
rock='''Joe Walsh; J. J. Cale; John Mellencamp; Peter Frampton; Edgar Winter; John Entwistle; Chris Squire; Billy Gibbons; Elton John; Phil Collins; Chrissie Hynde; Carlos Santana; Roger Waters; Tina Turner>soul; David Gilmour; Chuck Berry; Gary Moore>blues; Tony Sheridan; Al Kooper; Mike Bloomfield>blues; Jason Bonham; Ry Cooder; Bob Seger; Don Henley; David Bowie; Billy Joel; Pat Travers; Randy Bachman; Ann Wilson; Van Morrison; Joni Mitchell>country; Neil Diamond>pop; Lenny Kravitz; Pino Palladino; Steven Tyler; Joe Perry; Rory Gallagher>blues; Captain Beefheart; Adrian Belew; Gene Vincent; Eddie Cochran; Lee Allen>soul; Earl Palmer>soul; Scotty Moore; Bill Black; D. J. Fontana; Elvis Presley; Sam Phillips; Jerry Lee Lewis; Carl Perkins; Buddy Holly; Little Richard; Janis Joplin; Chas Chandler; Robby Krieger; Peter Gabriel; Joan Jett>alternative; Brian Eno; Little Feat; Root Boy Slim; Roy Orbison; Bob Dylan; Steve Vai; Tom Morello>alternative; Michael McDonald; Jimmy Buffett; Tenacious D; Billy Preston>soul; Curtis Knight>soul; Mark Knopfler; Gene Krupa>jazz; Dave Grohl>alternative; Benmont Tench; Stevie Ray Vaughan>blues; Reese Wynans>blues; Bo Diddley; Nicky Hopkins; Jim Keltner; Bobby Keys; Jim Horn''',
alternative='''Mike Watt; Myles Kennedy; Elvis Costello; Alanis Morissette; Eddie Vedder; Axl Rose; Ozzy Osbourne; Slash; Dan Auerbach; Iggy Pop; Nico; David Byrne; Lou Reed; Kate Bush>pop; Björk; Rob Thomas>pop; Robert Trujillo; Flea; Thom Yorke; Billie Joe Armstrong; Sting>rock; Stewart Copeland>rock; Andy Summers>rock; Rivers Cuomo; Damon Albarn; Aaron Dessner; Jason Newsted; Noel Gallagher; Liam Gallagher; Bonehead; Chris Martin; William S. Burroughs; Allen Ginsberg; Hozier>pop; Alan White''',
pop='''Cher; Sheryl Crow>rock; Taylor Swift; Katy Perry; George Michael; Cyndi Lauper; Ed Sheeran; Zayn Malik; Jack Antonoff; Kiki Dee; Dua Lipa; Britney Spears; Lady Gaga; Dionne Warwick>soul; Miley Cyrus; Charlie Puth; Celine Dion; Justin Timberlake; Mariah Carey; Barbra Streisand; Mark Ronson; Lionel Richie>soul; Chappell Roan; Sabrina Carpenter; Noah Kahan; Billie Eilish; Khalid>soul; Olivia Rodrigo; Ariana Grande; Bruno Mars; Burt Bacharach; Frank Sinatra; Judy Garland; Tony Bennett; Bing Crosby; Fred Astaire; Lorde; Shakira; Harry Styles; Madonna; Kylie Minogue; Justin Bieber; Carole King; James Taylor>country; Tiny Tim; Lena Horne>jazz; Adam Lambert; Alana Haim; Danielle Haim; Este Haim; Annie Lennox; Dave Stewart; Paul Simon>country; Art Garfunkel>country; George Gershwin>jazz; Hoagy Carmichael>jazz; Marlene Dietrich; Andrea Bocelli>classical; Amy Winehouse>soul; Janet Jackson; Michael Jackson; Sam Smith''',
country='''Eric Church; Wynonna Judd; John Prine; David Allan Coe; Garth Brooks; Dolly Parton; Emmylou Harris; Miranda Lambert; Charlie Daniels; Joan Baez; George Jones; Tim McGraw; Keith Urban; George Strait; Floyd Cramer; Chet Atkins; James Burton; Glen Campbell; Johnny Rodriguez; Jimmie Rodgers; Lesley Riddle; Chris Stapleton; Tyler Childers; Sturgill Simpson; Brandi Carlile; Loretta Lynn; Tammy Wynette; Kenny Rogers; Linda Ronstadt; Hank Williams; Pete Seeger; Woody Guthrie; John Denver; Leonard Cohen; Merle Haggard; Wanda Jackson; Marty Stuart; Gillian Welch; David Rawlings; Alan Lomax; Elizabeth Cotten; Zora Neale Hurston; Johnny Cash; Bonnie Raitt>blues; Gram Parsons; Vince Gill; Ruthie Foster>blues; Maria Muldaur; Fred Carter Jr.''',
bluegrass='''Billy Strings; Stuart Duncan; Molly Tuttle; Sierra Hull; Doc Watson; John Hartford; Steve Martin; Keller Williams>jam; Jeff Austin; Béla Fleck; Victor Wooten; Ricky Skaggs; Alison Krauss; Vassar Clements; Edgar Meyer''',
blues='''Deanna Bogart; B.B. King; Junior Wells; Charlie Musselwhite; Elvin Bishop; Taj Mahal; Johnny Winter; Little Milton; Doyle Bramhall II; Kenny Wayne Shepherd; Joe Bonamassa; Dr. John>soul; Bobby Bland; Robert Cray; Koko Taylor; Johnny "Guitar" Watson; Big Joe Williams; Big Bill Broonzy; Sunnyland Slim; Willie Dixon; Paul Butterfield; Charley Patton; Sonny Boy Williamson II; Willie Brown; Robert Johnson; Johnny Shines; Henry Townsend; Will Shade; Ike Zimmerman; Bessie Smith; Ma Rainey; Big Mama Thornton; John Lee Hooker; Albert King; T-Bone Walker; Son House; Memphis Minnie; Lead Belly; Blind Lemon Jefferson; Mississippi John Hurt; Lightnin' Hopkins; Mamie Smith; Etta James; Buddy Guy; Muddy Waters; Howlin' Wolf; John Mayall; Johnnie Johnson>rock; Roy Buchanan''',
soul='''Booker T. Jones; Ray Charles; Aretha Franklin; Frank Ocean; Alicia Keys; Stevie Wonder; Rihanna; Gladys Knight; Bernard Purdie; Mavis Staples; Beyoncé; Mary J. Blige; Whitney Houston; Chaka Khan; Ike Turner; Diana Ross; Quincy Jones; Sam Cooke; Sister Rosetta Tharpe; Wilson Pickett; Jackie Wilson; Marie Knight; Mahalia Jackson; Prince; Nile Rodgers; The Weeknd; James Brown; SZA; Marvin Gaye; George Porter Jr.; Ivan Neville; Fred Wesley; Bernie Worrell; King Curtis; Jermaine Jackson; Steve Jordan>rock; Melvin Seals>jam; Merry Clayton; Claudia Lennear>rock; Rita Coolidge>rock; Ronald Isley''',
jazz='''Gil Scott-Heron>soul; Freddie Hubbard; Norman Connors; McCoy Tyner; David Sanborn; Cab Calloway; Ella Fitzgerald; Billy Eckstine; Coleman Hawkins; Milt Jackson; Ray Brown; Arturo Sandoval; Chano Pozo; Lalo Schifrin; Brian Jackson>soul; Hubert Laws; Chris Barber; Sidney Bechet; Dave Brubeck; Billie Holiday; Buster Smith; Kenny Clarke; Bud Powell; Thelonious Monk; Charles Mingus; Red Rodney; Machito>world; Joe Zawinul; John McLaughlin; Billy Cobham; Keith Jarrett; Gil Evans; Marcus Miller; Count Basie; Django Reinhardt; Chu Berry; Ornette Coleman; Don Cherry; Sun Ra; Charlie Christian; Buddy Rich; Lester Young; Nat King Cole; Art Tatum; Oscar Peterson; Stan Getz; Woody Herman; Slim Gaillard; Zutty Singleton; Jelly Roll Morton; Fats Waller; Bix Beiderbecke; Noble Sissle; Alice Coltrane; Pharoah Sanders; Stéphane Grappelli''',
world='''Toots Hibbert; Anoushka Shankar; Celia Cruz; Tito Puente; Harry Belafonte; Miriam Makeba; Hugh Masekela; Ali Farka Touré; Nusrat Fateh Ali Khan; Ravi Shankar; Zakir Hussain; Babatunde Olatunji; Charles Aznavour; Édith Piaf; Yves Montand; João Gilberto; Astrud Gilberto; Antônio Carlos Jobim; Mercedes Sosa; Fela Kuti; Tony Allen; Youssou N'Dour; Bad Bunny; Rosalía; Compay Segundo''',
classical='''Renée Fleming; Lang Lang; Yo-Yo Ma; John Williams; Montserrat Caballé; Philip Glass; John Cage; Béla Bartók; Itzhak Perlman; Jacqueline du Pré; Igor Stravinsky; Ennio Morricone; Yehudi Menuhin; Edward Elgar; Leonard Bernstein; Glenn Gould''',
electronic='''Jamie xx; Calvin Harris; Diplo; Skrillex''',
actors='''Kevin Bacon; Scarlett Johansson; Ryan Gosling; Jimmy Fallon; Johnny Depp; William Shatner; Jack Black; Kyle Gass''',
)
P['hip-hop']='''Kanye West; B.o.B; Nas; Jay-Z; Young Thug; Lil Nas X; Eminem; Tupac Shakur; The Notorious B.I.G.; Drake; Pharrell Williams; Snoop Dogg; Travis Scott; Darryl McDaniels; Questlove; Talib Kweli; Wyclef Jean; Kendrick Lamar; Post Malone; Lauryn Hill; Dr. Dre; Nicki Minaj'''
P['k-pop']='PSY; CL'
# bands in priority order
B=[('jazz',"Miles Davis Quintet; Duke Ellington Orchestra; Louis Armstrong's Hot Five; Louis Armstrong and His All Stars; Charlie Parker Quintet; Earl Hines Orchestra; Benny Goodman Quartet; King Oliver's Creole Jazz Band; Fletcher Henderson Orchestra; Jay McShann Orchestra; Spyro Gyra"),
('k-pop','BTS; BLACKPINK'),('electronic','Daft Punk; The KLF'),('classical','The Three Tenors'),('world','Buena Vista Social Club; The Wailers'),('hip-hop','Public Enemy'),
('bluegrass',"Blue Grass Boys; New Grass Revival; Old & In the Way; Muleskinner; Nickel Creek; Punch Brothers; Alison Krauss & Union Station; The Del McCoury Band; Hot Rize; Strength in Numbers; Greensky Bluegrass; The Infamous Stringdusters; J. D. Crowe & the New South; David Grisman Quintet; Boone Creek; The Stanley Brothers; Clinch Mountain Boys; Steep Canyon Rangers; Yonder Mountain String Band; Béla Fleck and the Flecktones"),
('country',"The Carter Family; The Highwaymen; Nitty Gritty Dirt Band; Simon & Garfunkel"),
('blues',"Howlin' Wolf Band; Muddy Waters Band; Canned Heat; North Mississippi Allstars; Double Trouble; John Mayall & the Bluesbreakers"),
('rock',"The Beatles; The Rolling Stones; The Yardbirds; Led Zeppelin; Queen; Cream; Blind Faith; Derek and the Dominos; The Band; The Hawks; Little Feat; The Mothers of Invention; Delaney & Bonnie and Friends; Mad Dogs & Englishmen; Fleetwood Mac; E Street Band; Tom Petty and the Heartbreakers; Crosby, Stills, Nash & Young; Buffalo Springfield; The Byrds; Traveling Wilburys; Faces; Jeff Beck Group; Wings; Plastic Ono Band; The Dirty Mac; The Jimi Hendrix Experience; Band of Gypsys; The Doors; The Moody Blues; The Hollies; Million Dollar Quartet; Mountain; Steve Miller Band; Dire Straits; The Police; Curtis Knight and the Squires"),
('alternative',"Nirvana; Foo Fighters; Metallica; Queens of the Stone Age; Them Crooked Vultures; U2; Oasis; The Velvet Underground; Linkin Park; Ween; Los Lobos; Atoms for Peace; Coldplay; Gorillaz; The National; The Pretty Reckless"),
('soul',"Parliament-Funkadelic; The Upsetters; The Jackson 5; The Isley Brothers; Lettuce; Soulive; Jamiroquai"),
('pop','Haim; Eurythmics'),('actors','Tenacious D'),
('jam',"Grateful Dead; The Allman Brothers Band; Phish; Gov't Mule; Tedeschi Trucks Band; The Derek Trucks Band; Susan Tedeschi Band; Soul Stew Revival; Phil Lesh and Friends; The Other Ones; The Dead; Furthur; Dead & Company; RatDog; Bob Weir & Wolf Bros; Billy & the Kids; Jerry Garcia Band; Joe Russo's Almost Dead; Leftover Salmon; The String Cheese Incident; Railroad Earth; Umphrey's McGee; moe.; Goose; Medeski Martin & Wood; Oysterhead; Dave Matthews Band; Warren Haynes Band; Dickey Betts Band; Gregg Allman Band; The Hour Glass; The Allman Joys; Sea Level; Aquarium Rescue Unit; Widespread Panic; The Black Crowes; Blues Traveler; Ron Holloway Band; Robert Randolph and the Family Band; The Marcus King Band; Revelator Hill; Blueheart Revival; The Bobby Thompson Project")]
mem=defaultdict(set)
for x in g['edges']+e['edges']:
    a,b=x['from'],x['to']
    if N[a]['kind']=='band': a,b=b,a
    if N[a]['kind']=='person' and N[b]['kind']=='band' and x['type']=='member_of': mem[b].add(a)
out={}; exp={}; unknown=[]
for gen,text in P.items():
    for item in text.replace('\n',' ').split(';'):
        item=item.strip()
        if not item: continue
        nm,_,ov=item.partition('>'); k=key(nm)
        if k not in people: unknown.append(nm); continue
        t=ov.strip() or gen; pid=people[k]
        if pid in exp and exp[pid]!=t: print('CONFLICT',nm,exp[pid],t)
        exp[pid]=t
from overrides import O
for gen,text in O.items():
    for nm in text.split(';'):
        nm=nm.strip()
        if not nm: continue
        if key(nm) not in people: unknown.append('override '+nm); continue
        exp[people[key(nm)]]=gen
used=set()
for gen,text in B:
    for nm in text.split(';'):
        k=key(nm)
        if k not in bands: print('UNKNOWN BAND',nm); continue
        used.add(bands[k])
        for p in mem[bands[k]]: out.setdefault(p,gen)
print('unused bands',[N[b]['name'] for b in mem if b not in used])
out.update(exp)
allp={n['id'] for n in N.values() if n['kind']=='person'}
print('not in game:',unknown)
print('UNASSIGNED',[N[p]['name'] for p in allp-set(out)])
for gid,label in GENRES:
    ms=sorted((p for p in out if out[p]==gid),key=lambda p:N[p]['name'])
    print(f'\n== {label} ({len(ms)})'); 
    if '--brief' not in sys.argv: print('; '.join(N[p]['name'] for p in ms))
if '--write' in sys.argv:
    assert set(out)==allp
    data={'genres':[{'id':gid,'label':label,'artists':sorted(p for p in out if out[p]==gid)} for gid,label in GENRES]}
    open(root+'genres.json','w',encoding='utf-8',newline='\n').write(json.dumps(data,ensure_ascii=False,indent=1))
    print('written')
