# STARFALL 星環の残響

Play at https://nexacraft.pages.dev/starfall/

Three factions each have six authored chapters and an ending. Free missions remain available after completion. Prior saves retain ships, upgrades, credits and victories and start the new campaign at chapter one.

## Controls

- Walk or steer with WASD, arrow keys, or the on-screen stick.
- Hold the fire button or Space to shoot.
- Q launches a guided missile while an enemy is locked.
- R performs an evasive roll. Boss attacks are telegraphed before impact.
- Shift boosts. V changes perspective. E boards the fighter near the hangar.
- Target assistance can be toggled. Manual steering temporarily overrides it.
- The pause menu contains the exploration map and save retry control.

## Progress

Complete the highlighted story mission to unlock the next chapter. Free missions earn credits without advancing the story. Credits buy radar, engine and gun upgrades, plus railgun and ion-gun loadouts. Previously purchased weapons can be equipped without another charge.

## Validation

Node-based simulations exercised all eighteen chapters through their endings with active firing, guided missiles and timed evasion. Regression checks covered old-save migration, weapon purchase and re-equipping, free-mission progression, failure, retry, pause and local-save restoration.

These simulations do not validate iPad frame rate or real-account cloud synchronization. Those remain unverified. The game uses the existing NexaCraft Firebase account adapter and an isolated STARFALL save document.

## December 24 update

Flight settings now include sensitivity, vertical inversion, target assistance and three difficulty levels. Ships can be renamed, repainted and reconfigured from the upgrade shop. The logbook retains the most recent twelve mission results.

Cloud writes keep an account-scoped local pending snapshot until a successful upload. If a different pending snapshot remains on the next login, the player explicitly chooses cloud or pending local progress. Simulated failed writes, chosen restoration and successful retry were tested. This does not constitute real-account Firebase synchronization validation.

## Save-session isolation and browser verification (December 24)

Fixed stale progress being eligible for autosave during title/account/recovery screens. Saves are bound to the active guest or account session; choosing a pending cloud record clears the previous active pilot first. Failed local backup creation no longer claims progress was safely retained. Unreadable or structurally invalid guest saves stop at a recovery message without overwriting the original; legacy saves without the newer optional fields are still accepted.

Reproducible regression suite: `node starfall/tests/regression.mjs /absolute/path/to/three.module.mjs` with Three.js r160. It exercises all 18 chapters/endings and tests guest/cloud isolation, pending-record selection, failed writes, retries, local storage failure, invalid-save preservation and legacy parsing. DOM/renderer and Firebase calls are mocked.

Cloud Chrome verification on the Cloudflare public site confirmed the officer portrait, conversation box, carrier/interior/pilot rendering, conversation skip, pause/settings controls, and vertical-inversion setting surviving a real page reload. Walking input changed the hangar-distance display. This is a limited smoke test, not full movement, combat, mobile layout or performance validation.

Deployment: the GitHub Pages response exactly matched the updated index after commit 82bf1fc. Cloudflare still served the preceding build in the browser at verification; direct HTTP retrieval from the executor returned 403. Recheck Cloudflare propagation next run. No real Firebase account was created or used.

Next: verify the new save-session build on Cloudflare, exercise hangar registration/boarding/launch and actual battle controls in the browser, inspect mobile layouts and frame rate, and validate authenticated save/restore when an authorized account is available. Completion criteria remain unmet; continue development.

## Input reliability follow-up (December 24)

Joystick and held action/boost buttons now retain their initiating pointer until release or cancellation. Extra fingers cannot steal control or clear another finger's input. Explicit pointer-up/cancel handling prevents held movement/fire from relying solely on capture-loss delivery. Gameplay keys prevent browser default scrolling or activation of a previously focused button.

Regression suite passed all 18 chapters plus pointer ownership, cancellation, Space default prevention, walking to the hangar and naming/registering a ship. These are simulated event-handler checks, not real-device touch validation.

Additional live-browser checks were blocked before execution because automatic approval review could not complete at the usage limit. No alternative browser route was used. Full browser combat/boarding, mobile performance, deployment propagation of this input fix and real Firebase restoration remain unverified; the game is not declared complete.
