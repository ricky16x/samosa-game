# The Great Samosa Run 🛵

An arcade game set in Delhi, drawn in the style of hand-painted street signs. Dodge autos, cows, buses and baraats, grab samosas and chai, and deliver while your box is still hot.

## How it plays
- Endless three-lane run from Uttam Nagar to India Gate, then overtime. It gets faster as you score.
- The heat bar is your life. It cools all the time and drops when you crash. Chai and deliveries warm it up.
- Pickups sit in glowing rings. Anything without a ring is a hazard.
- Traffic is checked before it appears, so there is always a way through.
- The first run is a short guided ride. Replay it from How to play.
- Missions pay samosas, which buy rides in the garage.

## Controls
| | Touch | Keyboard |
|---|---|---|
| Change lane | Swipe, or tap a side | ← → or A D |
| Boost | Hold Boost | Hold Space, ↑ or W |
| Honk (moves cows and rickshaws) | Tap Honk | H |
| Brake | Hold a finger low on the road | Hold ↓ or S |
| Pause | Pause button | P or Esc |
| Sound effects | Pause menu | M |

## Files
- `index.html`: screens and HUD
- `src/game.ts`: rules, drawing, input
- `src/data.ts`: districts, rides, missions, traffic, and the types they use
- `src/sprites.ts`: all in-game vector art, drawn in code
- `src/audio.ts`: music and sound effects, generated in the browser
- `src/storage.ts`: saved scores and settings
- `src/style.css`: the look
- `public/assets/`: title and results artwork, fonts
- `api/score.go`: leaderboard function

TypeScript, built with Vite. There is no framework, and nothing is loaded at runtime except the game itself.

## Run locally
```bash
npm install
npm run dev
```

`npm run build` type-checks and writes the finished site to `dist/`. Serve that with `npm run preview` or `go run ./local.go`. The leaderboard function only runs on Vercel. Without it, Ranks shows the best runs on your device.

## Deploy to Vercel
1. Push this folder to GitHub and import the repository in Vercel.
2. Use the project root as the root directory. `vercel.json` sets the build command and output folder.
3. Optional: to share one leaderboard between all players, connect a Redis (Upstash) store so that `KV_REST_API_URL` and `KV_REST_API_TOKEN` are set.

## API
`GET /api/score` returns the top 10. `shared` is `false` when no store is connected.

`POST /api/score` checks a score and, when a store is connected, saves it:

```json
{"tag": "DEL", "score": 1250, "deliveries": 3}
```

Best score, samosas, rides and settings are stored in the player's browser.
