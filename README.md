# RefBoard

A phone scoreboard for intramural referees. Run a basketball, volleyball, or soccer game with one hand.

**[Open the live app](https://alejandrodelatorre1225-debug.github.io/refboard/)** (best on a phone)

![Demo of a foul, a serve, and a yellow card](docs/demo.gif)

| Basketball | Volleyball | Soccer |
|---|---|---|
| ![Basketball screen](docs/game.png) | ![Volleyball screen](docs/volleyball.png) | ![Soccer screen](docs/soccer.png) |

I referee intramural sports at the University of Florida and have worked 100+ games. RefBoard keeps the whole game on one screen and tells you what comes next after each call.

## What it does

**Basketball**

- **Tells you the call.** Add a foul and it says who shoots: no shots, 1-and-1, or 2.
- **Tracks players.** It flags the 5th foul, a 2nd technical, and flagrants.
- **Knows the clock rules.** In the last minute of the first half and the last two of the second, opening a foul stops the clock.
- **Watches the mercy rule.** 35 up from halftime on, or 20 up inside two minutes.

**Volleyball**

- **Tracks the serve.** Tap the team that won the rally. It adds the point and moves the serve.
- **Knows when a set is over.** Win by 2, with a cap at 30, or 20 in the third set.
- **Calls set point and match point.**
- **Matches the court.** The teams swap sides on screen after set 1.

**Soccer** (outdoor, indoor, and 3v3)

- **Tracks cards.** A second yellow sends the player off, and the screen shows how many players each team is down.
- **Times indoor penalties.** The 2 minutes pause with the clock and carry past halftime.
- **Runs playoffs.** Overtime ends on the first goal, then a shootout. In co-rec it alternates men and women and lets each team pick who starts.
- **Scores co-rec.** 2 for a man's goal, 3 for a woman's.

**All sports**

- **Buzzes at zero.** It sounds a horn and flashes the screen, and Android phones vibrate too.
- **Saves past games.** Every finished game keeps its score, cards, and play log. Share one game, or a whole day at once.
- **Ignores accidental double taps.** The same score button twice in under 0.3 seconds only counts once.
- **Fixes mistakes.** Undo the last tap, or take a wrong play out of the game log.
- **Works with no signal.** After the first visit the whole app is saved on the phone. Add it to your home screen to open it like any other app.
- **Survives a refresh.** The game is saved on the phone too.

Basketball follows the published [UF RecSports 5v5 rules](https://recsports.ufl.edu/wp-content/uploads/2022/06/Spring-2022-5v5-Basketball-Rules.pdf), volleyball follows the Fall 2023 RecSports rules, and soccer follows the January 2025 outdoor rules plus the Fall 2026 indoor and Fall 2025 3v3 ref clinics. Every number is in [`src/rules.ts`](src/rules.ts), so another league can change them in one place.

## How it works

The app never stores the score. It stores a list of plays and replays them to get the score, fouls, serve, and timeouts. That makes undo simple: drop the last play and replay.

The clock saves the time it was started instead of counting ticks, so locking the phone or switching apps doesn't throw it off.

| File | Job |
|---|---|
| `src/rules.ts` | League rules as plain numbers |
| `src/game.ts` | Basketball: replays the plays and works out each call |
| `src/volleyball.ts` | Volleyball: sets, serve, and match point |
| `src/soccer.ts` | Soccer: cards, penalties, overtime, and shootouts for all 3 formats |
| `src/store.ts` | Handles every action, the clock, and saving |
| `src/history.ts`, `src/result.ts` | Past games and final scores |
| `src/sw.js`, `src/offline.ts` | Offline mode |
| `src/GameScreen.tsx`, `src/VolleyballScreen.tsx`, `src/SoccerScreen.tsx` | The main screens |
| `src/*.test.ts` | Tests for the rules, clock, and undo |

## Run it

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

## Next

- [ ] Full-screen scoreboard view
- [ ] Flag football

Built with React, TypeScript, and Vite.
