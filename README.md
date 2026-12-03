[![best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000) [![rank](https://make.fun/badge/best-racing-game-20261202-2000/zhukaichen007/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000) [![reward](https://make.fun/badge/best-racing-game-20261202-2000/zhukaichen007/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Emberline Circuit — Sunset Grand Prix

An original top-down racing game. Four cars line up on the Emberline
Circuit, a sunset desert loop with a long main straight, a fast sweeper, a
tight hairpin and an S-bend. Three laps, first over the line wins — and the
field stays close the whole way.

- **Pick your car:** Vesper (top speed, loose in the hairpin), Comet
  (balanced), or Aurora (grip — brake late, carry speed). Each one drives
  differently, and so does each rival.
- **Corners reward braking early:** the hairpin punishes anyone who arrives
  too fast, the grass drags, and the wall scrapes paint. The AI brakes for
  the bends it can see coming, and a rubber band keeps the field bunched.
- **Boost pads:** two green chevron strips — one on the main straight, one
  out of the hairpin — fire a burst of speed once per pass.
- **Feel:** countdown lights with beeps, drift smoke, dust on the grass,
  sparks on a scrape, speed lines at the edges, a synth engine hum that
  rises with speed, and a live minimap.
- **Complete race:** lap counter, position, speedometer, best and last lap
  times, wrong-way warning, and a results table with every finisher's time.

## How to run it

Serve `game/` with any static HTTP server and open `game/index.html`
in desktop Chrome.

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

## Controls

| Input | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| Hold mouse | Steer toward the cursor and accelerate |
| 1 / 2 / 3 or click | Pick a car on the title screen |
| Space | Start the race, race again after the flag |
| P / Esc | Pause |
| M | Mute |
| R | Race again from the results |
