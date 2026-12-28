# Shuttle Grounds

An original 3D badminton island campus with a stadium, outdoor training courts, an eight-lane running track, a fenced gate, private dormitory rooms, vending machines, landscaping, and customizable stylized avatars.

## Play

Install dependencies with `npm install`, then run `npm start`.
Open [the game](http://localhost:3000/) in a browser with WebGL 2.
For friends on the same network, open the host computer's LAN address on port 3000 and enter the six-character room code.
For friends on other networks, the Node.js server needs to be deployed to a reachable host that supports WebSockets.

## Controls

| Action | Computer | Touchscreen | Keypad |
|---|---|---|---|
| Move | WASD | Joystick | Arrows or 2/4/6/8 |
| Look | Mouse | Drag view | 1/3 |
| Jump | Space | Jump | 0 |
| Fast walk | Caps Lock | Fast | Fast button |
| Sprint | Shift | Sprint | 7 |
| Swing | Left click | Hit | Enter or 5 |
| Charged smash | V after three hits | Smash | Smash button |
| Rest in own bed | L | Rest | Rest button |
| Use vending machine | E | Vending | Vending button |
| Select inventory slot | 1–5 | Tap a slot | Tap a slot |
| Drop credit card | G | Drop card | Drop card |

During a match, W moves toward the net and S moves away from it; A and D move left and right relative to the court view.
Foldable touchscreens and compact layouts are supported, while keypad devices require a browser capable of WebGL 2.

## Qualification and multiplayer

Win ten full matches against Coach Morgan or in friendly matches against human players to unlock stadium competitions and finals.
Create a room and share its code to play singles or doubles, with up to two players per team.
Qualified rooms can fill team slots with NPCs in competitions and finals.
Progress and avatar selections are saved in the local browser, and rooms are held in memory by the game server.
Each player has a percentage-based energy meter that drains while moving, sprinting, jumping, swinging, racing, or tackling the obstacle course.
Energy recovers by three percentage points every ten seconds, and exhaustion limits movement to slow walking until recovery.
An occupied dorm bed restores the assigned owner's stamina after four seconds of rest, and vending snacks or drinks restore 40% energy each.
Track races assign each player a fixed lane and lock movement to that lane until the lap ends.
The original background music, racket hit, and spoken rally feedback have independent music and effects toggles.
The practice coach supports configurable short or full matches, and NPC opponents can miss returns.
Vending machines show numbered products and a keypad, and purchases require the credit card to be in the five-slot inventory.
Purchases are stored until the player selects an item and uses it, which triggers eating or drinking and restores up to 40% energy even when the player begins at full stamina.
The racket permanently occupies slot one and can be equipped or unequipped.
Players can drop their credit card and reclaim it nearby.
Players can adopt cats or dogs, choose a breed and coat color, and pet, call, carry or put down their own companion.
Stadium spectators enter only when a competition or finals begins, take their seats and cheer the player's team on successful points.

## Badminton

The game uses the agreed 21-point best-of-three format, deuce, the 30-point cap, service rotations, regulation-proportion courts, intervals, and change of ends, based on the [BWF Laws of Badminton](https://badminton.dk/wp-content/uploads/2024/12/Section-4.1-Laws-of-Badminton-12-December-2024-V5.0-.pdf).
Racket contact and shuttle flight use a simplified arcade simulation.

Run `npm test` for the scoring, service, NPC, qualification, and movement checks.

The three-lane parkour course beside the track times each player over a 198-unit return route with ten hurdles, eight jumping gaps, individual vertical ropes, elevated platforms and a descent to the finish.
Falling restarts a solo run or disqualifies a player from the current friendly competition.
Dorms contain pet beds and animated planted goldfish aquariums.

Scroll to zoom in or enter first-person view.
Use C for an energy-intensive dash.
The adventure playground beside Dorm 1 has ladder and rope climbs (E, then W), three connected elevated slides (F at the entrance), monkey bars, a swing and a merry-go-round (E, then W).
Space exits rides or seats.
Practice supports singles and doubles with NPC partners.
