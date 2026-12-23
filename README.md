# RefBoard

A phone scoreboard for intramural referees. Run the clock, score, fouls, and timeouts for a basketball game with one hand.

**[Open the live app](https://alejandrodelatorre1225-debug.github.io/refboard/)** (best on a phone)

![RefBoard during a game](docs/game.png)

I referee intramural sports at the University of Florida and have worked 100+ games. RefBoard keeps the whole game on one screen and tells you what comes next after each call.

## What it does

- **Tells you the call.** Add a foul and it says who shoots: no shots, 1-and-1, or 2.
- **Tracks players.** It flags the 5th foul, a 2nd technical, and flagrants.
- **Knows the clock rules.** In the last minute of the first half and the last two of the second, opening a foul stops the clock.
- **Watches the mercy rule.** 35 up from halftime on, or 20 up inside two minutes.
- **Buzzes at zero.** It sounds a horn and flashes the screen, and Android phones vibrate too.
- **Fixes mistakes.** Undo the last tap, or remove any play from the game log.
- **Survives a refresh.** The game is saved on the phone.

Rules follow the published [UF RecSports 5v5 rules](https://recsports.ufl.edu/wp-content/uploads/2022/06/Spring-2022-5v5-Basketball-Rules.pdf). Every number is in [`src/rules.ts`](src/rules.ts), so another league can change them in one place.

## How it works

The app never stores the score. It stores a list of plays and replays them to get the score, fouls, and timeouts. That makes undo simple: drop the last play and replay.

The clock saves the time it was started instead of counting ticks, so locking the phone or switching apps doesn't throw it off.

| File | Job |
|---|---|
| `src/rules.ts` | League rules as plain numbers |
| `src/game.ts` | Replays the plays and works out each call |
| `src/store.ts` | Handles every action, the clock, and saving |
| `src/GameScreen.tsx` | The main screen |
| `src/game.test.ts` | Tests for the rules and the clock |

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

- [ ] Volleyball and soccer
- [ ] Full-screen scoreboard view
- [ ] Game history
- [ ] Install to home screen and work offline

Built with React, TypeScript, and Vite.
