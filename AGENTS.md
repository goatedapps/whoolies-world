# Shuttle Grounds

- Run the game with `npm start` and run the badminton rules checks with `npm test`.
- The browser renders the original Three.js campus in `public/world.js` and handles controls and solo play in `public/game.js`.
- `server.js` manages WebSocket rooms, teams, NPCs, competitions, races, shared ride seats and exclusive ship ownership.
- Keep scoring, service, AI, and shuttle simulation in `public/match.js` so solo and multiplayer use the same rules.
- Competitions and finals require ten qualifying match wins from coach practice or friendly human-player matches; NPC team slots are available in qualified competitions.
- Preserve the agreed keyboard, pointer, and touchscreen controls.
- `public/campus.js` defines island boundaries, stadium wall spans, gate access, dedicated dorms, vending locations, seating coordinates, shared collisions, and energy recovery; `public/playground.js` defines shared slide, climbing and ride poses; keep rendered equipment and collision boundaries aligned with that shared layout.
- `public/race.js` and `public/obstacles.js` define fixed competition lanes and shared solo NPC race simulation.
- `public/audio.js` plays generated music and deduplicated match audio events, including racket hits and rally feedback.
- `public/inventory.js` owns the five-slot inventory, permanent racket, daily allowance, vending prices, dorm fridge drinks, credit-card purchase requirement and pickup/drop rules; multiplayer purchases and fridge collections are confirmed by the server.
- `public/slime.js` handles reusable slime close-up gestures, reset and short interaction sounds on pointer input.
- `public/collision.js` shares solid-object collision between client and server.
- GitHub Pages builds static assets using `npm run build:pages`, while Render runs the WebSocket server; keep browser asset paths relative and the multiplayer endpoint configurable.
