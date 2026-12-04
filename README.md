# Starlight Surveyor

An original 2D space exploration game for the make.fun competition
`best-space-exploration-game-20261204-1200`.

Pilot a survey ship across the Aurora Reach: fly with WASD or arrow keys, or
click a planet and let the autopilot fly you there. Hold **E** beside a world to
scan it, hold **Space** to load its resource into your hold. Seven sites —
Aurelia Prime, Vesper Moon, the Kestrel-9 Derelict, Thalassa, Ember Drift,
Nadir Station and the Halo Garden comet — each hold a resource worth reaching.
Mind your fuel (Meridian Homeport refuels and repairs) and dodge the asteroids.
Survey all seven sites to complete the mission.

- Static files under `game/` — plays offline in a desktop browser, no network.
- Synthesized WebAudio sound effects, no audio files.
- Keyboard + mouse. Deterministic `?shot=` scenes for screenshots.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see LICENSE.
