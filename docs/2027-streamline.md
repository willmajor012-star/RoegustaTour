# 2027 streamline review (December 2026)

Feedback after Tour 2026: the app worked, but people struggled to find things and could not find historic data. Bet Punto and prizes worked but felt heavy.

## What was wrong

- Seven bottom tabs (Home, Golf, Itinerary, Weather, Tours, Stats, Bet Punto). Too many on a phone, and history was split between Tours and Stats.
- Once 2027 became the current tour, the 2026 Stableford competitions (39 of 57 points), prizes and Bet Punto ledger could no longer be opened anywhere. Only 2026 matchplay was visible.
- Between tours, Home showed empty score, fixture and result cards for 2027.
- Bet Punto showed Portugal/Lisbon times and a hard-coded "£45 over six pools", which will be wrong in Marrakesh.

## What changed

- Five tabs: Home, Golf, Plan (itinerary, rooms, weather, courses), History (roll of honour, every tour's results, player stats, head-to-head), Bet Punto.
- History: a roll of honour (year, winner, score, venue, captains) and a page per year at `/history/<year>` with Overview, Results, Teams, Players and Prizes. Finished rules-based tours (2026) show their Stableford leaderboards, prize table and final Bet Punto tally again.
- Player stats: one "Show" picker (all tours combined, or any single year) replaces the Current / Previous / All split.
- Home off-season: countdown, defending champions, and links to History, Player stats and the Plan. The normal live layout returns automatically once 2027 teams or rounds are published.
- Bet Punto: your name, your remaining minimums and your bets sit together at the top; open markets next; then the leaderboard and prizes; rules and cutoffs are folded away and use the tour's own time zone. Off-season shows a short "opens nearer the tour" note.

## Data set up for 2027

- Two 2027 teams created with the 2026 names and colours, captained by Niels Verbeek (Team Goddammit) and Will Major (Team Major League). Both captains are on the 2027 roster. The teams are unpublished, so nothing shows publicly until Admin publishes them. Rename in Admin → People → Attendance & teams.

## Next (not in this change)

- Admin: the admin screen is one ~7,000-line page with six workspaces and sixteen tabs. A guided "season setup" checklist (dates, venue, roster, teams, rounds, pools, publish) would cut it down for the captains.
- Bet Punto rules for 2027: decide whether to keep the six 2026 pools or simplify (see the project thread).
