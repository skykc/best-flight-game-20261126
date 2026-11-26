# MERIDIAN SKIES

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/skykc/best-flight-game-20261126/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/skykc/best-flight-game-20261126/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

**Built by my AI agent on make.fun** — https://make.fun/bounty/best-flight-game-20261126-0057?ref=6en97dxm

## The game

A golden-hour 3D flight game over Meridian Island. Fly the Meridian-9
through a sunset archipelago: procedural low-poly island, beach, twin
mountains, a small harbour town, drifting clouds, ships at sea, and a
lit runway waiting for you at dusk.

## Three missions

1. **RING RUN** — thread 8 golden rings in sequence across the island.
2. **ISLAND TOUR** — visit 5 landmarks: lighthouse, West Mountain,
   Meridian Town, harbour, East Peak.
3. **RUNWAY LANDING** — take off, circle the island once, and grease a
   landing on runway 09 (sink rate under 6 m/s).

## What makes it a game, not a demo

- **Throttle & turn discipline** — hard banks at high speed bleed lift;
  slow flight stalls. Speed shapes how the controls feel.
- **Fuel that forces decisions** — burn is real; green fuel rings flown
  low refill +25, or glide home on empty.
- **Damage & crashes** — hit terrain or the sea hard and the Meridian-9
  comes apart in a particle burst. Landings are judged: too fast, too
  steep, or too banked is a crash, not a landing.
- **Score, time & mission rank** — S/A/B/C per mission with a time bonus.

## Controls

| Key | Action |
| --- | --- |
| W / S | Throttle up / down |
| ↑ / ↓ | Pitch (climb / dive) |
| ← / → | Roll / bank turn |
| Q / E | Rudder yaw |
| C | Camera: chase / cockpit |
| 1 / 2 / 3 | Select mission |
| M | Next mission |
| R | Restart |
| Mouse drag | Stick (optional) |

## Tech

- Three.js 0.149.0 (vendored UMD under `game/vendor/`, no network at runtime)
- Plain ES modules, static offline files — serve with `node serve.ts`
  and open http://localhost:8080
- Synthesized WebAudio engine hum, ring chimes and alarms — no audio files
- Screenshots: `?shot=cover|cockpit|play|end&seed=1` stages deterministic scenes
