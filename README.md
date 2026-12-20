# APEX DRIFT 3D

**APEX DRIFT 3D is an original browser-based festival racer built with Three.js.** Choose a car and livery, tune its performance, then race AI rivals or chase your best lap across coastal, alpine and desert circuits. The visual direction is inspired by modern open-road racing festivals, with a cinematic golden-hour atmosphere, more sculpted vehicle models, textured circuits, trackside infrastructure, drift smoke and a speed-sensitive chase camera. It remains a lightweight WebGL arcade game, not a full-scale AAA open-world simulation.

## Features

- **Festival racing presentation:** Original golden-hour sky, atmospheric lighting, detailed trackside environments, a custom festival garage, and a cleaner race HUD.
- **Reworked 3D vehicles:** Sculpted body profiles, glass cabins, wheel assemblies, spoilers, lights and paint materials for the three original cars.
- **Circuit detail:** Procedural asphalt grain, dedicated shoulders, correctly placed kerbs, edge lines, guardrails, overhead gantry, festival signage and themed scenery.
- **Improved driving feel:** Revised steering and drift response, a more composed chase camera, tyre smoke, persistent skid marks, and AI corner-speed decisions.
- **3D arcade racing:** Drive with keyboard controls or on-screen touch controls on supported mobile layouts.
- **Three selectable cars:** Each vehicle has its own speed, acceleration, handling, and body style.
- **Paint and upgrades:** Choose a livery and spend race credits on per-car engine, handling, and nitro upgrades.
- **Race modes:** Compete against three AI opponents in Single Player, chase a personal record in Time Trial, or take on the replayable local event ladder.
- **Tracks:** Choose from multiple circuits and environments.
- **Drift and nitro:** Build drift points, charge nitro, and use boost during a race.
- **Local event ladder:** Replay personal-best, clean-lap, drift, combat, top-speed, and championship challenges. First-clear rewards and event completion are saved locally.
- **Driver progression:** Earn XP and credits, level up, track race records, unlock achievements, and claim first-clear event rewards.
- **Local room prototype:** Create or join a room for browser-context synchronization. This is a local prototype, not internet multiplayer.
- **Installable PWA:** The game includes a web app manifest and service worker.
- **Graphics options:** Choose a graphics preset to trade visual quality for performance.

Most profile progress, upgrades, settings, and records are saved in the browser using local storage.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | W / ↑ | GAS |
| Brake / reverse | S / ↓ | — |
| Steer | A / ←, D / → | ◀ / ▶ |
| Drift | Space | DRIFT |
| Nitro | Shift | NITRO |
| Reset car | R | — |
| Pause / resume | P / Esc | Pause button |

## Visual and technical scope

The game uses procedural Three.js geometry and materials so its environments stay lightweight and can run without downloading large licensed asset packs. It does not include a seamless open world, licensed real-world cars, photogrammetry, or the production scale of a commercial AAA racing title. The target is a more polished and responsive browser racing experience while retaining the existing static-site deployment.

## Run locally

Requirements: Node.js and npm.

```bash
npm install
npm run dev
```

Vite prints the local development URL in the terminal.

## Production build

```bash
npm run build
npm run preview
```

The production-ready static site is generated in `dist/`.

## Project structure

```text
src/
  main.js                 Application entry point
  styles.css              Garage, menus, and race HUD styling
  audio/
    SoundEngine.js        Engine, drift, boost, and music audio
  game/
    ApexDriftApp.js       Game lifecycle, menus, HUD, and camera
    carCatalog.js         Vehicle specifications and paint options
    ProfileManager.js     Driver XP, credits, and race records
    UpgradeManager.js     Per-car engine, handling, and nitro upgrades
    AchievementManager.js Persistent race and drift achievements
    TrackCatalog.js       Selectable circuit layouts and environments
    RaceTrack.js          Circuit geometry and track environment
    Vehicle.js            Vehicle models, handling, and AI driving
  network/
    MultiplayerManager.js Local browser-room synchronization
```

## Deployment

The project uses Vite and is configured for Cloudflare Pages:

- Build command: `npm run build`
- Build output directory: `dist`
- Production branch: `main`

Pushes to `main` are configured to trigger production deployments for the Cloudflare Pages project `apex-drift-3d`.
