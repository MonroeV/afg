# Splitting up main.js, a little at a time

`public/js/main.js` is 9,220 lines (v1.70). The aim is about 1,500: starting up, and the frame
loop calling everything else. The rest moves into files of its own in `public/js/main/`. Nothing
should look or play any differently.

**One step goes along with each change the owner asks for**, until every box is ticked. If
something breaks, there's only one small move to suspect, and one commit to undo.

## Each time (for Claude)

1. **Do what the owner asked first**, checked, committed and pushed as its own version.
2. **Then do the next unticked step**, as a separate commit with its own version:
   `vX.YY: main.js split, step N: what moved`. One step only, even if it's tiny.
3. **Move, don't improve.** Same code, same comments. No renaming, tidying or fixing on the way. A
   bug noticed while moving is told to the owner, not fixed in the same commit.
4. **Check:** `tools/lint.sh`, `node tools/check.mjs` and `node tools/smoke.cjs` all have to pass.
   If they don't and it isn't quickly put right, throw the step away and say so.
5. **Tick the box**, with the version and main.js's new length. In the README, a line in the file
   map for each new file is enough (no feature note: players see nothing).
6. **Tell the owner** in a line or two: what moved, and what to try in the game (last column).

**Don't do a step when:**
- the owner only asked a question, or said to skip it;
- the owner is reporting something broken. Fix that first. If the last step might be the cause,
  undo it (`git revert`) and untick it before anything else;
- the change just made was in the same code as the next step. Take the one after, so the two can't
  be confused.

A step that turns out bigger than about 300 moved lines is split into `a` and `b`.

## How a piece moves

- **Never import `main.js` from another file.** It would go round in a circle, and things would be
  used before they exist.
- **Shared things go through one object, `g`** (`public/js/main/g.js`, made in step 3). About 130
  `let` variables (`hit`, `myCar`, `inGame`, `player`…) are used all over main.js, and an imported
  variable can't be changed by the file importing it. So main.js lends them to `g` with a getter
  and a setter, and keeps using the plain names itself:
  ```js
  Object.defineProperties(g, { hit: { get: () => hit, set: v => { hit = v; } } });
  ```
  The moved code says `g.hit`. Functions still in main.js are lent the same way
  (`Object.assign(g, { updateOverlays })`). Lend only what the step needs.
- **What the piece owns moves with it.** If others use it too, it lives on `g` as a plain value.
  Functions others call are exported, and imported where they're needed.
- **Anything that runs straight away** (`addEventListener`, `scene.add`, `new …`) goes into an
  exported `startX()`, called from the very spot in main.js where the code used to be. Imported
  files run before main.js does, so otherwise the order changes. This matters most for the three
  `keydown` listeners on `window`. (`net.on` keeps one handler per message, so its order doesn't
  matter.)
- **No new objects every frame**, as always: read `g.player` once at the top of a busy function.
- Section names below are the `// ---------- Name ----------` lines in main.js. Some sections hold
  more than their name says (Slides has `interact` and `placeBlock` in it), so go by the functions.

## The steps

### A. A safety net first
| Done | Step | What | Try in the game |
|---|---|---|---|
| [x] v1.72 | 1 | `tools/smoke.cjs` plays more: place and break a block, get in a car and out, open and close the main menus. Today it only walks forward, so it would miss most mistakes | Nothing: tools only |
| [x] v1.73 | 2 | `tools/split-map.mjs`: for a section, lists what it uses, changes and runs straight away. Also checks that every `g.name` used has been lent (ESLint can't see that); `tools/lint.sh` runs that check | Nothing: tools only |

### B. Small pieces that stand alone
| Done | Step | What | Try in the game |
|---|---|---|---|
| [x] v1.74, 9,199 lines | 3 | `g.js`, and the first move: Races | A race, start to finish line |
| [x] v1.75, 9,143 lines | 4 | Bubbles; Photos | Blow bubbles, take a photo, hide the HUD (H) |
| [x] v1.76, 9,101 lines | 5 | Music blocks | Play and change a note |
| [x] v1.77, 9,027 lines | 6 | Snow (falling snow, powder, hot tubs) | Go up north; a hot tub |
| [x] v1.79, 8,917 lines | 7 | Things flying through the air; Snow day | Water balloon, snowball, sled |
| [x] v1.82, 8,825 lines | 8 | Railings; Ladders | Put up a railing and a ladder |
| [x] v1.84, 8,718 lines | 9 | Paint; Gear | Paint a block and one side; put on skis |
| [ ] | 10 | Elevators; Bodyguards' guest list | Ride an elevator; open the guest list |
| [ ] | 11 | Fishing (up to `updateFishing`) | Catch a fish |
| [ ] | 12 | The rest of Fishing (beds, pictures, teddy); Furniture | Sit on a chair, hang a picture, place a bed |
| [ ] | 13 | Builder wands | Fill, copy, paste, undo (Z) |
| [ ] | 14 | Coins; Holidays | Pick up a coin |
| [ ] | 15 | Pizza delivery (and courier, mysteries) | Deliver a pizza |
| [ ] | 16 | Land claims | Claim land, build on it, unclaim it |
| [ ] | 17 | Teleporters | Walk through one, with a pet |
| [ ] | 18 | Helicopter downwash; The live camera | Hover low; watch the TV news |
| [ ] | 19 | The ski lift; Swings, zip lines, balloons and hoops | Ride the lift, a swing and a zip line |

### C. Menus and people
| Done | Step | What | Try in the game |
|---|---|---|---|
| [ ] | 20 | Yes or no?; Signs; Chat (has key listeners: keep the order) | Write a sign, chat, answer a question with Enter and Esc |
| [ ] | 21 | Secret cheat codes | Fly code on and off |
| [ ] | 22 | Your pet's menu; Builder Bea's cards; Coach Kai's games | Pet tricks; a game of tag |
| [ ] | 23 | Residents' quests; Your family; Clubs and badges | Family menu, badge book |
| [ ] | 24 | Bodyguards: asking to come in (and `petThePet`) | Visit guarded land; pet your pet |
| [ ] | 25 | Emotes and fun | Wave, honk, dump truck |
| [ ] | 26 | Owning a vehicle | My vehicles, find one, throw the ball |
| [ ] | 27 | Blueprints (`blueprintSpot`, `updateBlueprint`, `useBlueprint` only) | Build from a blueprint |

### D. Vehicles and getting about
| Done | Step | What | Try in the game |
|---|---|---|---|
| [ ] | 28 | Gas and the car wash (not the reconnecting code in it) | Fill up, wash a car |
| [ ] | 29 | Sleeping in a camper van; Inside the RV | Go in the RV, sleep, come out |
| [ ] | 30 | The Chinook's panel and driving into it | Load a car into the Chinook |
| [ ] | 31 | The Chinook's rope; getting hurt (to `updateHurt`) | Go down and up the rope; a big fall |
| [ ] | 32 | Getting out, pushing, damage, repairs (the rest of that section) | Get out, crash, fix it |
| [ ] | 33 | Vehicles (getting in) | Drive, and ride as a passenger |
| [ ] | 34 | Little scripted moves | Respawn; leave and come back to the same spot |
| [ ] | 35 | Special structures | Trampoline, cannon, sleep in a bed |
| [ ] | 36 | Superpowers: web, teleport, warp, cape | Each power once |
| [ ] | 37 | The rest of Superpowers: tacos, church, shop, fireworks, piano | Open the shop, play the piano |

### E. Building and controls
| Done | Step | What | Try in the game |
|---|---|---|---|
| [ ] | 38 | Building | Break blocks, open a door, dig and fill a hole |
| [ ] | 39 | Slides (sliding only); `placeBlock`, `placeOnFloor`, `placeUnder` | Go down a slide, place all sorts of blocks |
| [ ] | 40 | `useItem` and `interact` | Use a dozen different things (E) |
| [ ] | 41 | Pointer lock and overlays | Open and close every menu; Esc |
| [ ] | 42 | Input: keys and mouse (keep the listener order) | Every key you use; Little Kid Mode |
| [ ] | 43 | Phone controls | Play on a phone or tablet |
| [ ] | 44 | Camera | All three views, on foot and driving |

### F. Connecting and starting
| Done | Step | What | Try in the game |
|---|---|---|---|
| [ ] | 45 | Server messages about people, pets and chat | Two players together |
| [ ] | 46 | Server messages about blocks and vehicles | Two players building and driving |
| [ ] | 47 | Server messages about the town, weather and events | Weather, Fun Land, the train |
| [ ] | 48 | Losing the connection and getting it back; Idle | Restart the server while playing |
| [ ] | 49 | Joining and leaving (`startGame`, `putUpWorld`, `playSolo`…) | Join, leave, single player, a saved character |
| [ ] | 50 | Saved settings; Renderer, scene and sky | Change quality and volume, reload |
| [ ] | 51 | `load()`, cut into a few functions | A fresh page load |

### G. The frame loop (770 lines in one function)
Each of these cuts a run of lines out of `frame()` into a named function called from the same place, in the same order.

| Done | Step | What | Try in the game |
|---|---|---|---|
| [ ] | 52 | You: keys, moving, driving, aiming | Walk, drive, fly |
| [ ] | 53 | The town: people, animals, rides, events | Walk round town |
| [ ] | 54 | Other players, passengers and vehicle sounds | Two players, one driving the other |
| [ ] | 55 | Drawing: view distance, shadows, reflections, TV news (run `tools/perf-check.cjs` before and after: same draw calls) | Night, mirrors, the airliner |

### H. Finishing
| Done | Step | What | Try in the game |
|---|---|---|---|
| [ ] | 56 | Variables only lent to `g` become plain values on it, 30 or so at a time (`a`, `b`, `c`…) | A bit of everything |
| [ ] | 57 | Update the file maps in README and CLAUDE.md, take the split rule out of CLAUDE.md, delete this file | Nothing |

## Notes
(Anything a later step needs to know: surprises, steps undone and why.)
- `node tools/split-map.mjs "Section name"` says what a section needs, changes and runs straight away.
- Some functions in main.js have a local variable called `g` (a canvas or a shape). If one of them
  needs the shared `g` after moving, rename the local one: that's the one renaming allowed.
- `tools/smoke.cjs` has to wait for the menu to go before it does anything: until then, joining puts
  the player back at the start.
