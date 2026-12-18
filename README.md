# Six Degrees of Music

Pick any artist or band, then connect them to a target musician one person at a time.

**Play it:** https://jrmorgan18.github.io/six-degrees-of-music/

Vanilla JavaScript, CSS, and Node’s built-in tools. There are no dependencies to install.

## Run locally

You need [Node.js](https://nodejs.org/) 20 or newer. If Windows PowerShell blocks `npm`, type `npm.cmd` in its place.

```sh
npm run dev       # http://localhost:5173, always shows the latest edits
npm test          # checks the music data and the game rules
npm run build     # writes the finished site to docs/
npm run preview   # http://localhost:4173, serves docs/ with offline support
```

## Publish an update

GitHub Pages serves the `docs` folder on the `main` branch. Run `npm test` and `npm run build`, commit everything including `docs`, and push. The site updates a minute or two later.

## How it works

- **Starting point.** All 1,472 musicians and 253 bands can start a game. The picker has collections to browse and a search. The choice is saved in the browser and applies to Play, Guess, Versus, and Explore. A route that starts from a band goes to one of its musicians first, and every step after that is person to person.
- **Difficulty.** Easy, Medium, and Hard targets are 2, 3, and 4 steps from the start. Legendary covers 5 and up, because some pairs are as far as 9 steps apart.
- **Targets.** Changing the start keeps the difficulty and draws a new target. A target chosen by hand stays, as long as it is at least two steps away.
- **Daily.** Everyone gets the same start and target for a date, always two to five steps apart. It changes at midnight on the player’s own clock, and the first finished try is the one that counts.
- **Challenges.** A shared link opens the same start and target with the score to beat. Daily links carry only the date, so they give nothing away. Scores in links are on the honor system, because the game has no server.
- **Scoring.** Scores start at 1,000. Each step over par costs 90 points, each hint 120, each undo 60, and every five seconds 5, up to 300 for time.
- **Map.** Every musician sits in a circle for their genre, sized by how many connections they have. Choosing a genre zooms in, and choosing a musician lights up their links. The list beside the map ranks the most connected musicians overall or in one genre, counting links inside that genre or links to anyone.
- **Blocked links.** Any connection can be blocked for practice from its information panel. Scores with blocks stay out of personal bests.

## Music data

`graph.json` and `encores.json` hold the musicians, bands, and sourced connections. `encores.json` also has the lists behind the menus:

- `popular` fills the first tab of the picker. Its first entry is the start a new visitor sees.
- `collections` fills the other tabs.
- `daily_picks` sets the Daily for a date. Christmas Day is Mariah Carey to Nat King Cole:

```json
"daily_picks": {"2026-12-25": {"start": "p-mariah-carey", "target": "p-nat-king-cole"}}
```

The target must be two to five steps from the start, which `npm test` checks. Adding musicians or connections can change the Daily puzzles that aren’t set by hand, including today’s.

### Popular artists from the last 40 years

Artists who broke through in 1980 or later were added by a sales rule. An act needs any one of these:

- at least 75 million records claimed worldwide, from Wikipedia’s [best-selling music artists](https://en.wikipedia.org/wiki/List_of_best-selling_music_artists)
- a place among the RIAA’s top 100 album artists or its top digital-singles artists
- an album or song from 1986 or later that is certified Diamond in the U.S., which means 10 million or more. Older acts with a Diamond release from 1986 on count too, but greatest-hits reissues don’t.

Their links come from the credits in Wikipedia’s discographies. A guest on a band’s song links to the band’s lead singer, so two guests of the same band aren’t treated as having worked together. Ayumi Hamasaki and Mannheim Steamroller meet the rule but have no sourced link to anyone here, so they are left out. A few singers below the line were added because they connect others, such as Phoebe Bridgers for Lord Huron.

### Earlier acts

The sales rule starts in 1980, so it leaves out bestsellers such as Pink Floyd, the Eagles, ABBA, and the Bee Gees. Thirty-one of them were added by hand: 21 bands with their best-known members, and 10 solo singers. Their members’ years come from Wikipedia’s band pages, and each link cites the page it came from.

`research/popular-artists` holds the working notes and scripts. The build ignores it.

### Genres

`genres.json` puts each musician in one genre for the map. The genres are a judgment call, since plenty of musicians fit more than one, and the links come from the data. To move someone, cut their id from one list and paste it in another. `npm test` fails if a musician is missing or listed twice, so a newly added artist needs a genre too.

## Photos

The photos come from Wikimedia Commons and are in the public domain or under Creative Commons licenses. `images.json` lists each one’s author, license, and source, and **Photo credits** in the game shows the list. Keep the credits with the photos wherever the game is published. Musicians without a freely licensed photo show their initials.

## Privacy

Scores, the streak, and settings stay in the player’s browser. The game has no accounts, tracking, or server.
