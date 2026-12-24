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
