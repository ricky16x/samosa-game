# The Great Samosa Run 🛵

A pixel-art arcade game set in Delhi. Dodge autos, cows, buses and baraats, grab samosas and chai, and deliver while your box is still hot.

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
- `index.html`, `style.css`: screens and HUD
- `game.js`: rules, drawing, input
- `sprites.js`: all in-game pixel art, drawn in code
- `audio.js`: music and sound effects, generated in the browser
- `api/score.go`: leaderboard function
- `assets/`: title and results artwork, fonts

There is no framework and no build step.

## Run locally
```bash
go run ./local.go
```

Or use any static file server, for example `python3 -m http.server 8080`. Then open http://localhost:8080. The leaderboard function only runs on Vercel. Without it, Ranks shows the best runs on your device.

## Deploy to Vercel
1. Push this folder to GitHub and import the repository in Vercel.
2. Use the project root as the root directory. No build command is needed.
3. Optional: to share one leaderboard between all players, connect a Redis (Upstash) store so that `KV_REST_API_URL` and `KV_REST_API_TOKEN` are set.

## API
`GET /api/score` returns the top 10. `shared` is `false` when no store is connected.

`POST /api/score` checks a score and, when a store is connected, saves it:

```json
{"tag": "DEL", "score": 1250, "deliveries": 3}
```

Best score, samosas, rides and settings are stored in the player's browser.
