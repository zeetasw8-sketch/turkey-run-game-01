# Gobble Run — a turkey escape game

Thanksgiving is coming. You are the turkey. The farmer wants you for dinner. RUN.

## How it plays

- **WASD / Arrow keys** — run. **Space** — dash (a dash through the farmer leaves him
  staggered and confused). **P** — pause. **M** — mute.
- The farmer **searches** the farm, **chases** when he spots you, and **corners** you by
  cutting you off. Hay bales block his sight — hide behind one and he loses you.
- **Carving knives** fly in from the edges (watch for the red `!` warning at the edge).
  **Corn** is worth 10 points, golden corn 50. Dodging a knife is 5, dashing through the
  farmer is 25.
- Reach the **FOREST GATE** on the right to clear the stage. Three stages, each harder:
  **Farmyard**, then **Barn** (faster farmer), then **Kitchen** (the hot oven builds a
  heat ring — step away before it fills, or you burn).
- 3 lives. Caught by the farmer, hit by a knife, or burned by the oven costs one life.
  Clear all three stages and you **ESCAPE**.

## Sound

All sound is synthesized with Web Audio (gobble, corn chirp, dash whoosh, warning,
stage fanfare) — no audio files, nothing over the network.

## Files

- `game/index.html` — the page (canvas + status line).
- `game/src/config.js` — every tuning number and colour.
- `game/src/input.js` — keyboard + pointer (steering vector, one-shot actions).
- `game/src/audio.js` — synthesized sounds.
- `game/src/world.js` — the rules: turkey, farmer AI, knives, corn, oven, gate.
- `game/src/render.js` — all drawing (original autumn-farm art, HUD, screens).
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|play|end`).
- `game/src/random.js` — seeded random.
- `game/src/main.js` — boot, fixed-step loop, screen flow.

## Run it

```
node serve.ts
# open http://localhost:8080
```

Screenshots: `?shot=start&seed=1`, `?shot=play&seed=1`, `?shot=end&seed=1`.
