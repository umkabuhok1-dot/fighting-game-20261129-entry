# Ashfall Clash — Two-Player Fighting Game

[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/umkabuhok1-dot/fighting-game-20261129-entry/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/umkabuhok1-dot/fighting-game-20261129-entry/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![bounty](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

An original two-player fighting game that runs offline in a desktop browser
from its own static files — entry for the make.fun bounty
[best-two-player-fighting-game-20261129-1200](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
($100, 50 places paid).

Four original fighters brawl on a dusk rooftop: **Kira** (Ember Fist,
fireball), **Rook** (Stone Breaker, quake slam), **Vex** (Gale Dancer, wind
cutter) and **Nyx** (Umbral Shade, shadow rush). Best of three rounds, 60
second timer, health bars with delayed ghost damage, meter that charges a
unique special per fighter, blocking with chip damage, hitstop, screen shake,
hit sparks, floating damage numbers and combo callouts — plus synthesised
sound effects, no audio files.

## Controls (one keyboard, two players)

| | Move | Punch | Kick | Special | Block |
|---|---|---|---|---|---|
| **Player 1** | W A S D | F | G | H (50 meter) | S |
| **Player 2** | Arrow keys | , | . | / (50 meter) | ↓ |

Enter starts, P pauses, M mutes. Click works on the title and match-end
screens too.

## Play

Serve `game/` with any static server (`node serve.ts`, then
http://localhost:8080) and open `game/index.html`. No build step, no network
request: every script, image and sound is a file under `game/` or generated
at run time.

Screenshots are real renders of the game's own code, staged deterministically
with `?shot=start|play|special|end&seed=N` (see `shots.json`).
