# Burnedin

A tyre rolling game. Early prototype stage.

## Workstreams

- **Core / Gameplay**: physics, controls, game loop, architecture
- **UI / UX**: menus, HUD, screens
- **Art**: template/reference pixel art polished into game art, plus particle effects
- **Audio / SFX**: sound effects and music
- **Content / Levels**: added if the game needs real level design

## Run it

Needs Node 20.19+ (22 recommended) and pnpm (`npm i -g pnpm`).

```powershell
pnpm install
pnpm dev
```

`pnpm dev` serves on the local network. The terminal prints a banner with the **phone URL** (for example `http://192.168.1.23:5173/`). Open it in Chrome on a phone on the same Wi-Fi, turn the phone sideways, and tap the fullscreen button. If the phone cannot connect, allow Node.js through Windows Firewall for private networks. On this computer it is also at `http://localhost:5173/`.

Other commands:

| Command | What it does |
| --- | --- |
| `pnpm test` | Sim purity check (ADR 0001) plus the Vitest suites in `packages/sim` and `apps/web` (camera math) |
| `pnpm lint` | ESLint (TypeScript rules, plus bans on browser globals and nondeterminism in `packages/sim`) |
| `pnpm typecheck` | TypeScript check of every package |
| `pnpm build` | Type-checks and builds the static site to `apps/web/dist` |
| `pnpm preview` | Serves the production build locally (port 4173, also on the LAN) |

## Layout

- `packages/sim`: the game rules as pure TypeScript (no rendering engine, DOM, timers or network). Fixed 60 Hz step, deterministic for the same inputs. All handling numbers live in one typed `StatProfile` (`src/config.ts`), which can be attached to a Tyre or a Character.
- `apps/web`: Three.js + Vite (ADR 0002). It reads input, feeds it to the sim, and draws the interpolated sim state with a chase camera. Input and HUD are plain DOM over the canvas; the HUD shows the Circuit Race (Lap n/N, Lap clock, best Lap, Checkpoint toasts) and a finish screen with "Race again" (R also restarts), and Checkpoint gates are drawn in the world. Module map: [docs/workstreams/web.md](docs/workstreams/web.md).

Where to tweak things: see [docs/tuning.md](docs/tuning.md).

## Greybox controls

The game is greybox: plain materials, a placeholder kid sprite. The camera is a chase camera behind the Racer; its distance, height, field of view, look-ahead and smoothing are sliders at the top of the tuning panel. In `pnpm dev` a small readout at the bottom shows FPS, draw calls and triangles.

| Action | Keyboard | Touch (landscape) |
| --- | --- | --- |
| Steer | A / D or arrow keys | Slide a finger on the left pad (tap an end for full lock) |
| Push (manual mode) | W / Up, tap on the beat (Auto mode: not needed) | PUSH button |
| Boost (hold, spends the Boost meter) | Space (hold) | BOOST button |
| Fix a Wobble | Shift / Down / S | FIX button (flashes red during a Wobble) |
| Pause / resume | Esc or P | Pause button (top-right corner); also pauses when the tab or app loses focus |
| Settings (Push mode Auto / Manual, frame rate, effects, mini map, FPS meter, reduced motion) | via the pause menu | Gear button, or Settings in the pause menu |
| Restart | R | Restart race in the pause menu |
| Tuning panel (dev builds) | T | Wrench button |

Fill the Boost meter with clean corners, near misses and Wobbles you corrected. Boost makes a Wobble more likely. The kid runs beside the Tyre; if the Wobble gets away from you the Tyre falls, the kid fetches it (Recovering) and sets it rolling again.

The tuning panel has a slider for every tunable. **Copy values** puts the current numbers on the clipboard as JSON (on a phone over plain `http://` it shows a text box to copy from instead). Values and toggles are remembered in the browser; **Defaults** resets the sliders.

## Deploy (Cloudflare Pages)

Connect this repository to Cloudflare Pages yourself, with:

- Framework preset: none
- Build command: `pnpm install && pnpm build`
- Build output directory: `apps/web/dist`
- Root directory: `/` (repository root)
- Environment variable: `NODE_VERSION` = `22`

Nothing in the repo is tied to a Cloudflare account.

