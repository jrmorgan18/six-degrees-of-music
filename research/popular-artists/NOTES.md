# Popular artists from the last 40 years: working notes

Merged on 2026-12-18: 407 musicians, 68 bands and 2,584 links. The sales rule is in the README.

- `acts.json`, `rosters.json`, `leads.json`, `links.json`: the inputs to the merge. `acts.json` gives the reason each act qualified; `extra: true` means it isn't on the sales lists.
- `scripts/merge.py` did the merge and holds the hand-researched links. `genre_add.py` set the genres and `lists.py` the picker's lists.
- `photo-candidates.json`: the freely licensed lead images found for 268 of these artists. `photo-credits.json` lists every photo that was used, with its author, license and source.
- The scripts read a cache of Wikipedia pages that was in a temp folder, so they would need to fetch again.

Left out: Ayumi Hamasaki and Mannheim Steamroller (no sourced link to anyone in the game) and Pinkfong (a children's brand).

## Earlier acts

Added by request on 2026-12-18, outside the sales rule: 21 bands, 10 solo singers, and their members (131 new musicians and 419 links).

- `scripts/rosters2.py` lists the members, `links2.txt` the links between people with a source page for each, and `merge2.py` adds both.
- Members' years come from Wikipedia's band pages and its lists of band members.
- Left out because no page backed them up: Billy Gibbons with Luke Bryan, and Barry Manilow with Cyndi Lauper. Both claims were marked "citation needed".

## Photos

Added on 2026-12-18: 336 musicians and 85 bands, from Wikimedia Commons.

- `scripts/getphotos.py` downloads them and `pack.py` crops them into sheets. `crops.json` holds the crops set by hand.
- Dr. Dre's and Roddy Ricch's lead images were signatures, and Wizkid's and Tyler Hubbard's were album art, so `swap.py` put other photos in their place.
- No free photo was found for NSYNC, TLC, Sublime, The Notorious B.I.G., Zach Bryan, Kyla, Nayer, Majid Jordan, Static Major, Left Eye, Ed Gagliardi, Stu Cook, Doug Clifford, Allen Collins, or Steve Gaines. Fred White, Alan Gratzer, and Bruce Hall have no Wikipedia page linked from their band’s, so they weren’t looked up.
