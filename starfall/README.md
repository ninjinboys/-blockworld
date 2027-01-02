# STARFALL 星環の残響

## 現在の母艦設計

母艦の現案は [三層構成06・改訂](design/README.md)。下層＝労働、中層＝中央広場・居住、上層＝後方の小型指揮塔。歩行検証ページは配置06の三層へ切替。本編は新案へ未移設。旧762室の配置04は撤回資料。


Play at https://nexacraft.pages.dev/starfall/

Three factions now each have 30 chapters and an ending. The first six remain faction-specific; the following 24 share a new campaign spine with faction-specific framing and debrief dialogue. Free missions remain available after completion. A roughly 50-hour main campaign is the development target, not the currently delivered or measured playtime. Saves retain ships, upgrades, credits and victories. Legacy saves without chapter checkpoints begin at chapter one; existing chapter/mission checkpoints remain intact.

## Controls

- WASD, arrow keys and the on-screen stick move without rotating the view. On deck, left/right strafes and up/down walks forward/backward relative to the view. In flight, the stick translates left/right/up/down while forward flight continues. Drag the scene to look/aim.
- Hold the fire button or Space to shoot.
- Q launches a guided missile while an enemy is locked.
- R performs an evasive roll. Boss attacks are telegraphed before impact.
- T cycles targets; Y slows time. H repairs, B activates the barrier, J fires a volley and G triggers a charged burst.
- Shift boosts. V changes perspective. E boards the fighter near the hangar.
- Target assistance can be toggled. Movement input and scene dragging temporarily override it.
- M opens the exploration map; Escape pauses. The pause menu also contains the map and save retry control.
- On deck, Shift runs; E interacts with nearby rooms, public-space guides or the boarding cradle. The carrier map includes a numbered room directory.

## Progress

Each chapter contains 4–6 missions. Complete every mission in the current chapter to unlock the next; a single mission advances only its checkpoint. Free missions earn credits without advancing the story. Credits buy radar, engine and gun upgrades, plus railgun and ion-gun loadouts. Previously purchased weapons can be equipped without another charge.

## Validation

The latest seeded Node simulation (7331) exercised all 405 mission checkpoints, 90 chapters and three faction endings with active firing, guided missiles and timed evasion. Regression checks covered old-save migration, weapon purchase and re-equipping, free-mission progression, failure, retry, pause and local-save restoration.

These simulations do not validate iPad frame rate or real-account cloud synchronization. Those remain unverified. The game now uses a STARFALL-only account adapter and named Firebase app, with a distinct internal login-address namespace and isolated user IDs. Firebase infrastructure/configuration is reused, but NexaCraft login sessions and account identities are not.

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

## Large-scale expansion: playable foundation (December 24)

- Expanded each faction from 6 to 30 chapters (90 faction/chapter combinations). Existing chapter progress is preserved. The new chapters cover erased citizens, relief convoys, war profiteering, obsolete autonomous orders and opening civilian routes. The added campaign spine is shared; genuinely divergent faction routes remain future work.
- Added a connected inhabited deck behind the hangar, with six walk-in facilities: workshop, operations, crew lounge, archive, personnel and observatory. Approach a facility and press E or the action button. The exploration map now follows the pilot.
- Added 18 purchasable modules across armor, propulsion, sensors, shields, cooling and missile warheads. One module per category; fitted parts consume frame-specific power capacity and add mass. Armor/shields, speed, radar range, rate of fire and missile damage affect combat. Purchased parts can be swapped without repurchasing.
- Added persistent service XP and nine ranks. These currently record progression; rank-gated commissions and officer responsibilities are not implemented.
- Added a persistent optional carrier-defense alert after 3–6 sorties. A pending alert survives saves and cannot stack. Defense success adds credits and service history without advancing the campaign.

Expanded Node regression passed all 90 chapter combinations through endings, six facility routes, module purchase/equip limits and stat effects, rank thresholds, raid scheduling/resolution and expanded-save restoration, together with previous save/input checks. This remains mocked DOM/Firebase testing. No new visual/performance/Firebase claim is made, and this expansion's live deployment has not been verified.

### 50-hour target and next development priorities

The current missions still take seconds to a few minutes; 30 chapters DO NOT constitute a 50-hour campaign. Do not mark this scope complete based on chapter count. Target a measured 40–60-hour first playthrough without forced waits or mandatory repetitive grinding.

Build distinct multi-stage sorties (reconnaissance, infiltration, rescue, convoy routing and retreat), faction-specific decisions with persistent consequences, companion recruitment/loyalty arcs and substantial authored carrier events. Add connected room activity, crew schedules and spatial collision/visual polish. Expand fitting with generators, hardpoints, active support systems and tradeoff-driven progression. Diversify alerts beyond the current escort-defense variant and make officer rank affect available responsibilities.

Measure actual campaign/session duration, difficulty and performance in authorized real-browser playtests; revisit reward inflation (current 30-chapter payout exceeds equipment costs), mission variety, pacing and faction divergence. Validate legacy saves at chapter 6 and endings at chapter 30, all room transitions and real cloud restoration. Preserve the existing cel-style portrait presentation and limit all changes to starfall/.

## Chapter structure correction

A chapter is no longer a single sortie. Each chapter now contains 4–6 separately launched missions, with briefing/debriefing between sorties and a final chapter-resolution mission. Each faction route contains 135 mandatory story missions across 30 chapters (405 faction/mission combinations). Mission sequences currently combine the existing six battle rule families; this is a progression correction, not a claim of 135 uniquely authored scenarios or 50 hours of play.

The sortie screen and logbook list completed/current/future missions in the chapter. The save stores `mission` alongside `chapter`. Success advances one mission; only the chapter's final success advances the chapter. Failure and free missions do not advance it. Old saves preserve completed chapters and start mission one of their current chapter. The ending is gated by the last mission of chapter 30.

Regression coverage now traverses every mission for all three factions and checks the chapter/stage indices after each result, final endings, mid-chapter save restoration, failure/retry and pre-expansion save migration. Browser/deployment verification remains outstanding. Next prioritize chapter-specific objectives, unique maps and narrative consequences rather than further inflating chapter count.

## Independent accounts and branch/support release (December 24)

STARFALL imports `starfall/cloud-account.js`, not the NexaCraft account adapter. It uses the named Firebase app `starfall`, the internal address domain `accounts.starfall.invalid`, and Firestore obtained from that same app instance. Registration, login and sign-out therefore operate on STARFALL's account identity and persisted session. A reused username does not reuse the NexaCraft user ID. No Firebase project, real user or credential was created during development. Server-side owner-only rules were read, not changed.

Old NexaCraft-linked STARFALL cloud records and account-scoped pending snapshots are left untouched. They are not automatically copied into a newly registered STARFALL account. The login screen explicitly explains this. A user-authorized migration flow for those legacy cloud records remains to be implemented; local guest progress remains compatible. Passwords still cannot be recovered by email because login addresses are internal identifiers.

`node starfall/tests/accounts.mjs` passed offline contracts for distinct address/UID/session, matching Firestore instance, NexaCraft sign-out isolation, canonical usernames, duplicate names, wrong passwords, signup profile-write recovery, concurrent initialization and refusal to restore a foreign session. These mocks are not Firebase integration verification.

Also included the previously prepared chapter 7/13/19 decisions (two routes each), persistent decision history and lounge support specialists: armor repair, shield restoration, or missile/evasion cooldown reset once per sortie. They are radio support, not independently simulated wingmen. Story base credits now divide a chapter's budget among its missions; existing balances are not reduced.

The seeded full regression run (7331) passed all 405 mission positions to the three endings, both routes at each crossroads, crew support, checkpoint migration, fitting, raids and storage/input checks. Pilots use affordable upgrades and can request repair support; focused crossroads fixtures use level-one upgrades. Initial-equipment survival is not guaranteed—an earlier random withdrawal test failed and another passed. Late-story pilots with no gun upgrade now see fitting/support guidance.

Current public deployment, expanded 3D rooms/mobile performance, and real-account signup/save/restore remain unverified. Do not declare completion or 50-hour playtime. Keep the independent account requirement in subsequent work.

## Carrier movement and facility return fixes (December 24)

Added actual inner walls and framed door openings to the six facilities, with simple workshop/archive cabinets, lounge benches and an operations table. Walking now follows connected floor regions with player clearance, furniture collision and substepped movement to prevent tunneling. Third-person camera distance shortens when the desired position crosses the room/hull bounds; this analytic check has not been visually validated.

Fixed the archive replay return path: replaying a chapter from the walk-in archive and closing the logbook now returns to the same physical room, while a logbook opened from the cockpit still returns to sortie selection.

Focused regression (`--branches-only`, seed 7331) passed all six doorway routes, closed wall approaches, console/hull collisions, camera bounds, archive replay navigation, plus branch/storage/equipment/input checks. Account contract tests also passed. The full 405-mission traversal was not repeated for this movement-only change; its prior result remains historical evidence. Portrait atlas and its display styles are unchanged.

Public propagation, real-browser rendering of the furnished rooms, camera behavior on devices and real Firebase restoration remain unverified. The earlier browser approval/usage restriction was not bypassed. Continue chapter-specific mission content and authorized visual verification; do not declare the game or 50-hour target complete.

## Authored opening operations (December 24)

Replaced the generic briefings/debriefings in each faction's first two chapters with 24 individual mission stories (existing slots, not 24 extra missions). The defense route investigates an empty lifeboat and inconsistent dates; the frontier route follows oxygen delivery and the commander's old unit; the observer route tests a future-dated letter and reversed time. Every opening chapter still requires four missions, preserving prior checkpoints.

Survey sorties now instantiate mission-specific positions and named evidence/measurement targets. Escort markers identify the relevant rescue, analysis, supply or recovery vessel. The report and recent records retain the actual mission title. Completed-chapter replay includes each mission's briefing and debrief rather than only the chapter summary. Free missions clear story context and retain generic objectives.

Validation passed: seeded full traversal (7331, all 405 mission positions through three endings) and focused assertions cover checkpoint counts, all 24 unique mission titles, target coordinates/names, escort context, free-mission isolation, complete archive replay and legacy record fallback. Account isolation contracts remain unchanged. These are Node simulations, not actual browser/Firebase verification.

Most later missions still reuse rule templates. Do not equate this narrative improvement with a finished 50-hour campaign. Next extend authored multi-stage objectives beyond the opening chapters and validate the target markers/dialogue layouts in an authorized browser. Public propagation, visual/performance checks and real cloud restore remain outstanding.

## Two-stage emergency operations and active-time record (December 24)

Three optional emergencies now have authored briefings, debriefings and two persistent stages: locate a drifting convoy then protect its rescue boat; intercept a vanguard then escort evacuated maintenance workers; reconnect named observation relays then eliminate the jamming squadron. Their objectives reuse the existing survey/interception/escort mechanics; this is not six new combat systems. Main chapters still require 4–6 missions independently of emergency progress.

Stage-one success saves a checkpoint. Failure and retreat preserve it. The additional 450 C and emergency completion count are awarded only after stage two; a report cannot settle a sortie twice. The next alert is scheduled 3–6 sorties after resolution, preventing an immediate alert following a long-pending operation. Legacy single-stage alerts remain completable without silently replacing them.

Personnel displays persistent approximate active time and combat time, excluding menus, pause and hidden-tab periods. It counts capped simulation deltas (maximum 0.1 seconds/frame), so severe frame stalls undercount; it is not a wall-clock playtest or proof of the 50-hour goal. Old saves start these counters at zero.

Public propagation, expanded-game browser visuals/performance and real Firebase save/restore remain unverified. Browser work remains blocked by the previously reported automatic approval-review usage limit; no alternative browser route was used. Dedicated account code and existing cloud records were not modified. The campaign is still unfinished: later chapters need substantially more authored objectives, character development and measured playtesting.

Validation: full seeded Node regression (7331) passed all 405 campaign mission positions and three endings, all three emergency chains through real simulated objective completion, failure/retry, checkpoint reload, legacy alert completion, no story advancement, duplicate-settlement rejection, post-resolution cooldown and active-time save/exclusion checks. Dedicated-account mock contracts also passed. These tests use mocked DOM/renderer/storage and do not establish actual browser or Firebase correctness.

## Crew conversations in the carrier (December 24)

The lounge now offers nine optional authored episodes: three each for Rio (a missing pilot's tool and repair responsibility), Mina (watch duty, limited shield allocation and shared responsibility), and Kai (restraint, identification and preparations for returning home). Every episode has two responses with individual outcomes. They open at campaign milestones, in order per character, through chapter 29. The episode selection screen hides unreached titles and explains unlock conditions. Conversations are presented as the commander's lounge records using the existing portrait atlas and dialogue renderer; no new character portrait or display method replaces the current art.

Choices persist in `crewLog`, remain replayable and never award coins/XP or advance a main mission. Deferring a response leaves the episode unread. Skipping introductory dialogue moves to its choice; choosing commits the outcome before the closing scene, so interruption cannot lose the selected answer. Old saves start with no read flags; malformed flags are filtered. Support assignment and battle effects remain independent of these optional conversations.

Focused Node regressions passed nine episodes with both outcomes for all three factions, chapter/prior-episode gates, defer/replay, portrait markup/captions, return to the lounge/deck, saved choices and economy/campaign isolation. Existing movement, branch, incident, storage and dedicated-account mock tests passed. These remain simulated DOM/storage tests. Actual browser typography, mobile layout, performance, public propagation and real Firebase restoration remain unverified; the previously reported browser approval-review usage limit was not bypassed. The 50-hour campaign goal remains unmet. Next priorities are authored later-chapter mission objectives and connecting crew decisions to substantive campaign scenes without locking existing saves out of progress.

Full regression also passed with seed 7331: all 405 main-mission positions across 90 faction chapters through all three endings, followed by the focused assertions above. Dedicated `cloud-account.js` was unchanged.

## Named equipment loadouts (December 24)

The workshop now saves three named module/weapon combinations. Each slot shows power, mass and equipped items, or the reason it cannot be used. Applying a slot validates part categories, ownership, weapon ownership and the current frame's power capacity before changing anything. Switching never purchases equipment or charges coins. Frame, paint and upgrade levels are intentionally not part of a preset; this lets players reuse a valid combination with another frame. Explicit overwrite buttons save the current equipment. Saved and applied fits are separate snapshots, so later edits do not mutate a slot. Legacy saves receive empty slots; malformed containers reset to an empty list and malformed individual slots remain blocked until explicitly overwritten.

Focused Node regression passed three-slot save/restore, names/HTML escaping, snapshot independence, atomic rejection of overload/unowned/invalid parts or weapons, free switching, no campaign advancement and workshop return. Existing focused crew, branch, incident, movement, recovery/input tests and dedicated-account mock tests also passed. The full 405-position campaign was not rerun for this workshop-only change; the previous run passed it. Initial test expectation incorrectly required escaping `>` in a quoted input value; corrected it to match the existing safe escaping of `&`, `<` and quotes.

Only STARFALL files changed. Browser rendering/public propagation and real Firebase restoration remain unverified; the previous approval-review usage restriction was not bypassed. This update improves customization workflow, not campaign length. The 50-hour goal, authored later operations and actual browser/performance verification remain open.

## Save restoration validation (December 25)

Fixed a restoration defect: pending cloud backups were parsed as JSON without the normal save validation, while optional chapter/equipment fields were not validated even on normal loads. Invalid chapter/mission indices, equipped part/weapon references, maps, difficulty or record entries could reach gameplay and crash later. Normal loads now check these fields before starting. Valid older saves with omitted fields still use the existing defaults. Unreadable pending backups now stop restoration with a return-to-title message; the exact backup and remote record remain untouched, with no active state available to autosave. This deliberately blocks recovery of a corrupt pending record rather than silently discarding it; a user-directed export/repair flow remains future work.

Validation passed: all 405 valid checkpoint schemas, completed and legacy save shapes, 17 malformed optional-field cases, exact guest/pending byte preservation, no writes before recovery selection, plus the existing focused crew/preset/branch/incident/input/storage regressions and separate-account mocks. This is Node validation, not a full campaign playthrough or real Firebase round trip. Combat logic was unchanged and the full campaign simulation was not repeated. Current deployment propagation/browser rendering remain unverified under the previous approval-review usage restriction; no bypass was attempted. The 50-hour authored campaign and actual browser/cloud completion checks remain outstanding.

## Faction-specific third chapters (December 25)

Replaced the twelve generic mission briefings/debriefings in the three factions' third chapters with individual connected scenes. Defense repairs the old lighthouse and establishes the first two-way contact with Mio; frontier verifies underground air supplies, escorts an engineer and covers the final evacuation; observer deploys independent clocks and a protected record to carry evidence across the seventh repeated morning. Survey positions/labels and escort identities now use each chapter's context. This extends authored opening content from 24 to 36 existing mission slots; it does not add twelve extra missions or new combat mechanics.

Each third chapter still requires the same four rules in the same order, with unchanged chapter reward budgets and checkpoints. The new writing connects the preceding chapter's findings to the following chapter's objective. Existing portrait rendering and independent account code are unchanged.

Focused tests passed all 36 distinct mission titles, survey coordinates/labels, named escorts, free-mission isolation, third-chapter checkpoint reload, exact required rule order, and all eight replay pages per faction. Existing focused save, crew, equipment and incident regressions plus account-isolation mocks passed. Browser visuals/performance, deployment propagation and actual Firebase restoration remain unverified under the earlier approval-review usage restriction, with no bypass attempted. The 50-hour goal remains unmet; later authored operations, substantially varied combat objectives and real playtime validation remain necessary.

Full seeded simulation (7331) also passed all 405 mission positions and three endings with the changed third-chapter targets. These are Node simulations with mocked DOM/renderer, not actual browser playthroughs.

## In-flight briefing and tactical map (December 25)

Pause and map screens now retain the current sortie's authored briefing, mission title, live objective progress and HP/shield state. HUD and pause use the same objective-status function for kills, survival countdown, survey collection, escort integrity/time and boss shield/health phases. HUD omits long survey target names to keep its status compact; the target marker and pause overview retain them. Remaining time is clamped at zero.

The tactical map now shows uncollected survey points, the named escort, ordinary enemies within radar range and the known boss. Offscreen contacts are projected to bounded edge markers. Map display never marks unexplored cells as visited; supplied objective coordinates are distinct from exploration fog. All coordinates remain a top-down X/Z projection, not a 3D altitude display.

Focused Node regressions passed live briefing, pause/resume with no combat advancement, all six objective statuses, survey removal, escort/boss states, radar filtering, map projection/edge bounds and unchanged fog. Existing focused storage, crew, loadout, branch, incident and account mock tests also passed. Combat rules/AI were unchanged; the full campaign simulation was not repeated. Actual marker readability/overlap on mobile, renderer performance, deployment propagation and Firebase round-trip remain unverified under the earlier browser approval-review restriction. No alternative route bypassed it. The 50-hour campaign and substantial later-mission variety remain unfinished.

## Command-ship shield generators (December 25)

Rule 3 now has a spatial prerequisite: destroy two separate fixed shield generators, then attack the command ship. Generators have dedicated structural models, name/HP markers and known positions on the tactical map, including when beyond radar range. Assisted steering prioritizes them; the protected ship cannot be locked or damaged by the normal weapon/missile path. Destroying the second generator removes the ship's visible shield ring and exposes its hull. Generators never relocate with distant fighter reinforcements. Ordinary fighters and the command cannon remain threats during this phase. Rule 5 retains its existing escort-driven two-phase shield fight.

This changes existing command-ship sorties rather than increasing chapter mission counts or adding idle time. Chapters still require 4–6 missions, existing chapter/mission checkpoints and reward formulas are retained, and retry starts the whole sortie as before. Destroyed generators contribute to the existing sortie kill/score totals.

Validation passed: full seeded campaign simulation (7331, all 405 mission positions and three endings), plus focused protection tests for all three weapons, fixed-position/map visibility checks, shield removal and nine successful frame/sector combinations. Existing focused regressions and dedicated-account mocks passed. These are Node math/gameplay tests with mocked rendering, not visual or performance verification. Browser/public propagation and real Firebase save/restore remain unverified under the previously reported approval-review usage limit; no bypass was attempted. The campaign remains unfinished and the 50-hour target unmeasured.

## Player-selected combat targets (December 25)

Added T-key/on-screen target cycling for combat sorties other than ordered surveys. The cycle includes detectable fighters, known generators and exposed bosses, then returns to automatic selection. Protected bosses are excluded. A selected target takes precedence for assisted steering and, only within the existing firing cone/range, weapon acquisition. Manual stick input still overrides steering; assist-off remains manual aiming. Markers label the selected target. Destroyed/lost ordinary radar targets clear the selection, new sorties reset it, and pause/resume retains it. Survey target order cannot be overridden.

Focused regression passed cycle/wrap, keyboard repeat suppression, pause persistence, radar-loss/death clearing, no off-axis rear-target damage, in-cone acquisition priority and steering override. Existing branch/storage/input/crew/preset/map tests and nine command-ship combat completions passed, as did independent-account mocks. A duplicate test-variable declaration was corrected by scoping the new test block. The full campaign simulation was not repeated: automatic selection behavior is unchanged when no target is selected. Actual touch layout/readability, browser performance, deployment propagation and Firebase round-trip remain unverified under the previous approval-review usage restriction; no bypass was attempted. The 50-hour campaign is still incomplete.

## Bounded aircraft repaint resources (December 25)

Aircraft shape templates now use the three frame types as their cache keys instead of every color/frame pair. Player paint is assigned to a separate material while geometry and fixed-detail materials stay shared; repainting releases the previous player paint material after replacing the model. Enemy and parked-aircraft materials remain shared and are not disposed by player repainting. Existing model details, paint input, frame choices and portrait rendering are retained. This fixes unbounded template/material-cache growth when dragging the paint selector through many colors.

Validation passed: 120 distinct repaint cycles across all three frames with exactly three templates, stable shared geometry/material-cache sizes, identical geometry references on same-frame repaint, correct new color, one disposal of obsolete player paint, and untouched template/enemy materials. Full seeded Node regression (7331) passed all 405 mission positions, 90 chapter progressions and three endings, plus existing storage/migration, input, crew, incident, equipment and combat regressions. Dedicated-account mock tests passed. These tests use real Three.js geometry/math with mocked rendering; they do not measure GPU memory, browser FPS or actual appearance.

Browser inspection and public deployment propagation remain unverified under the previously reported automatic approval-review usage restriction; no alternate route was used to bypass it. Actual Firebase save/restore remains unverified without user authentication. The roughly 50-hour campaign target is still unmeasured and unfinished; later authored operations and real playthrough validation remain outstanding. The continuous-development task remains active.

## Fourth-chapter authored operations (December 25)

Replaced generic mission text in all three fourth chapters with 12 distinct mission titles, briefings and return conversations. The rescue route now connects two incompatible star charts, a calibration escort and the last passenger's evacuation; the blockade route traces old call signs and a withheld ceasefire; the observation route preserves independent copies of a future message and brings its witnesses home. Three named escort craft and faction-specific survey labels/coordinates use the existing mission and movie systems. The first four chapters now contain 48 authored mission entries across the factions. Portrait display and camera/movie mechanics are unchanged.

Each fourth chapter still requires its original four missions in order. No chapter, reward or battle-duration padding was added. Focused tests passed all 48 unique mission titles, survey/escort setup, free-mission isolation, fourth-chapter checkpoint restore and all eight archive replay pages per faction. Full seeded Node simulation (7331) passed all 405 mission positions and three endings; existing regression and dedicated-account mocks passed. The simulation uses mocked DOM/rendering and is not a browser playthrough.

Public deployment propagation, real-browser appearance/performance and actual Firebase save/restore remain unverified. The previous automatic browser approval-review usage restriction has not been bypassed. This narrative extension does not establish a 50-hour runtime: substantially richer later missions, combat/objective variety and measured playthroughs are still required. Development remains incomplete and the recurring task stays active.

## Rail penetration range correction (December 25)

Fixed rail-weapon collateral damage ignoring range. Previously, locking a nearby enemy could also damage a distant aligned shield generator even when it was outside weapon range. Penetration now requires the secondary target to be within the same range used for primary acquisition, while retaining its existing forward cone, boss exclusion and nonlethal collateral behavior.

Focused Node regression passed a near/far generator test: a generator at 100 units receives penetration damage, while one at 1,000 units remains unchanged with the same nearby primary target. Existing focused combat (including nine command-ship completions), branch, checkpoint, storage, equipment, input, story and resource-cache tests passed; dedicated-account mocks passed. The full 405-mission simulation was not repeated in this run. Rendering is mocked; public propagation, real-browser performance/appearance and Firebase round-trip remain unverified under the previously recorded constraints. The browser approval-review restriction was not bypassed. The 50-hour campaign remains unfinished and unmeasured; this is a combat correctness fix, not completion of the expansion.

## Keyboard pause return (December 25)

Escape now resumes from the pause screen and tactical map using the same return handler as the visible Resume button. Previously, Escape only opened pause and was ignored there. Held-key repeat cannot immediately close the pause screen. Both carrier and battle return to their prior mode through the existing controls reset.

Focused Node tests passed pause/map return, repeat suppression, cleared movement/fire/boost input and unchanged HP, elapsed combat time and chapter checkpoint. Existing focused regressions and dedicated-account mocks passed. Full campaign simulation was not repeated because combat rules and progression were unchanged. Beam geometry/materials were also inspected: they already use shared resources, so no speculative disposal change was made. Real browser keyboard/touch behavior, public propagation and Firebase round-trip remain unverified under the previously recorded constraints; no browser approval restriction was bypassed. The larger campaign and measured 50-hour goal remain unfinished.

## Visible frame power rejection (December 25)

Frame registration now shows a dedicated status message with fitted power and selected-frame capacity when a change is rejected. The former warning only changed the callsign placeholder, which is invisible when a named ship is being refitted. Typed names and existing equipment remain intact; removing modules permits the same frame change normally.

Focused Node regression passed an 18-power loadout rejected by a 15-capacity frame, visible error text, unchanged name/equipment/coins, and successful switching after reducing load. Existing focused regressions and independent-account mocks passed. The full campaign was not repeated for this display-only correction. Browser appearance, public deployment propagation and actual Firebase restoration remain unverified under the previously recorded restrictions; no bypass was used. Long-form campaign completion and the measured 50-hour goal remain outstanding.

## Workshop transaction guards (December 25)

Weapon and upgrade handlers now check the current workshop mode and balance rather than relying only on disabled buttons. Upgrade handlers also reject max-level purchases and callbacks captured before the level changed, preventing repeated old-price upgrades. Owned weapon swaps remain free. These are defensive transaction checks: ordinary-browser double-click reproduction has not been established.

Focused Node tests passed insufficient-balance rejection, stale callback repetition, fresh tier pricing, level-cap enforcement, free owned-weapon swaps and no mutations from callbacks after leaving the workshop. Existing focused regressions and dedicated-account mocks passed. Full campaign simulation was not repeated for these handler guards. Real-browser interaction/performance, public propagation and actual Firebase restoration remain unverified under the previously documented constraints, without bypassing the approval restriction. The 50-hour campaign remains unfinished and unmeasured.

## Expanded carrier facilities (December 25)

In response to the cramped-carrier feedback, expanded all six facility rooms from 12x12 to 20x20 world units (2.78 times the floor area each). Room centers now sit at x=±14 and z=40/64/88. Extended the residential corridor from 52 to 76 units, with matching floors, ceilings, walls, door frames, signage and end wall. Existing furniture stays human-scale. The flight-deck/catapult layout remains intact. Updated walkable room boundaries and corridor bounds to match the larger geometry; interaction uses the relocated facility centers.

Focused Node regressions passed walking to all six facilities, access to newly added floor space, doorway/wall/furniture/hull collisions, camera bounds, archive return and existing gameplay/save tests. Real visual inspection and mobile walking feel remain unverified under the previously recorded browser approval restriction; no bypass was used. Public deployment propagation and Firebase round-trip remain unverified. This expands the existing interior, not a complete multi-deck carrier; additional spaces and the 50-hour campaign are still unfinished.

## Carrier orientation map (December 25)

The carrier map now fits the enlarged interior into one overview, with facility outlines, all six room names, hangar location and a player heading indicator. Existing explored cells retain their original world-coordinate encoding and appear separately in blue. The facility schematic is navigational information, not automatic exploration; opening it never adds visited cells. Combat tactical maps are unchanged.

Focused Node tests passed complete map bounds, all facility labels, hangar presence and preservation of exploration state, along with the existing focused regressions. Real-browser label readability, visual quality, deployment propagation and Firebase round-trip remain unverified under the previously recorded restrictions, without bypass. The full campaign was not repeated for this map-only update. The broader expansion and 50-hour playtime target remain unfinished.

## Carrier connecting-wall correction (December 25)

Corrected an omission in the interior expansion: connecting side-wall pieces still had their old two-unit length, leaving visual gaps between expanded rooms and near the aft corridor end despite blocked walking boundaries. Wall spans now explicitly cover z=28–30, 50–54, 74–78 and 98–104 on both sides. Room entrances retain their existing openings.

Focused Node regression passed sampled full side-wall coverage along the residential corridor, unobstructed door intervals, matching blocked connector boundaries and all existing focused regressions. This validates geometry layout data and movement logic, not rendered appearance. Browser/public propagation and Firebase round-trip remain unverified under the existing restrictions; no bypass was attempted. The full campaign was not repeated for this static-geometry correction. The larger campaign remains incomplete.

## Carrier sprint controls (December 25)

Added carrier sprint to reduce traversal friction after the interior expansion. Hold either Shift key while moving to run at 12 units/sec instead of 7; the existing secondary touch-button position now offers Run on deck and retains Boost in combat. Holding touch Run moves forward and supports steering. Walking animation cadence increases during running. Existing swept collision checks remain in use.

Focused Node tests passed keyboard speed, touch forward running, pointer cancellation, aft-wall collision and sprint reset through pause/resume, plus all existing focused regressions. Actual touch ergonomics, rendered animation, public propagation and Firebase round-trip remain unverified under the existing restrictions; no bypass was attempted. Full campaign simulation was not repeated for this deck-only movement update. The wider campaign and measured 50-hour target remain incomplete.

## Integrated post-expansion regression (December 25)

Re-ran the full seeded Node simulation (7331) after the carrier, map, sprint and transaction changes: all 405 mission positions, 90 chapter progressions and three endings passed, alongside the existing focused tests. Dedicated-account mocks passed. Added explicit round trips from every facility back through the corridor to the hangar, sprinting on return and verifying actual boarding interaction. The new round-trip tests passed in a separate focused run. Updated archive-return tests to use current facility coordinates instead of the old pre-expansion location.

No runtime gameplay change was needed in this run. These results establish simulated progression and navigation only; browser rendering/performance, public propagation and actual Firebase restoration remain unverified under the existing restrictions. No bypass was attempted. Later authored operations, broader objective variety and measured 50-hour play remain outstanding; development is not complete.

## Six additional carrier rooms (December 25)

Corrected the scope of the cramped-carrier request: added rooms rather than merely enlarging existing rooms. The carrier now contains 12 walk-in facilities. New rooms are the mess, medical bay, training room, engine room, cargo store and bridge, at z=112/136/160 with their own doorways, signs and furniture. Added dining tables, medical beds, training/bridge consoles, machinery and cargo blocks with collision bounds. Corridor, walls, ceiling, map scale and navigation extend to z=176.

New interactions provide crew conversation/support access, piloting settings/instructions, current power/mass, owned module inventory/loadouts and current campaign/emergency status. These reuse established systems; the medical room is not a new health economy and the training room is not yet a combat simulator. Boarding remains at the hangar. Existing room behavior, portraits and account adapter are unchanged.

Focused Node regressions passed travel and return/boarding for all 12 rooms, six new room entry/exit interactions, map bounds, wall coverage, sprint collision and existing progression/save tests. Full campaign was not repeated for this interior addition. Real-browser visuals/performance, public propagation and actual Firebase round-trip remain unverified under the recorded restrictions; no bypass was attempted. This is a concrete room-count expansion, not completion of the 50-hour campaign.


## Carrier districts and public spaces (December 25, 2026)

Reworked the carrier beyond a single corridor of rooms. Three district spines (port residential, central command/support, starboard technical) connect through three transverse passages and a shared aft concourse, creating alternative walking routes. Retained the original 12 facility IDs/coordinates and added 24 named rooms with role-specific furnishings, short environmental descriptions and links to the existing crew, fitting, loadout, record or personnel systems where relevant. New rooms do not imply new medical/training economies.

Added three continuous walkable public volumes: a 176×40-unit assembly concourse with seating/gathering islands and planting; a 48×48-unit maintenance deck with four parked aircraft, work platforms and overhead gantry structures; and a 48×40-unit observation gallery with window bays and benches. These are part of the physical deck, not menu teleports. Static crew figures provide scale; they do not yet have independent schedules or new conversations. Boarding remains at the original launch cradle. The scene remains a single walkable level; multiple decks/elevators and richer public-space events are still outstanding.

Updated architecture, wall openings, collision, local facility markers and the overview map together. Room numbers correspond to a full directory; the map includes public spaces and preserves existing explored-cell coordinates. Fixed a gap between the port corridor and gallery that blocked walking, cleared stale public-space interaction on returning to deck, and restricted boarding detection to the actual central hangar so entering the forward maintenance deck cannot trigger it.

Focused Node tests passed input-driven visits/return to all 36 rooms using different crossways, a complete concourse→gallery→maintenance→concourse→hangar loop, room/public-space interactions, furniture/hull collision, map bounds, M-key map access and unchanged exploration. Three.js raycasts against the baked geometry also passed every doorway, all crossways and all public-space entrance sightlines. The full seeded Node run (7331) also passed all 405 mission checkpoints, 90 chapter progressions and three endings after this expansion. Dedicated-account mocks passed; the cloud-account adapter was not changed.

Real-browser visual quality, touch ergonomics, frame rate, public deployment propagation and authenticated Firebase save/restore remain unverified under the previously recorded approval restriction. No alternate browser route was used. This is a structural carrier expansion, not completion of the overall game or proof of the 50-hour target. Next work should inspect the public spaces in a real browser when permitted, then develop distinct activity/events and multi-level connections rather than keep multiplying identical rooms.


## Carrier camera equipment clearance (December 25, 2026)

Reproduced a third-person camera penetrating the new maintenance-deck aircraft: walking collision stopped the pilot, but the camera only checked the floor-plan boundary and ignored equipment. Added height bounds to the existing deck obstacle records and checks along the eye-to-camera segment at no more than 0.15-unit intervals. The camera now stops before tall machinery, cargo, parked aircraft and gantry columns; low seats do not shorten a camera moving above them. Aircraft height uses the actual parked model bounding box. Existing pilot movement, first-person eye position, room layout, portraits and account handling are unchanged.

A regression failed on the prior code and passed after the fix. Focused Node tests passed aircraft/engine camera clearance, low-bench clearance, first-person position, unchanged input vectors, finite height bounds for all obstacles, all carrier routes and existing progression/storage/input regressions. Dedicated-account mocks passed. Full 405-mission combat simulation was not repeated for this camera-only change; its last full run is documented above. Real-browser camera feel/rendering/performance, public deployment propagation and Firebase round-trip remain unverified under the existing restrictions; no bypass was used. Campaign expansion and measured 50-hour completion remain outstanding.


## Resume carrier exploration (December 25, 2026)

Added a per-pilot deck checkpoint with position, heading and first/third-person view. Previously, reloading a save after crossing the expanded carrier always returned the pilot to the launch cradle. Walking and view changes now update the same pilot save payload; reopening a named pilot restores a valid checkpoint. Facility menus retain the position. Normal sortie return still resets to the hangar and updates the checkpoint. Deck return options require explicit booleans, preventing a movie skip button click event from being mistaken for a request to stay in the old room. No account IDs, login state, Firebase adapter or legacy shared-cloud records were changed.

Legacy saves without a checkpoint and malformed/non-finite positions safely start at the original hangar spawn. Positions inside furniture or outside the current walkable layout also fall back there, preserving campaign and equipment data. This keeps later layout changes from trapping a returning pilot. Save ownership checks run before any live position capture.

The new reload regression failed on the prior code and passes after the change. Seeded Node simulation (7331) passed all 405 mission checkpoints, 90 chapter progressions and three endings with the position checkpoint, plus reloads at all 36 facilities. After adding the explicit-boolean return guard, focused regressions passed again, including click-event return behavior, position/view recovery, facility return, legacy/invalid-position fallback, sortie reset and separate pilot starts. Dedicated-account mocks passed. Browser reload/touch behavior, deployed-page propagation and authenticated Firebase save/restore remain unverified under the previously documented restriction; no bypass was attempted. The optional checkpoint travels in the existing cloud payload, but this is not evidence of a successful real Firebase round trip. The larger campaign and measured 50-hour goal remain incomplete.


## Separate movement from view rotation (December 25, 2026)

Removed camera heading/pitch changes from the movement stick and movement keys, as requested. Carrier movement now uses view-relative forward/backward and left/right translation, normalized so diagonals are not faster. Flight movement translates laterally/vertically without changing heading or pitch; existing forward flight, boost and separately enabled target assistance remain. Scene dragging remains the manual view control. Updated in-game control instructions and training text.

Focused Node regressions passed unchanged camera orientation in first/third person, view-relative strafing at two headings, diagonal speed, unchanged flight heading/pitch under movement, and independent scene dragging, plus existing carrier/combat/save checks. Dedicated-account mocks passed. The full campaign simulation was not repeated for this input change. Real-browser touch feel, rendering and public propagation remain unverified under the recorded restriction; no bypass was used. Firebase round-trip and the larger completion/50-hour target remain outstanding.


## Touch look ownership and public guides (December 26, 2026)

After separating movement from view rotation, reproduced a second screen touch taking over the active look gesture. View dragging now belongs to the pointer that started it; other fingers cannot move the view or release that gesture. Pointer-up, cancellation, capture loss and screen/menu transitions clear ownership, so an old drag cannot resume after pausing. Mouse look starts only with the primary button. Movement-stick behavior remains independent.

Also fixed the touch action button ignoring nearby public-space guides despite displaying “案内”: the action now opens the concourse, gallery and maintenance-deck guides, matching keyboard E.

The new ownership regression failed before the fix. Focused Node regressions passed ownership, unrelated-finger rejection, cancellation, pause/resume reset and touch guide entry, plus existing movement, carrier geometry, camera, progression and save checks. Dedicated-account mocks passed. Full campaign simulation was not repeated for these pointer-handler changes. Actual multitouch/browser feel, public deployment propagation and authenticated Firebase restoration remain unverified under the existing restriction; no bypass was attempted. The broader campaign and measured 50-hour goal remain unfinished.


## Faction stories in carrier public spaces (December 26, 2026)

Added 18 authored public-space scenes: each of the three factions has an initial conversation and a follow-up in the assembly concourse, maintenance deck and observation gallery. Topics differ by faction: rescue and return, shared life after separation, and preserving evidence when observations disagree. Initial scenes offer two responses; the later scene recalls that specific response. Follow-ups require chapter 7 and completion of the corresponding first conversation. Available unread scenes are marked on the public-space label/action button.

These are optional visits, with no new combat rewards, repeatable credit grants or chapter shortcuts. Players may defer a response or replay a read conversation without changing the recorded choice. A per-pilot carrierLog stores choices/read state in the existing save payload; old saves start unread, and malformed, cross-faction and orphaned follow-up entries are removed during normalization. The dedicated account adapter and shared legacy cloud records are untouched.

Conversation portraits and text-box display stay unchanged. Public-space scenes use a slow camera pan at the physical concourse/deck/gallery location; normal story movies return to their existing exterior camera. Focused Node tests passed all 18 scenes with both initial choices, deferred responses, chapter/prerequisite gates, guarded choice callbacks, reply-dependent follow-up text, save/load, replay without reward/progression changes, malformed/legacy flags and camera-mode isolation. Existing focused regressions and dedicated-account mocks passed. The full seeded run (7331) then passed all 405 mission checkpoints, 90 chapter progressions and three endings, including the new scene tests.

Real-browser framing, text readability, touch/performance, public propagation and authenticated Firebase round-trip remain unverified under the existing restriction; no bypass was attempted. These conversations enrich carrier exploration but do not establish a 50-hour campaign. Later authored operations, deeper activities, multi-deck connections and measured end-to-end play remain outstanding.


## Preserve the live scene while paused (December 26, 2026)

Found and reproduced a gameplay-affecting render bug: pause, map and settings screens fell into the generic ship-preview branch, which moved the actual player ship (the same object as combat position) to the world origin. Earlier pause tests checked the immediate handler result without rendering paused frames, so they missed the displacement.

Pause now retains its originating deck/battle scene. While paused or opening settings from that pause, frames render the retained scene without applying preview transforms or running gameplay updates. Nested settings refreshes preserve this context; returning to gameplay or another screen clears it. This also keeps the carrier view visible behind its pause menu.

The new rendered-frame regression failed before the fix. Focused Node tests passed pause/map and settings/difficulty-screen refresh in both perspectives, unchanged ship/camera/enemy transforms, HP/timer/escort state, carrier scene retention and smooth continuation on resume. Existing focused regressions and dedicated-account mocks passed. Full campaign simulation was not repeated for this pause-render fix. These are real Three.js transforms with a mocked renderer, not real-browser validation; visual/performance checks, public propagation and authenticated Firebase restoration remain unverified under the existing restriction, without bypass. Overall completion and the measured 50-hour target remain outstanding.

## 母艦の設計図を先行作成（2026-12-26）

[母艦再設計図・配置方針](design/README.md) / [3層平面図](design/carrier-plan.svg) / [配置データ](design/carrier-plan.json)

部屋の増築を先行させず、既存36施設のIDを維持した3層構成（航空・整備、生活・医療、指揮・観測）を設計した。6つの中央公共空間、幅6mの周回・横断通路、前後2か所の階段・昇降機コア、扉位置、用途別寸法を記録。図はJSONと同じ生成処理で作成する。これは計画図であり、ゲーム内は従来の単層構成のまま。

`node starfall/tests/carrier-plan.mjs` passed: 36施設IDの一意性、矩形寸法・非重複、全扉の有効幅と接続、全層への到達、コア位置の一致、代替上下経路。静的SVGを画像化して図の配置を確認した。実ゲームの階段・家具・カメラ・性能を検証したものではない。index.html、cloud-account.js、既存回帰テストは変更していないため405任務シミュレーションは再実行していない。

次はこの設計を入力とした灰箱と歩行・上下移動の検証を先に作り、その後に内装を切り替える。家具詳細、階段・踊り場、機体搬送とカタパルト接続は未設計。旧位置・探索は階層とレイアウト版を区別して移行し、旧座標を新配置へ直接解釈しない。既存の施設・公共空間の会話記録とアカウントを保持する。公開ページへの伝播、実ブラウザの操作・性能、Firebase実保存復元、50時間本編は引き続き未検証／未達。既存のブラウザ承認制限を迂回していない。

## 母艦の規模と室用途の再設計（2026-12-26、前案を撤回）

ユーザー指摘により、36室・3層の前案を全艦計画として撤回した。最新版は [全艦構成・必要室96種類](design/README.md)。全長1,800m・最大幅600m・高さ240mを仮の計画値とし、6つの戦闘機格納庫、重整備・貨物・機関の街区、乗員と貨物を分離した幹線を図示した。12分野96種類の室用途を用途説明付きで保存。寝室・便所等は複数配置するため「96室で全艦完成」ではない。公共空間12種を別枠で整理し、食料・救護・整備・居住・危険物の隣接と分離条件も記載した。

設計v2のテストは96種類のID・名称一意性、用途、格納庫6区画と交通幹線の非重複・船体範囲、駅位置を確認。静的SVGの画像化で一覧と配置の見え方も確認した。前案の全扉到達テストは撤回し、新案の到達性確認として流用していない。これは用途計画で、各街区の部屋配置・扉・階段・家具・全室数はまだ未完成。ゲーム本体とアカウントは変更していない。

次は必要室一覧から初期生活街区・所属飛行隊格納庫・駅の詳細平面を作り、灰箱で歩行・交通・保存移行を検証してから3D内装へ反映する。単に船体や部屋を拡大する、同じ部屋を反復する、一覧だけで完成扱いする変更は避ける。公開サイトへの伝播・実ブラウザ・Firebase実保存は今回未検証。50時間本編も未達。

## 母艦の配置を用途と動線から組み直す（2026-12-26）

読みやすさだけの修正では不十分という指摘を受け、等間隔の部屋列をそのまま図化する案を採用せず、[全艦・階層図](design/carrier-plan.svg)と[H1付属区画の部分詳細図](design/flight-annex.svg)を分けた。H1は到着ロビー・待機広場を中心に、北に説明室、西に控室、南に装具・搭乗前検査、東に帰還報告・整備受付を配置。救護室は2入口で搬送側へ接続する。全艦図も機能別に街区配置を変更したが、詳細設計済みはH1の付属区画だけ。96種類全室の配置完了とは扱わない。

`node starfall/tests/flight-annex.mjs` は10室（階段・EVコアを含む）の非重複、廊下接続、全扉の接続、出撃と帰還の例示経路が閉鎖壁を横切らず扉を通ることを確認。用途計画テストも通過。SVGを静的画像化して目視確認した。家具の当たり判定、階段立体、ゲーム歩行、実ブラウザ・公開サイト伝播は未検証。ゲーム本体、立ち絵、クラウドアカウント、章進行は変更していない。残る街区の詳細配置と灰箱・移行検証が必要。

## 一区画だけでなく全艦運用を再設計（2026-12-26）

広場中心の構成と部分修正の繰り返しを撤回し、[全艦運用配置](design/carrier-plan.svg)を更新。[carrier-layout.json](design/carrier-layout.json)に12機能区画・96種類すべての所属・分置設備・11の区画間運用系統を記録した。航空運用を核に、整備と貨物、艦尾機関、上部指揮、居住・生命維持、救難艇直結の病院をまとめて配置。弾薬庫・救難艇・入艦審査は独立配置とし、H6はH5上方の別航空サブデッキへ配置した。図01だけを描き直して生成データを古いままにしないよう、用途カタログの格納庫データも同期する。

H1詳細図は待機広場と到着ロビーを物理的に撤去し、予備装具庫・非常装備庫・飛行隊通信室・連絡通路へ変更。名前の変更だけではない。既存のゲーム内会話・セーブ・アカウントを削除する変更はしていない。

用途計画・全艦容積・付属区画の3テストが通過。全96種類の割当一意性、12区画＋6格納庫＋3分置設備の21容積の非重複、全区画が11系統の運用網に接続、H1の13室と廊下・扉・出撃帰還経路を確認した。SVGを画像化して図面を目視確認した。個別96種類の部屋の壁・扉・家具詳細、実際の機体移送と隔壁・上下移動、ゲームへの移設は未完成。全艦の「用途区画配置」と「全室詳細設計」を混同しない。実ブラウザ・性能・公開伝播・Firebase実保存は今回未検証。次は全艦の区画間接続を保ちながら各機能区画の詳細平面を揃える。

## 大型艦を収容する母艦と多列甲板への訂正（2026-12-26）

「横に二室しかない」「巨大な船を入れる母艦」という指摘を、表示倍率の問題として扱ったのは誤りだった。旧1,800×600mの二列状の用途図を撤回し、[配置04](design/carrier-plan.svg)を2,400×1,600×650mの計画へ変更。800×240×120mの大型艦2隻を、別々の1,200×380×220m内部ドックへ収容する。幅300m・高さ200mの直線進入路と、前後200m・左右70mの収容余裕を座標化。戦闘機甲板は大型艦ドック上方の別階とした。

サービス甲板は48区画・762室の矩形と扉を具体配置し、4本の通路帯と5本の横断路へ接続。指定横断線A–Aは29室を横切る。96種類の代表位置を個別室または大型空間へ対応づけた。762は配置済みの部屋矩形数で、全乗員の居住定員や家具・設備完成数ではない。機能ごとに必要な分室はあるが、同じ任務の反復による時間稼ぎは導入していない。

`node starfall/tests/whole-carrier.mjs` と `node starfall/tests/carrier-plan.mjs` が通過。大型艦と入口・ドックの余裕、全96種類の割当、762室の扉接続、廊下網の連結、部屋と廊下の非重複、ドック・機関・戦闘機甲板との3D容積分離、横断29室を確認。SVGを画像化して同一縮尺の船体・収容艦・部屋配置を確認した。旧H1図は現全艦の証拠として流用しない。

ゲーム本体・既存回帰テストはmainと同じハッシュで未変更。設計先行の指示に従い、ゲーム内へ未検証の配置を切り替えていない。全甲板の詳細なEV・階段・機体搬送・ゲート・家具、設備容量、旧保存移行、灰箱でのプレイ検証が残る。実ブラウザ・公開伝播・Firebase実保存復元・50時間本編は未検証／未達。制限を迂回していない。次は配置04を根拠に、区画読込みと移動の灰箱を作り、操縦・物語・セーブを保ちながら実装へ進む。

## 配置04から3D灰箱と歩行検証を生成（2026-12-26）

[検証用ページのソース](design/walkthrough.html)を追加。本編と分離して、大型艦ドック・収容船の簡易3D表示、762室の甲板表示、WASD／画面ボタンでの歩行、ドラッグ視線、一人称・三人称を実装した。保存・認証・本編進行には触れない。床・壁はインスタンス描画し、配置JSONから扉の開口を切る。既存本編のセル画立ち絵は変更していない。

`node starfall/tests/carrier-navigation.mjs` が全762扉の通過・隣接閉鎖壁での停止・横断路移動・範囲外拒否を確認。配置テストとモジュール構文検証も通過。これはオフラインの幾何・移動検証。WebGL描画、カメラの見え方、実マルチタッチ、FPS、公開サイトへの反映は未検証。3Dモデルは家具なしの灰箱で、最終品質ではない。承認制限を別ルートで迂回せず、実ブラウザの確認後に灰箱を修正して本編移設へ進む。Firebase実保存と50時間本編も引き続き未検証／未達。


## 均一な部屋列を撤回し用途別平面へ（2026-12-26）

「並べることしかできないのか」という指摘を受け、762室という数・横断室数を品質指標にしていた方針を撤回。[4甲板の全艦図](design/carrier-architecture.svg) と [12部門の平面図](design/carrier-departments.svg)、配置データ・生成処理・専用回帰テストを追加。大型艦2隻のドックと戦闘機格納庫6か所を保持し、重整備・補給・機関、救難と病院、生活・食事・教育、指揮・観測を機能別に再配置した。96種類は同じ寸法の部屋へ複製せず個別寸法と内部通路を記述。居住棟等の矩形は複数個室を含む代表空間であり、全艦の個室数や定員が確定したわけではない。

`node starfall/tests/carrier-architecture.mjs` 通過：96種類のID、6格納庫、切り欠きを含む船体内配置、同一甲板の空間・通路非重複、幹線の有効幅、12部門内の通路連結。検証中に進入路の船体はみ出しと重整備沿いの搬送幅不足を検出・修正。SVGを静的画像化して目視確認した。全施設の扉・昇降機接続、上下経路、家具・装置・設備容量、立体容積、実歩行・描画・性能は未完成／未検証。旧灰箱の扉テストを新案の証拠には流用しない。

本編・専用アカウント・既存回帰テストは未変更。今回着手していた旧灰箱の移動高速化は配置の問題を先に解決するため取り下げた。公開ページ反映と実ブラウザは未確認。既存の承認制限を迂回していない。Firebase実保存復元・50時間本編も未達で、継続開発は完了扱いにしない。



## 配置05の扉・昇降機前の平面接続（2026-12-27）

最新mainの本編・README・既存回帰テストを照合したうえで、母艦設計に101代表空間の人員扉102か所を追加。医療幅3.2m、その他2.4m。救急処置室には救難艇の搬送側と一般通路側の2入口を用意。各部門の出口・格納庫支線・全甲板の昇降機前までの支線を追加し、L3が環境設備室に重なる問題とH2入口が孤立する問題を修正した。配置図・JSON・生成処理を同期。

`node starfall/tests/carrier-architecture.mjs` 通過。全扉の共有境界と直径0.6mの人員の開口横断余裕、4甲板の平面網、12到着位置、支線と部屋の非重複を確認。H2の孤立は新テストで失敗を再現してから修正した。静的SVGの扉記号を目視確認。これは平面上の接続・余裕の検証であり、上下移動・全艦の実歩行・搬送装置の成功ではない。ドック内動線、気密、家具・設備、棟内の個室、旧セーブ移行は未完。

本編・cloud-account.js・既存回帰テストは変更せず、405任務シミュレーションは再実行していない。ブラウザ接続ツールはUnknown toolを返し、その後の公開ページ確認は自動承認審査が拒否。既存のブラウザ利用拒否中で、別経路への切替も迂回禁止に反するとの理由だった。以後のブラウザ・HTTP等による迂回は行っていない。公開反映・実描画／性能・Firebase実保存復元は未検証。50時間本編と全体完成条件は未達。


## 3D検証ページを現配置05へ切替（2026-12-27）

検証ページが撤回した762室の旧配置を読み続けていたため、現行の4甲板・人員扉・通路データへ変更。甲板ごとに床と開口つき壁を生成し、L1前からの歩行・一人称／三人称・独立した視線ドラッグを保持。甲板ボタンは検証用の直接切替であり、上下移動を実装済みとは扱わない。壁高3mの灰箱で、大空間の実際の高さや家具・設備は未反映。未設計のドック床は表示のみで、歩行床に加えていない。

新しい `architecture-walking.mjs` は現配置の102扉を実際の移動関数で横断し、隣接する閉鎖壁で止まること、4甲板と12到着位置、範囲外・非有限・過大移動値の拒否を確認。配置05テスト、旧配置の移動回帰、モジュール構文検証も通過。旧配置の検証を現配置の証拠に流用していない。タッチとキーボードの押下状態を分離し、カメラ衝突判定前に甲板の世界座標行列を更新する修正も含むが、これらの実操作・実描画は未検証。

本編・専用アカウント・章進行は未変更。既存のブラウザ承認拒否に従い再試行や別経路を使用せず、公開反映・実描画／性能・Firebase実保存復元は未確認。旧セーブ移行、本編移設、上下機構、50時間本編は未完。完成扱いにしない。

## 母艦歩行の床端判定を修正（2026-12-27）

現配置05の歩行カーネルが中心・前後左右の5点だけで床を確認しており、凹角や点の間の細い隙間では身体が床からはみ出す状態を許していた。新規回帰を旧コードで失敗させて再現。床矩形の和集合が幅0.6mの正方形フットプリント全体を支えるか、未被覆部分を矩形分割して調べる方式へ変更。既存の壁余裕と同じ保守的な正方形判定で、円形の身体より角では少し広い余裕を取る。

`architecture-walking.mjs` 通過：102扉の横断、隣接壁の停止、凹角・細隙間の拒否、接する床・重なる床の継ぎ目通過、斜め移動、非有限入力、12到着位置。現配置の4甲板それぞれでも旧判定が許すはみ出しを検出し、新判定の拒否を確認（dock 1270.2/801.8、aviation 480.2/1156.2、habitat 1780.2/910.2、command 1291.8/480.2）。旧配置の歩行回帰・配置05の接続テストも通過。これはNode上の移動・幾何検証で、ブラウザの性能測定ではない。

変更は検証用歩行モジュールとそのテスト・本記録のみ。本編、立ち絵、専用アカウント、章進行は未変更。既存ブラウザ拒否を迂回せず、公開反映・実描画／操作・Firebase実保存復元は未確認。昇降機・本編移設・旧セーブ移行・50時間本編の完成条件は引き続き未達。

## 母艦の開始地点から全代表空間への往復検証（2026-12-27）

最新mainと本編・既存回帰テストを照合後、`starfall/tests/carrier-routes.mjs` を追加。個々の扉が通れることや平面矩形がつながることだけでは、開始地点から実際に到達できる証拠にならないため、歩行カーネルで連続経路を検証した。

4甲板それぞれのL1前から101代表空間の中心と12昇降機前への計113往復が通過。扉・通路の候補接続を歩行関数で双方向に確認し、位置を途中で飛ばさず帰路まで再生。曲がり角の斜め横切りに依存しないよう直角の折返し点も使用した。初期の経路候補生成では航空甲板の説明室・帰還報告室が見つからなかったが、対角線候補のみの不足であり、折返し点を追加すると現行配置のまま往復できた。実配置の閉塞バグを発見・修正したとは報告しない。

変更は新規検証コードと記録のみ。本編、母艦配置、専用アカウント、既存回帰テストは未変更。この結果は家具なしの灰箱の平面移動に限る。全棟内個室・ドック内・上下移動、本編移設、旧セーブ移行は未完。既存ブラウザ承認拒否を迂回せず、公開反映・描画／操作／性能・Firebase実保存復元は未確認。シミュレーション距離や実行時間を50時間本編の達成根拠にしない。全体完成条件は未達。

## 母艦検証モデルの現在地・目的地案内（2026-12-27）

灰箱を歩いても数値座標だけでは部屋の用途や目的地が分からなかったため、現在の部屋名・ID、甲板内の目的地一覧、現在地と向き・目的地入口を示す設計地図、入口の3D目印を追加した。検証用の設計地図は未探索部分も表示する。既存本編の探索地図やセーブは変更していない。

目的地選択は位置を移動せず、歩行開始時には選択を保持し、甲板を変えると選択をリセットする。室内へ入ると到着表示。入口が複数ある救急処置室では近い入口を示す。距離は入口までの直線距離で、経路距離ではないと明記し、壁を無視した案内線や自動移動は追加していない。案内地図の更新は毎フレームではなく200ms間隔。

`architecture-walking.mjs` 通過：全101代表空間の名称識別・目的地参照、甲板外の目的地拒否、救急の2入口それぞれの選択、到着判定、配置・現在地の非変更、異常入力。従来の102扉・床端・閉鎖壁検証も通過。walkthrough.mjsの構文検証も通過。実ブラウザでの地図・文字・目印の見え方、タッチ操作、性能、公開反映は未検証。既存承認拒否を迂回していない。本編、専用アカウント、章進行は未変更。上下移動・本編移設・Firebase実保存・50時間本編の完了条件は未達。

## 母艦検証ページの入力分離と解除（2026-12-27）

目的地の選択欄にフォーカスしていてもグローバルWASD処理が移動を受け付けていたため、入力処理を `design/walkthrough-input.mjs` に分離。選択欄・入力欄・ボタン等の操作中、IME変換、修飾キー付きショートカット、全体俯瞰中は歩行キーを取り込まない。描画面を押すと描画面へフォーカスを戻す。移動ボタンは視線を変更せず、視線ドラッグと同時に使える所有者別の入力を維持した。

甲板切替・歩行開始・ウィンドウ失焦・タブ非表示・UIへのフォーカス移動で入力とポインター捕捉を解除する。解除後の押しっぱなしキーのリピートでは移動を再開しない。ポインター捕捉失敗でも押下状態を残さない。

`node starfall/tests/walkthrough-input.mjs` 通過：選択欄の入力非消費、修飾キー、IME、複数ポインターの所有者、タッチ／キー／視線の同時入力、取消・捕捉解除・非表示・失焦・リピート。Nodeのイベント代役での検証であり、実ブラウザや端末の操作確認ではない。walkthrough.mjs構文検証と現配置102扉・床端・案内の既存回帰も通過。本編・専用アカウント・章進行は未変更。

既存ブラウザ承認拒否に従い再試行・別経路を使用していない。公開反映・実描画／操作／性能・Firebase実保存復元は未検証。母艦の上下移動・設備・本編移設、旧セーブ移行、50時間本編を含む全体完成条件は未達。

## 旧セーブの省略カウンターを修復（2026-12-27）

セーブ形式の検証では勝利数 `won`・出撃数 `sorties` の省略を許可していたが、復元時には未初期化の値から経験値と次回襲撃を計算していた。結果がNaNとなり、再保存するとnullに変わって次回読み込みで拒否される経路があった。復元の最初に省略カウンターを0で補い、その後に派生値を計算するよう修正。既存の経験値・襲撃予定・章・任務・所持金を置き換えない。

追加回帰は修正前に `legacy counters not initialized` で失敗することを確認。修正後は3派閥×省略の4組合せで派生値と保存→再読込を確認し、明示された経験値・襲撃予定の保持も通過。`node starfall/tests/regression.mjs /tmp/starfall-three.mjs` を実行し、全405任務・90章・3エンディング、複数任務の章進行、失敗再試行、分岐、装備、既存母艦操作、保存所有者・退避復元を含む回帰が通過（seed 7331）。DOM・WebGL・Firebaseは代役であり、実ブラウザ攻略・実保存の確認ではない。

変更は本編の復元初期化、回帰テスト、本記録のみ。専用アカウントの実装・登録ID・認証状態、旧共通アカウントの記録は変更していない。既存ブラウザ承認拒否の迂回や実アカウント作成は行っていない。公開反映・実描画／性能・Firebase実保存復元、母艦新設計の本編移設・上下機構・詳細設備、50時間本編は未完／未検証で、全体完成条件は未達。

## 艤装画面の古い操作による上書きを防止（2026-12-27）

部品購入・換装の処理が画面生成時の装備構成を保持しており、画面更新前のコールバックが遅れて実行されると、後から装備した別系統を消す経路があった。取り外しにも画面を離れた後の操作を防ぐ確認がなかった。艤装表示ごとの更新番号と現在の画面を確認し、古い購入・換装・取り外しを拒否するよう修正。

追加回帰は修正前に `stale fitting callback replaced current equipment` で失敗。修正後、古い購入・取り外し、閉じた画面の操作拒否、通常の別系統併用、所持済み部品の無料換装、正常な取り外しが通過。`regression.mjs /tmp/starfall-three.mjs --branches-only` の保存・分岐・操作・艤装などの回帰も終了コード0。全405任務の戦闘再走は今回は省略（前回通過）。Nodeの代役環境であり実ブラウザ操作ではない。

本編の艤装処理、回帰テスト、本記録のみ変更。専用アカウントと章進行は未変更。既存ブラウザ承認拒否を迂回せず、公開反映・実描画／性能・Firebase実保存は未検証。母艦新設計の本編移設・詳細設備・上下移動、50時間本編など全体完成条件は未達。

## 三層配置06の座標化と整合検査（2026-12-27）

新案の27代表区画を `design/carrier-three-layer.json` に出力し、図面と同じ生成元から寸法・階層・船体輪郭を取得。`python starfall/tests/three-layer-plan.py` 通過：部屋の船体内包含、上層輪郭内包含、同層の部屋重複なし、上層面積が船体平面の15%未満、広場・居住・労働・指揮の層分け、食堂・喫茶・図書の広場隣接。庭園は広場内の設えとして別区分。27は部門単位の代表空間数であり、全室数ではない。

幾何の整合検査で、通路・扉・上下移動の到達性や構造の成立を保証しない。本編・アカウント・既存回帰テストは未変更。旧案の通行検証を新案へ流用しない。ブラウザ承認拒否を迂回せず、公開反映・実ブラウザ・Firebase実保存は未確認。50時間本編を含む完成条件は未達。

## 三層配置06の人員接続候補（2026-12-27）

`three-layer-connections.py` に9本の幹線帯・接続部を定義し、区画と通路、共有壁に56か所の幅3mの人員開口候補を座標化。図面の淡黄色の点は位置記号で、開口幅の縮尺表現ではない。共有境界から候補を生成する初期案であり、各部門の入退室管理や扉の採否は詳細設計で絞る。艦艇進入口・貨物開口をこの人員扉で実装済みとは扱わない。

配置検査に加え、各開口が両区画の壁に全幅収まること、三層それぞれの全代表区画・通路の接続グラフが連結することを確認。静的SVGの画像化も確認。これはグラフ検査で、家具・壁衝突を伴う実歩行や上下移動の検証ではない。100mの幹線帯は歩道・昇降・設備の分割が未確定。本編、専用アカウント、章進行は未変更。公開反映・実ブラウザ・Firebase実保存、50時間本編など完成条件は引き続き未達。

## 三層配置06の用途別出入口整理（2026-12-27）

共有壁すべてに開口を設ける候補生成を見直し、部屋同士の直接接続を用途から明示する方式に変更。厨房→広場、運動→病院、病院→教育、喫茶→図書、艦橋→作戦／通信、ドックB→資材庫の直接開口を削除。資材庫は荷受け・検品と整備検査から接続。通路からの各部門入口は維持した。

各接続に乗員・作業・指揮・サービスの用途ラベルを追加。厨房と環境設備のサービス接続を除いても、中層の居住・食堂・喫茶・図書・運動・病院・教育へ広場から到達できることを検査。修正前は厨房→広場の不要直通を新規検査が検出し、修正後は配置と三層の接続検査も通過。これは平面グラフと設計意図であり、実歩行・扉の開閉・認証・防災・上下移動の実装ではない。

本編、専用アカウント、章進行は未変更。旧案を新案の検証根拠にせず、ブラウザ承認拒否の迂回も行っていない。公開反映・実ブラウザ・Firebase実保存、母艦本編移設・詳細設備・50時間本編は未完／未確認。完成扱いにしない。

## 三層配置06の平面衝突アダプター（2026-12-27）

`carrier-navigation.mjs` に `threeLayerGeometry` を追加。配置06の区画・通路・人員扉から、既存の移動カーネルが使用する床・壁を生成する。部屋同士の共有壁では両方の部屋に開口を切る。庭園は現時点では床内の設えであり、植栽・ベンチの衝突形状は追加していない。階高・昇降機・保存・権限処理は持たない。

`node starfall/tests/three-layer-walking.mjs` 通過：49人員出入口の双方向移動（共有壁9か所を含む）、隣接閉鎖壁での停止、代表区画中心の床支持、層別データ、入力配置の非変更、不正な版・層の拒否。旧配置05の `architecture-walking.mjs` も通過し、既存102扉・床端・案内の回帰を確認した。旧案の結果と新案の結果を区別する。全区画までの連続経路・家具付き実歩行・上下移動・実ブラウザ性能の検証ではない。

本編、検証ページの表示、専用アカウント、章進行は未変更。ブラウザ承認拒否を迂回せず、公開反映・実描画／操作・Firebase実保存は未確認。本編移設、居住棟内の詳細、設備・上下機構、50時間本編を含む完成条件は未達。

## 三層案へ3D検証ページを切替（2026-12-27）

前回からの未コミット作業を完了し、`design/walkthrough.html` と表示処理を配置06へ切替。中層を初期表示にし、下層・中層・上層の床・開口付き壁を生成する。旧配置05の大型艦描画は削除し、新案で未実装の収容艦を誤表示しない。広場と庭園予定範囲を床色で区別。全体地図は240×320の等方縮尺で3,200mの奥行きを収める。

`three-layer-view.mjs` で表示用の層高（0／360／680m）、通路上の開始点、目的地の扉情報を構成。26区画の目的地、全層の開始点、元データ非変更のテスト通過。49扉往復・閉鎖壁、配置06平面検査、入力分離・取消、表示モジュール構文検査も通過。DOM／WebGL上の実操作確認ではない。壁高は全区画仮の3mで、吹き抜け・船体外形・収容艦・家具・上下移動・扉の入退室制限は未実装と画面に明記。

本編と専用アカウント・保存・章進行は変更していない。既存ブラウザ承認拒否を迂回せず、公開反映・実描画／性能・Firebase実保存は未検証。新母艦本編移設と50時間本編を含む全体完成条件は未達。


## 三層検証モデルの用途別高さ（2026-12-27）

全区画が一律3mの壁だったため、大型ドック・広場・居住街区の立体規模を比較できなかった。`design/three-layer-volumes.mjs` に26部門の仮の外形高さを明示し、検証ページへ反映。ドックと進入口240m、戦闘機格納庫80m、広場60m、居住街区72m、艦橋18mなど用途別に変更した。居住・医療等は複数階を内包する部門外形で、単一の巨大居室ではない。内部階・天井・船体構造は未制作。配置寸法の確定や構造成立の保証ではない。

人員開口は高さ3mを保ち、その上に上部壁を生成。共有壁9か所では両側に生成する。上部壁は部門ごとにまとめて描画する。26部門の高さ・層間の余裕、49開口の両壁側58か所の頭上余裕／上部閉鎖、入力データ不変を専用テストで確認。既存49開口の双方向移動・隣接壁、開始位置／目的地、平面接続、表示コード構文の検査も通過。実描画・カメラ衝突・性能の確認ではない。

変更はstarfall内の独立した設計検証ページ・テスト・記録。本編・専用アカウント・セーブ・章進行は変更していない。公開反映・実ブラウザ・Firebase実保存は既存の承認拒否を迂回せず未検証。上下移動・内部詳細・本編移設・50時間本編を含む完成条件は未達。


## 本編キーボード入力の分離と再開時の保持解除（2026-12-27）

本編のグローバルキー処理がCtrl／Command／Alt付きショートカット、IME変換、入力欄内のキーも移動として消費していた。さらに一時停止・失焦でキー状態を解除しても、再開後の自動リピートで押しっぱなしのキーが復活していた。ショートカット・編集入力をゲーム操作から除外し、解除済みキーのリピートは新たな押下として受け付けないよう修正。通常の長押し移動・視点切替とキーを離して押し直す操作は保持した。

追加回帰は修正前に `non-game typing or shortcut consumed` で失敗。修正後は母艦と戦闘の両方でショートカット／IME／編集要素の非消費、通常移動・視点切替、一時停止と失焦後の移動・射撃・加速・誘導弾・回避キーのリピート拒否を確認。`node starfall/tests/regression.mjs /tmp/starfall-three.mjs --branches-only` が終了コード0。全405任務の戦闘シミュレーションは今回は再実行していない。DOM・描画・保存APIの代役を使う検証であり、実端末操作の証明ではない。

変更は本編入力処理・既存回帰テスト・本記録のみ。専用アカウント、旧共有クラウド記録、章ごとの任務数・進行条件は変更していない。既存の承認拒否を迂回せず、公開反映・実ブラウザ・Firebase実保存は未検証。母艦の本編移設と上下移動・内部詳細、50時間本編など全体完成条件は未達。


## 人の移動側タッチと視点操作を分離（2026-12-27）

人の状態で移動ボタン操作中に視点が動くという指摘に対応。移動関数は既に旋回しないが、HUDの視点ドラッグ開始は画面全域を受け付けていたため、移動側のボタン外で始まるタッチまで視点操作になっていた。歩行時の左半分から始まるタッチを視点処理から除外し、UI要素からの入力も拒否。人の視点操作は右半分のドラッグ、移動は既存スティック・ボタン・キーを維持。マウスのドラッグと戦闘中の操作範囲は維持。説明文も更新した。

追加テストは修正前に `movement-side touch rotated walking view` で失敗。修正後は一人称・三人称の左側タッチ＋移動で視線不変、右側ドラッグで旋回、UI起点の視点入力拒否を確認。既存の保存・分岐・入力等の回帰も通過（--branches-only）。追加検証が残すドラッグ抑制時間は後続テスト前に解除して分離した。実端末のイベント配送・公開表示は未検証で、既存ブラウザ承認拒否を迂回していない。


## タッチ捕捉失敗からの復帰（2026-12-27）

指が既に離れた場合などにsetPointerCaptureが例外になると、スティック・前進／射撃・走行／加速・視点操作が所有ポインターを保持したまま中断し、次のタッチを拒否する経路があった。捕捉が成功してから入力の所有者を設定する方式へ統一。失敗したジェスチャーは操作を開始せず、次のタッチを受け付ける。

追加回帰は修正前に `capture failure escaped from stick` で失敗。修正後は4操作の捕捉失敗で例外・入力が残らないこと、続く正常なタッチで復帰することを確認。既存の歩行時の移動／視点分離を含む `regression.mjs /tmp/starfall-three.mjs --branches-only` が通過。例外を模擬したNode検証であり、実端末の発生頻度や操作確認の証拠ではない。

変更は本編入力・回帰テスト・本記録のみ。専用アカウント・クラウド記録・章進行は維持。公開反映・実ブラウザ・Firebase実保存は既存承認拒否を迂回せず未検証。三層母艦の本編移設・上下移動・内部詳細、50時間本編など完成条件は未達。


## 三層配置06の連続往復検証（2026-12-27）

`node starfall/tests/three-layer-routes.mjs` を追加。配置05の旧113往復を根拠に流用せず、現行配置06・開始位置・床／壁データから経路を組み立て、同じ移動関数で下層10・中層11・上層5の26代表区画へ往復した。各層の開始点から区画中心、帰路まで前の移動結果を次の入力に渡し、途中の座標飛ばしを行わない。全26往復が通過し、配置データも変更されないことを確認した。

部屋の実開口と通路の重なりから接続候補を作り、双方向に通れる区間だけを採用。共有壁の直接出入口も対象。角の経路には直角の折返し候補を含める。移動処理が計算した経路であり、最短経路・実際のプレイヤーの操作・避難や入退室制限の検証ではない。現在は家具なし・全人員扉開放で、階層ごとに独立した平面検証。上下移動・居住棟内の個室・家具や機械を配置した動線は未完。シミュレーション距離や処理時間をプレイ時間に換算しない。

変更は新しい回帰テストと本記録のみ。本編・設計配置・専用アカウント・保存・章進行は維持。実ブラウザ／公開反映／Firebase実保存は既存承認拒否を迂回せず未検証。三層母艦の本編移設、上下移動・内装、50時間本編を含む全体完成条件は未達。


## 第16章以降の艦内会話を9本追加（2026-12-27）

中央広場・整備甲板・展望回廊に、3派閥×3場所の後半会話を追加。艦内会話は従来18本から27本。ユナの救助後の生活と帰還を待つ仕事、カイの配給担当・部品返還・故郷を出る仲間、ミラの記録公開・試験中断・観測の再解釈を描いた。各4段落で、最後の段落は序盤の二択によって変わる。新しい選択肢や報酬を追加したものではない。

第16章到達と同じ場所の先行2話読了が解放条件。既存の3D艦内カメラ・セル画立ち絵・会話ボックスをそのまま使用。既読状態の保存形式を第3話へ拡張し、先行記録がない孤立フラグや不正値を除去。既存の選択・記録を無断で書き換えず、再生で所持金・経験値・章／任務・装備を変更しない。

`regression.mjs /tmp/starfall-three.mjs --branches-only` 通過。9話×過去の2回答について、早期解放拒否、先行話不足拒否、未読案内、会話分岐文、艦内カメラ、保存復元・再生・報酬なし、不正な追加フラグの移行を確認。既存の会話・保存・入力・複数任務進行の回帰も通過。全405任務の戦闘再走と実ブラウザでの文字／カメラ確認は今回は実施していない。

専用アカウント・旧共有クラウド記録、1章4〜6任務は維持。公開反映とFirebase実保存は既存承認拒否を迂回せず未検証。9話追加で50時間を達成したとは扱わない。後半作戦の充実、三層母艦の本編移設・内部詳細・上下移動と実測を含む完成条件は未達。


## 会話の中断と重複操作の保護（2026-12-28）

表示を切り替えた後も旧会話ボタンの処理が実行でき、台詞の飛ばし読みや中断した会話の完了処理が起こる経路を修正。画面更新ごとの番号とセーブの所有オブジェクトで現在の台詞だけを受け付け、完了処理は一度に限定した。セル画立ち絵・会話ボックス・3Dカメラの表示方式は維持。

追加回帰は修正前に `detached next skipped a dialogue line` で失敗。修正後は旧「次へ／スキップ」の拒否、完了の重複拒否、甲板へ戻った後の完了拒否、別会話への切替で中断した艦内会話を既読にしないこと、別セーブ開始後の旧操作拒否を確認。重点回帰と全体回帰が終了コード0。全体回帰はseed 7331で3派閥・90章・405任務と3エンディングまで再走し、章内の任務進行、保存復元・旧セーブ移行、分岐・操作の既存検査も通過した。

Node上でDOM・描画・保存APIを代役にした検証であり、実ブラウザのイベント配送・表示・性能やFirebase実保存の確認ではない。既存のブラウザ承認拒否を迂回せず、公開先への反映は未検証。変更は本編会話処理・回帰テスト・本記録のみ。専用アカウント・旧共有記録・1章4〜6任務を維持。三層母艦の本編移設・上下移動・内部詳細、後半作戦の充実、50時間の実測を含む完成条件は未達。


## 三層母艦の乗降地点と層間移送の試作（2026-12-28）

配置06の検証ページに2系統・4乗降地点を追加。居住街区側のx1150/z1000で下層↔中層、広場後方のx1200/z2200で中層↔上層を接続する。全地点を既存の通路内に収め、部門配置を変更していない。地図・目的地一覧・床の水色リングで案内し、中心4m以内で行き先を選択する。到着時の視線と視点方式を維持し、押下状態を解除。離れた地点や未接続の層への移送は拒否する。

これは即時移送による動線試作であり、昇降路・かご・扉・移動アニメーションの完成ではない。設備の立体設計、避難用の代替経路、権限制限、本編接続は未完。詳細座標と制約をdesign/README.mdに記録した。

新規transitテストで4方向の移送、往復・退出歩行・再搭乗、範囲境界と不正入力、通路内包含・データ不変を確認。three-layer-routesは26代表部門＋4乗降地点の30連続往復が通過。既存の配置検査、49開口の往復／閉鎖壁、用途別高さ、表示用データ、入力分離、表示コード構文も通過。Node・幾何検証であり、実ブラウザの操作・描画・性能ではない。

本編index.html・回帰テスト・専用cloud-account.js・セーブ・1章4〜6任務は未変更。本編全405任務の再走は今回省略し、前回結果と区別する。既存の承認拒否を迂回せず、公開先の反映・実ブラウザ・Firebase実保存は未検証。母艦本編移設・内装・昇降機、後半作戦と50時間の実測など全体完成条件は未達。


## 三層検証ページの壁を避ける経路案内（2026-12-28）

同層の部門・乗降地点へ歩く際、直線方向しか表示されなかった案内を改善。人員開口・通路交点・部門中心・乗降地点から通行可能な接続網を作り、現在位置からの案内線と経路距離を地図に表示する。線分は身体の床支持と壁の交差を検査。層別の接続網は再利用し、経路を約1秒ごとに更新する。選択による位置移動や自動旋回は行わない。

three-layer-wayfindingテストで26部門＋4乗降地点への30経路と、各到着点から別部門への経路を移動処理で再生して通過。薄い壁・床の隙間の横断拒否、不正目的地・データ不変を確認。乗降移送・表示アダプター・入力処理の既存検査と表示コードの構文検査も通過。これはNode・幾何検証であり、実ブラウザでの操作・描画・性能ではない。接続網内の経路で、全空間の最短経路や権限付き経路、層をまたぐ案内を保証しない。

本編・専用アカウント・保存・章内4〜6任務の進行は未変更。公開反映・実ブラウザ・Firebase実保存は既存の承認拒否を迂回せず未検証。本編への母艦移設・設備内装・昇降機、後半作戦の充実、50時間の実測など完成条件は未達。


## 扉付近と移動途中の再案内検証（2026-12-28）

three-layer-wayfinding回帰を拡張。配置06の人員開口について内側・中央・外側の174開始点から目的地へ経路を生成し、各線分を既存の歩行処理で再生した。さらに各経路の最初の区間を半分歩いた位置で別の目的地へ変更し、新しい経路も歩行処理で再生。途中の座標飛ばしをせず、壁衝突による未到達や経路切れがないことを確認した。共有壁は両部屋側の開口定義を含むため、174は異なる扉の数ではない。

既存の30目的地への経路、薄い壁・床の隙間の横断拒否、不正目的地、配置データ不変も通過。今回の範囲で新たな不具合は再現せず、実装変更は行っていない。Node・幾何検査であり、実端末のクリック配送・表示更新や性能の証明ではない。

変更はstarfall内の経路回帰テストと本記録のみ。本編・専用アカウント・保存・章進行は未変更。公開反映・実ブラウザ・Firebase実保存は既存の承認拒否を迂回せず未検証。本編母艦移設、設備・内装・昇降機、後半作戦、50時間の実測など完成条件は未達。


## 停止中の案内経路再計算を削減（2026-12-28）

検証ページで目的地を選ぶと、歩いていなくても毎秒経路を再計算していた。route-guide.mjsに計算結果の再利用を分離し、同じ位置・層・目的地では再計算しないよう変更。歩行時は従来の約1秒間隔を維持し、目的地や層の変更では待たずに更新する。選択解除・全景表示・不正な位置では結果を破棄する。現在位置マーカーと案内文の更新は維持。目的地の黄色印が部門中心または乗降地点であることも説明文に明記した。

専用Nodeテストで停止中の計算回数、移動時の間隔、目的地／層の変更、解除と再選択、全景からの再開、不正位置を検証し通過。表示コードの構文も通過。実ブラウザでのFPS改善や操作品質は未測定で、性能向上の実測結果とは扱わない。

本編・アカウント・保存・章進行は未変更。公開反映・実ブラウザ・Firebase実保存は既存承認拒否を迂回せず未検証。本編移設・内装・昇降機、後半作戦、50時間の実測など全体完成条件は未達。


## 検証ページの現在地追従地図（2026-12-28）

巨大母艦の全艦図だけでは入口や経路が小さくなるため、地図の1・2・4・8倍表示と全艦図へ戻す操作を追加。歩行中は現在地、全景表示中は船体中央を中心に拡大し、地図端では表示範囲を船体の矩形範囲内に収める。縦横の縮尺を維持し、現在地の矢印は拡大しても同じ表示サイズを保つ。歩行位置・視線・目的地は変更しない。

map-viewportテストで各倍率・四辺を含む位置で現在地が画面内に残ること、表示の端処理、中央追従、不正入力時の既定値を確認。表示コードの構文検査も通過。実ブラウザでの文字・線の見え方やタッチ操作、性能は未検証。

変更はstarfall内の検証ページ・地図計算・テスト・本記録。本編・専用アカウント・保存・章進行は未変更。公開反映・実ブラウザ・Firebase実保存は既存承認拒否を迂回せず未検証。本編移設・内装・昇降機、後半作戦、50時間の実測など全体完成条件は未達。


## 地図・案内・乗降表示の組合せ回帰（2026-12-28）

walkthrough-guide.mjsを追加し、検証ページの実際のupdateGuide関数をソースから読み込み、DOMとCanvasの代役を与えて実行した。1→2→4→8→1倍の表示更新、目的地解除で経路線とマーカーが消えること、乗降地点の再選択、範囲外への退出による移送ボタン無効化、別層の乗降マーカー非表示、全景表示での経路解除、2Dコンテキスト欠如時を確認。Canvasのsave/restoreが釣り合い、次回クリア時に変換状態を持ち越さないことも検査した。

Nodeテスト通過。今回の検証範囲では新たな不具合は再現せず、表示実装は変更していない。関数の組合せ検査であり、ブラウザのイベント配送、ピクセル描画、タッチ操作や性能を確認したものではない。

変更はstarfall内のテストと本記録のみ。本編・専用アカウント・保存・章進行は未変更。公開反映・実ブラウザ・Firebase実保存は既存承認拒否を迂回せず未検証。本編母艦移設・内装・昇降機、後半作戦、50時間の実測など全体完成条件は未達。


## 拡大地図の部門名表示（2026-12-28）

検証ページの地図を2倍以上に拡大した場合、部門名を固定文字サイズで表示するよう追加。選択中の部門を優先し、文字同士・現在地矢印・地図端に重なる候補は非表示にする。名前を切り詰めず全文の測定幅で判断。1倍の全艦図では従来の形状表示を維持する。地図上の案内のみで歩行位置・視線・部門配置は変更しない。

map-labelsテストで選択優先、重なり・端部・現在地周囲の除外、長い名前の幅判定、元データ不変を確認。実際のupdateGuideを実行するDOM／Canvas代役テストも新しい文字描画処理を含め通過。表示コードの構文検査も通過した。実フォントの可読性や案内線との視覚的な関係は実ブラウザ未確認で、表示品質の最終保証とは扱わない。

本編・専用アカウント・保存・章進行は未変更。公開反映・実ブラウザ・Firebase実保存は既存承認拒否を迂回せず未検証。本編移設・設備内装・昇降機、後半作戦、50時間実測など全体完成条件は未達。


## 広場の休憩家具と植栽の試作（2026-12-28）

配置06の庭園両脇に4つの小さな休憩スポットを配置し、ベンチ8台・樹木付き植栽枡4基を検証モデルへ追加。中央の南北通路を空け、座面・背もたれ・樹幹・樹冠を粗い立体形状で表現した。過剰な光沢を避けた素材を使用。これは大広場全体の完成ではなく、休憩設備の最初の試作。着席操作、NPC、他の内装は未実装。

表示アダプターが同じ家具データを歩行衝突にも使用し、経路案内が家具を障害物として扱う。家具数・広場内包含・すり抜け防止・中央通路の通行・他層への混入なしを専用テストで確認。家具追加後も既存の30目的地経路と174扉付近の再案内・途中の目的地変更が歩行再生で通過。表示コード構文も通過。実ブラウザでの外観・カメラ衝突・操作・性能は未検証。

本編・専用アカウント・保存・章進行は未変更。公開反映・実ブラウザ・Firebase実保存は既存承認拒否を迂回せず未検証。母艦本編移設、詳細内装・昇降機、後半作戦、50時間実測など全体完成条件は未達。


## 広場設備の地図との整合（2026-12-28）

三層母艦の検証ページで、3Dと歩行判定に存在するベンチ8台・植栽枡4基が地図に出ない不整合を修正。同じ家具データの占有範囲を地図へ描き、ベンチは茶色、植栽は緑色とした。縮小時のみ中心を維持した最小1画素の記号表示にし、拡大時は実寸に追従。経路と現在地は設備より手前に描く。

実際の案内更新関数をDOM・Canvas代役で実行する回帰テストが、5段階の拡大状態で12設備の位置・寸法・色、下層切替での非表示、家具データなしの互換動作を確認。既存の目的地解除・再選択・乗降範囲・全体表示・2D描画不可の検査も通過。map-labels、map-viewport、plaza-furnitureのテストと表示コード構文検査も通過。map-viewportテストは初回にローカルファイル不足で実行できず、mainから取得後に通過した。

本編・専用アカウント・保存・章進行は未変更。実ブラウザの外観・操作・性能、公開反映、Firebase実保存は既存承認拒否を迂回せず未検証。本編移設・詳細内装・昇降機、物語と固有作戦の充実、50時間実測を含む完成条件は未達。次は休憩設備へのアクセスと着席操作、居住街区の内部構成を進める。


## 上層全体の占有範囲を縮小（2026-12-28）

部屋だけでなく、その周囲を含む上層全体を小さくする指示に対応。指揮区画5室・接続通路・外周を同じ座標変換でまとめて縮小し、上層の幅×長さを1,000×900mから500×450mへ変更（外形面積は従来の25%）。中層との乗降位置1200/2200は固定。下層・中層の配置は変更せず、上層図の比較用全船体シルエットも除去。平面・側面・正面の図とJSON、3D検証ページが使う床・壁・扉データを揃えた。

配置検査、26部門の表示用データ、49開口往復と閉鎖壁、4方向の層間移送を確認。追加回帰で全上層床が新しい外周範囲内にあり、旧外周側4地点に歩行可能な床を残さず、乗降地点の有効範囲を維持することを確認した。本編への移設ではなく独立検証モデルへの修正。実ブラウザの外観・操作・公開反映は未検証。


## 縮小した上層に表示範囲を合わせる（2026-12-28）

床・外周縮小後も全体カメラが全層共通の1200/1600と距離3300を使い、上層の周囲に大きな表示余白を残していた。各層の実際の床範囲と壁高さから注視点・初期距離を算出するよう修正。上層は1200/2250が中心になり、地図も初期4倍で上層を表示する。地図のリセットも層に合う倍率へ戻る。画面縦横比に応じた距離補正、リサイズ時の相対ズーム維持、遠方クリップ距離の調整を追加。歩行時の移動・視線操作は維持。

新規deck-overviewテストが5種類の画面縦横比で全層の室外形・壁高さを包む表示範囲、地図への床範囲包含、上層の中心・倍率、入力不変を確認。実際の案内更新関数のDOM/Canvas代役テストと構文検査も通過。これは数値・代役検証であり、実ブラウザでの描画・操作・性能検証ではない。本編・専用アカウント・1章4〜6任務は未変更。公開反映とFirebase実保存は未検証。母艦本編移設・詳細内装・物語と固有作戦の充実・50時間実測を含む完成条件は未達。


## 検証モデルの歩行タッチ操作を本編と統一（2026-12-28）

三層母艦の検証モデルに、移動側のボタン外から始まったタッチを視点回転として受け付ける処理が残っていた。歩行時はCanvas左半分からのタッチを視点操作から除外し、右半分での視点操作を維持。Canvasの画面内位置と幅を使って境界を計算し、全体俯瞰時のタッチ回転とマウス操作は維持した。

追加テストが修正前に左側タッチによる旋回で失敗、修正後に通過。左側2地点・中央境界・俯瞰時の回転をイベント代役で確認。既存の同時移動／視点、キー・タッチ独立、フォーカス喪失、キャンセル等も通過。deck-overviewとwalkthrough-guide、構文検査も通過。本編・クラウド・章進行は変更なし。実端末での操作、実描画・性能、公開反映、Firebase実保存は未検証。三層母艦本編移設、詳細内装、物語・作戦の拡充、50時間実測など全体完成条件は未達。


## 母艦UIの遷移を結合検証（2026-12-28）

walkthrough-transitions.mjsを追加。検証ページから実際のchoose・歩行開始・層間移送・resize・地図倍率リセットの処理を抽出し、同じ状態を連続操作して確認する。3層の表示切替、目的地一覧の入替と旧目的地解除、歩行開始時の目的地保持と開始位置、乗降範囲外の移送拒否、移送後の視線と一人称の保持、縦画面への変更後の相対ズーム保持、層ごとの地図倍率リセットが通過した。

今回は追加検査で不具合は再現せず、実装変更は行っていない。テストはDOM・rendererを代役にしたNode実行であり、実ブラウザの描画・操作・性能確認ではない。本編・専用アカウント・旧クラウド記録・章内任務進行は維持。公開反映とFirebase実保存は既存承認拒否を迂回せず未検証。三層母艦の本編移設・内部詳細・物語と固有任務の拡充・50時間実測は引き続き未達。


## 母艦地図に壁と開口を反映（2026-12-28）

独立検証モデルの地図が床・部屋の色面だけだったため、歩行判定と同じ壁の占有範囲を描画するよう変更。壁の短辺だけを最小1画素に補正し、長辺と出入口の間隔を保持する。家具は専用の色表示を維持し、壁として重複描画しない。

実際の地図更新関数を使う回帰で、例示の3m開口が5段階の倍率で塗り潰されないこと、現配置全層の58室側開口×2倍率（4倍・8倍、計116表示）が壁描画で閉じないことを確認。共有壁の両側を含むため、固有49開口とは数え方が異なる。家具・目的地・乗降・階層切替の既存検査、UI遷移テストと構文検査も通過。実ブラウザでの視認性・操作・性能・公開反映は未検証。本編・専用アカウント・章進行は未変更。母艦本編移設、内部詳細、長編物語と固有任務、Firebase実保存、50時間実測を含む全体完成条件は未達。


## 家具を回り込む経路案内（2026-12-28）

経路グラフが部屋中心・扉・通路しか経由点に持たず、家具がそれらへの直線を遮ると、周囲を歩けても経路なしになる条件を修正。家具の各角から身体半径0.3m＋余裕0.1mを離した候補点を追加し、床外・壁内の候補は既存の歩行判定で除外する。候補間も従来と同じ連続通行判定で接続する。

家具の向こう側にある目的地を指定した独立試験は修正前に経路なしで失敗し、修正後は家具を避ける経路の全区間が通過。現配置の30目的地経路、174扉付近からの再案内と途中変更の歩行再生、家具衝突テストと構文検査も通過。現配置の実プレイで行き詰まりを目視確認したという意味ではなく、再現用配置による欠陥検証。本編・専用アカウント・保存・章進行は未変更。実ブラウザ性能、公開反映、Firebase実保存は未検証。母艦本編移設・内装・長編物語と固有任務・50時間実測など完成条件は未達。


## 現配置の休憩設備からの退出経路を検証（2026-12-28）

家具迂回修正を再現用配置だけで終わらせず、中央広場の実データで検証を追加。ベンチ8台・植栽枡4基それぞれの四辺から0.4m離れた計48地点を始点にし、2系統の乗降地点へ交互に案内する。全始点の歩行可能性と、算出経路の全区間を実際のmove関数で再生して到達を確認した。既存30目的地・174扉付近・途中変更・家具迂回試験も通過。

今回は不具合を再現せず、経路実装や配置は変更していない。Nodeによる幾何・移動検証であり、実ブラウザでの歩行・描画・性能や公開反映は未検証。本編・専用アカウント・保存・章内任務は維持。母艦本編移設、内装と休憩操作、長編物語・固有任務、Firebase実保存、50時間実測は引き続き未完。


## 本編のフォーカス喪失と視点復帰を検証（2026-12-28）

focus-loss.mjsを追加。本編から実際のview・onblur・視点ポインター処理を読み込み、歩行／戦闘の両方でドラッグと移動・射撃・加速が同時に有効な状態からフォーカスを失わせる。元のシーンを保持して一時停止、入力解除、ポインター捕捉解除、再開後の旧ジェスチャー拒否、新しいドラッグの受付、キャンセル解除まで通過した。Three.jsを必要としない重点テストとして実行可能。

今回は不具合を再現せず、本編の実装変更はなし。UI・ポインター捕捉の代役を用いるNode検証であり、実ブラウザのイベント配送を確認したものではない。全405任務の再走、公開反映、実描画・性能、Firebase実保存は今回未検証。専用アカウントと章内複数任務進行は維持。母艦の本編移設・内装・長編物語と固有任務・50時間実測など全体完成条件は引き続き未達。

## 端末保存へのアクセス拒否でもタイトルを表示（2026-12-28）

タイトルのゲストボタン生成がlocalStorageを保護なしで読んでおり、保存アクセスが拒否されると画面生成が中断する不具合を修正。読めない場合は「端末保存を確認できません」と表示してタイトルを維持し、クラウド認証への入口も残す。端末セーブ読込エラーはアクセス制限と形式不正の両方を説明し、保存設定確認後の再試行を案内する。読み取れていない記録が残っていると断定する文言も修正。新規ゲームによる上書きはしない。

`node starfall/tests/save-recovery.mjs`を追加。実際のtitle・readGuest・save関数を抽出して実行し、修正前のSecurityErrorを再現、修正後に通過。ストレージ拒否からの復帰、壊れたゲスト記録の保護、容量不足、保存要求の直列化、古い保存成功時の新しい退避記録保持、通信失敗と再送成功、退避と通信の両方が失敗した場合の表示を確認。accounts・focus-lossの既存テストと本編インラインスクリプト構文検査も通過。いずれもNodeと代役による検証であり、実アカウントは作成していない。

全405任務の再走は今回未実施（テスト用Three.jsモジュールが手元にない）。実ブラウザ・性能・公開反映・Firebase実保存復元は既存の制限を迂回せず未検証。三層母艦の本編統合、詳細内装、長編物語と固有作戦、約50時間の実測など完成条件は未達。専用アカウント・旧共通クラウド記録・章内4〜6任務の進行は変更なし。


## 復元選択の旧画面・別アカウントへの持ち越しを防止（2026-12-28）

未送信セーブの選択処理に画面世代とユーザーIDの確認を追加。タイトルへ戻った後、別アカウントへ変わった後、同じアカウントで新たな復元画面を開いた後に古い選択処理が実行されても、退避記録の削除・進行の復元・保存を行わない。

save-recovery.mjsで実際のrecoverCloud関数も抽出し、クラウド側／退避側の2選択×3遷移を検査。修正前には旧処理が記録を有効化して失敗し、修正後は6条件が通過。現画面での両選択と退避側の再保存も通過。既存の保存失敗・再送・キュー順序、accounts、focus-loss検査も通過。イベントの代役で古いコールバックを明示的に呼ぶ検査であり、実ブラウザでこの競合が発生したという報告ではない。

全405任務再走・実ブラウザ・性能・公開反映・Firebase実保存復元は今回未検証。専用アカウントの仕組み、旧共通記録、章内4〜6任務は変更なし。三層母艦本編統合・詳細内装・長編物語・固有作戦・50時間実測など完成条件は未達。

## 復元画面で章内の進行を比較（2026-12-29）

クラウド／退避の選択カードに「第N章・章内任務 完了数/全数」、保存日時、本編クリア表示を追加。内部の0始まり章番号をそのまま表示していた点も修正。同章・同所持金でも任務進行の違いを確認できる。日時のない旧記録は日時不明と表示し、端末時計の日時だけで新旧を断定・自動選択しない。

save-recoveryの実関数抽出テストで章内0/4と3/4の区別、初章の第1章表示、旧日時欠落、本編クリア、クラウド未開始を確認。既存の退避保護・再送・旧画面無効化とaccounts検査も通過。テストの章データ・UI・通信は代役であり、実Firebase・実ブラウザ・公開反映・全405任務再走は今回未検証。三層母艦の本編統合・内装・長編物語と固有任務・50時間実測など全体完成条件は未達。アカウント方式と章内複数任務の進行条件は変更なし。

## 復元表示を本編の全章データで検証（2026-12-29）

save-recoveryの固定4任務の例に加えて、本編からscripts・追加章の展開処理・missionPlans・chapterMissions関数を読み込み、3派閥90章の405保存位置を列挙する検査を追加。全章の任務数が4〜6、表示の章番号・完了数・総数が一致し、比較画面を開くだけでは進行を有効化・更新しないことを確認した。既存の保存失敗・再送・古い復元操作の拒否も通過。

不具合は再現せず、本編実装は変更なし。物語の文面生成ヘルパーと分岐辞書は代役であり、分岐内容・戦闘攻略・全章クリアの検証ではない。実ブラウザ、公開反映、Firebase実保存は未検証。三層母艦の本編統合、内装、固有作戦・長編物語の拡充、50時間実測など全体完成条件は未達。

## 艤装できない理由と不足量を表示（2026-12-29）

モジュールカードに電力・コインの不足量を表示。両方不足する場合は併記し、所持品には購入費を要求しない。表示・disabled・購入処理の可否をpartUnavailableへ統一。同系統の交換では交換前の部品電力を差し引いた構成で判定する。

fitting-availability.mjsが実際の部品表・容量計算・可否関数を使用し、金額境界、所持品、電力不足、両方不足、同系統交換、3機体×18部品の54組と判定によるデータ不変を確認。save-recovery既存検査も通過。Nodeによる検査で実ブラウザの見た目・操作、全任務攻略、公開反映、Firebase実保存は未検証。三層母艦本編統合、内装、長編物語・固有作戦と50時間実測など完成条件は未達。

## 換装後の総電力と重量を購入前に表示（2026-12-29）

各モジュールカードに換装後の総電力／機体容量、総重量、現在からの重量差を追加。部品単体の数値に加え、同系統部品を交換した構成全体の変化が分かる。プレビューだけでは購入・装備・保存を変更しない。

fitting-availabilityで重量差の減少・不変・増加を確認し、3機体×18部品の54構成についてプレビューと換装適用後の実計算値の一致を確認。既存の不足量・所持品判定、save-recoveryと本編構文検査も通過。実ブラウザでのレイアウト・操作・性能、公開反映、Firebase実保存、全任務攻略再走は未検証。母艦本編統合・詳細内装・長編物語と固有任務・50時間実測など全体完成条件は未達。

## 古い装備セット操作による上書きを防止（2026-12-29）

装備セットの保存・適用処理に画面世代とプレイ記録の同一性確認を追加。同じ装備セット画面を開き直した後や別セーブへ移った後、古いボタン処理が実行されてもセット・装備・保存を変更しない。

loadout-session.mjsで本編のloadouts・loadoutErrorと部品計算を実行。修正前は再表示後の古い保存操作がセットを上書きして失敗し、修正後は保存／適用×再表示・別記録・退出の6条件が通過。通常の保存と適用、セットの独立コピー、未所持武器の拒否も確認。既存fitting-availabilityも通過。UIと保存は代役で、実ブラウザで発生した競合の報告ではない。実描画・性能、公開反映、Firebase実保存、全任務再走は未検証。三層母艦統合・内装・長編物語・固有作戦・50時間実測を含む全体完成条件は未達。

## 艤装画面の連続操作を結合検証（2026-12-29）

fitting-availabilityに本編のfitting関数を実行する検査を追加。計算ヘルパーだけでなく、生成されたカードの不足表示・ボタンdisabled・実際のクリック処理を確認する。残金180 Cで装甲購入、残金不足の推進器拒否、同じ古い購入処理の再実行拒否、取り外しと無料再装着、電力不足の部品拒否、同系統交換で他系統を保持、退出後の購入拒否が通過。拒否時はコイン・装備・保存呼出回数が変わらないことも確認。

今回は不具合を再現せず、本編変更はなし。DOM・保存の代役を使うNode検査であり、実ブラウザの描画・イベント配送・性能、公開反映、Firebase実保存、全章攻略再走は未検証。三層母艦本編統合・内装・長編物語と固有作戦・50時間実測など完成条件は未達。

## 装備内容を上書きせずセット名を変更（2026-12-29）

装備セットに「名前だけ変更」を追加。従来の現在装備で上書きする操作と分け、保存済みの武器・モジュールを保ったまま改名できる。前後の空白を除去して16文字まで、空欄は説明して拒否、未登録セットは無効化する。画面世代とプレイ記録の確認を適用し、古い画面からの改名を拒否する。

loadout-sessionで保存済み構成・現在装備・コインの不変、名前の更新、空欄・未登録の拒否、長さ制限を確認。保存・適用・改名×3画面遷移の9条件と通常操作が通過。fitting-availabilityも通過。NodeのUI・保存代役による確認で、実ブラウザのレイアウト・操作・性能、公開反映、Firebase実保存、全章攻略再走は未検証。母艦本編統合・詳細内装・長編物語と固有任務・50時間実測を含む完成条件は未達。

## 章の途中でも任務報告を読み返せる航海日誌（2026-12-29）

日誌に進行中の任務説明と勝利目標、現在の章で完了した各任務の報告カードを追加。章全体を終える前でも個別任務の説明・報告を既存ムービー方式で読み返せる。未クリア任務の結末は表示しない。再読は出撃・報酬・章進行を変更しない。

mission-logbook.mjsで実際のlogbook関数をUI・物語データ代役と実行し、章内0〜3任務完了の各状態で現在説明・目標、完了済みのみの結末表示、再読、再表示後の古い操作拒否、進行不変を確認。実ブラウザの会話描画・性能、公開反映、Firebase実保存、全章攻略再走は未検証。母艦統合・詳細内装・長編物語と固有任務・50時間実測など全体完成条件は未達。

## 出撃前の目標に護衛対象・調査順序を反映（2026-12-29）

勝利条件の数値を点検し、撃墜8・生存時間・調査3・護衛30秒に案内との不一致は確認しなかった。一方、固有任務の護衛艇名と調査地点名・順番が汎用目標に省略されていたため、missionGoalを追加し航海日誌・前線選択・出撃説明で共用。固有データがない任務は従来の目標を維持。戦闘条件・報酬・進行は変更なし。

mission-logbookテストで護衛艇名、3地点の順序、全6ルールの汎用フォールバック、日誌への反映、入力データ不変を確認。既存の日誌再読・未クリア結末非表示も通過。本編構文検査も通過。実ブラウザ・公開反映・Firebase実保存・全章攻略再走は未検証。母艦統合・詳細内装・長編物語と固有作戦・50時間実測など全体完成条件は未達。

## 完了章の再読と日誌の戻り先を保護（2026-12-29）

ムービー終了処理には既存の画面・記録確認があった一方、完了章の再読開始と日誌の戻る操作は旧画面から呼べる状態だった。両操作に画面世代・プレイ記録・archiveモードの一致確認を追加。現在章の個別報告と同じ保護に揃えた。

mission-logbookで修正前の旧画面からの章再読を再現。修正後は再表示・退出・別記録への変更後の再読／戻るを拒否し、現在画面からの完了章再読は維持することを確認。既存の目標・個別報告検査も通過。UI・物語の代役によるNode検証であり、実ブラウザ・公開反映・Firebase実保存・全章攻略再走は未検証。母艦統合・内装・長編物語と固有任務・50時間実測など全体完成条件は未達。


## 2026-12-29 10時：昇格までの残り功績

軍歴画面に次の階級名・昇格までの残りXP・必要な総功績を併記。最高階級では到達済みと表示する。昇格条件・獲得功績・保存形式は変更なし。

`node starfall/tests/personnel.mjs`で全9階級の境界直前・到達・直後、最高階級超過、戦績表示、戻る操作とセーブ不変を確認。mission-logbook・accounts・本編スクリプト構文検査も通過。UI代役によるNode検証であり、実ブラウザ・性能・公開反映・Firebase実保存・全章攻略再走は未検証。既存の承認拒否を迂回しない。三層母艦統合・詳細内装・長編物語と固有任務・50時間実測を含む完成条件は未達。


## 2026-12-29 11時：任務結果の二重操作と旧画面操作

任務結果の再挑戦・帰艦に画面世代・セーブ所有者・一度だけの操作受付を追加。画面退出・再表示・セーブ切替後の古い操作や、連続操作で前の任務・会話が開かないようにした。

`node starfall/tests/result-session.mjs`で修正前の退出後操作を再現し、修正後に成功／失敗×3遷移と二重操作を拒否することを確認。4・5・6任務の全チェックポイント、報酬二重付与防止、最終章後のエンディング呼出先、襲撃・自由任務の帰艦を確認。personnel・mission-logbook・save-recoveryと構文検査も通過。UI・戦闘・保存の代役による検査で、実戦攻略や実エンディング描画の確認ではない。実ブラウザ・性能・公開反映・Firebase実保存・全章攻略再走は未検証。三層母艦統合・詳細内装・長編物語と固有作戦・50時間実測など全体完成条件は引き続き未達。


## 2026-12-29：Claude追加版と最新版を統合

添付HTMLの無限迎撃、旗艦3連戦、90秒戦、残響編8作戦、12星域制圧、3僚機と信頼、強化工廠6系統、スキル・バースト・ドロップ・勲章・追加敵種を本編へ統合。最新版のクラウドログイン入口、専用アカウント、未送信退避と比較、装備セット改名・換装比較、日誌の任務報告、階級表示、結果画面の操作保護を維持した。旧共通アカウントの記録には触れていない。

統合中に修正した欠陥：敵配置を照準判定前へ移し、残響編最終ボスが古い照準対象の削除で即勝利になる問題を解消。無限迎撃・旗艦連戦の未計数の初期敵を除去。任務終了後の同一フレーム処理を停止し、撃墜済み機体の追加処理による復活・勝利を防止。強化選択の旧画面／二重操作を拒否。追加の進行・僚機・装備・勲章データをセーブ読込時に検証する。

検証：Three.js r160、seed 7331のNode回帰で本編405任務・90章・3派閥エンディング呼出し、移行・保存・施設・操作等を検査。追加検査は `node starfall/tests/regression.mjs /path/to/three.js --expansion-only`。改造Lv4・耐久型・カジュアル・攻撃僚機・スキル使用の条件で残響編8作戦、旗艦連戦、90秒戦、制圧戦の危険度3段階を攻略し、本編進行不変と追加記録の読込を確認。無限迎撃は初波開始→強化選択までを確認（無限の全波は未検証）。個別の保存・専用アカウント・装備・日誌・階級・結果・フォーカス喪失テストと構文検査も通過。

これらは描画・DOM・通信を代役にしたNode検証。実ブラウザの描画／操作／性能、公開サイト反映、Firebase実保存は既存の承認拒否を迂回せず未検証。全難易度・全装備での追加任務攻略は未検証。三層母艦の本編移設、詳細内装、約50時間の物語量・実測など完成条件は未達。次は追加モードの実画面検証とバランス確認、母艦統合を進める。


## 母艦内の「進む」ボタンを削除（2026-12-29）

右側の常時前進ボタンを廃止し、会話・案内・施設利用・搭乗の対象が近い場合だけ操作ボタンを表示。歩行のfire入力による前進も除去。移動スティック・走る・戦闘中の射撃は維持。`node starfall/tests/deck-action.mjs`で非表示・対象別表示・利用・射撃の維持をDOM代役で確認。実ブラウザと公開反映は未検証。


## 2026-12-29 16時：追加メニューの古い操作を拒否

強化工廠・僚機・星域選択・残響編の入口に画面世代／現在画面／セーブ所有者の確認を追加。旧画面の購入や選択が別の記録・画面に作用しないようにした。`expansion-session.mjs`で修正前は工廠再表示後の旧操作が300 Cを消費して失敗、修正後は4入口×再表示・退出・記録変更の12条件を通過。通常購入、残金299/300 C、最大Lv5、僚機選択、隣接星域のみの出撃も確認。deck-action・loadout-session・result-session・構文検査も通過。テストはUI／保存代役。実ブラウザ・公開反映・Firebase実保存は未検証。今回は戦闘変更なし・全405任務再走なし。三層母艦本編統合、内装、長編化・50時間実測など全体完成条件は未達。


## 2026-12-29 17時：強化工廠の効果比較

6系統に現在／次レベルの数値効果と不足コインを表示。ドローン威力、会心率、吸引範囲、スキル再使用時間、報酬加算率、自己修復量を実計算に合わせた。自己修復の段階的増加も購入前に確認できる。価格・効果・保存形式は変更なし。

expansion-sessionで全6系統×Lv0〜5の表示、現在／次の効果、299 C時の不足1 C、最大強化表示を確認。既存の古い操作拒否・購入境界・選択テスト、deck-actionと構文検査も通過。UI代役によるNode検査であり、実ブラウザのレイアウト・公開反映・Firebase実保存は未検証。今回は戦闘・全章攻略の再走なし。母艦統合・詳細内装・長編化・50時間実測など全体完成条件は未達。


## 2026-12-29：残響編の進行一覧と完了作戦の再読

残響編の入口に完了数・次の作戦・明示的な出撃操作を追加。全8作戦完了後は完了表示と最終戦への再出撃を選べる。完了した作戦のみ説明と報告を既存の立ち絵・会話方式で再読でき、未完了の結末は公開しない。再読による報酬・保存・本編進行の変更はない。

expansion-sessionで0〜8作戦完了の全状態、再読の内容と進行不変、次作戦／最終再戦、再読・出撃・戻るの旧操作9条件を確認。既存の工廠・僚機・星域検査、deck-action、result-session、mission-logbook、モジュール構文検査も通過。UI・保存・戦闘は代役であり、実ブラウザの描画・操作・性能、公開反映、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。今回は戦闘変更なし・全405任務の攻略再走なし。三層母艦本編統合、詳細内装、長編物語・固有作戦、50時間実測を含む完成条件は未達。


## 2026-12-29：追加作戦の勝利条件と戦闘目標表示

残響編の出撃画面へ必要撃墜数・小惑星／雷・砲台6基と要塞撃破・最終ボスの案内を追加。戦闘中の目標欄に砲台残数と本体HPを表示。星域制圧は隣接星域のカードに必要撃墜数と高危険度の旗艦撃破条件を表示し、戦闘中も旗艦の未撃破／撃破済みを区別する。従来は残響編の要塞・最終戦が作戦名だけ、制圧戦が撃墜数だけの表示だった。勝利判定・難易度・報酬・保存は変更なし。

expansion-sessionで本編OPSを読み、通常6作戦の撃墜条件、砲台残数の減少、要塞／最終ボスHP、12星域の必要数と旗艦条件を検査。既存の再読・購入・旧操作拒否、deck-action・result-sessionと構文検査も通過。状態・UI代役によるNode検証であり、実戦の全攻略再走ではない。実ブラウザの描画・性能、公開反映、Firebase実保存は未検証。既存の承認拒否は迂回しない。三層母艦統合・内装・固有任務・長編化・50時間実測など全体完成条件は未達。


## 2026-12-29：無限迎撃の最初の旗艦までを戦闘検証

従来の敵配列を空にする波遷移テストに加え、実際のfight処理と射撃・誘導弾・スキルで第1〜5波を連続攻略する回帰を追加。第5波の旗艦を含む敵撃破、各波の強化選択、第6波開始、強化の二重適用拒否、最高到達波の保存読込、本編進行不変を確認した。seed 7331、改造Lv4・重装型・カジュアル・攻撃僚機の条件。全波・全装備の攻略保証ではない。

残響編8作戦、旗艦連戦、90秒戦、制圧戦3危険度と追加セーブ検査も最新版で再走し通過。本編の不具合は今回再現せず、変更はテストと記録のみ。DOM・描画・通信は代役で、実ブラウザ・性能・公開反映・Firebase実保存は未検証。既存の承認拒否は迂回せず、三層母艦本編統合・詳細内装・固有任務・長編化・50時間実測は引き続き未完了。


## 2026-12-30：僚機を待機させて単独出撃へ戻す

僚機選択後に解除できなかったため、「僚機を待機させる」を追加。未選択状態へ戻して保存し、信頼値・コイン・本編進行は保持する。再選択で同じ信頼値の僚機を編成できる。既存のwing省略形式を使い、アカウントや保存スキーマは変更しない。

expansion-sessionで解除・再選択・信頼保持・単独状態の再操作による保存増加なし・旧画面3条件の解除拒否を確認。追加戦闘回帰（残響編8作戦、旗艦連戦、90秒戦、制圧戦3危険度、無限迎撃5波）も通過。これらはNodeとUI代役による検証。単独編成での全作戦攻略、実ブラウザ・性能・公開反映・Firebase実保存は未検証。三層母艦本編統合・詳細内装・長編化・50時間実測など全体完成条件は未達。


## 2026-12-30：僚機解除後の戦闘シーンと保存検証

追加回帰で3種類すべての僚機について、出撃時の生成、解除後の次回出撃で旧僚機が残らないこと、信頼7の保存読込、再編成時の新しい僚機生成を確認。単独編成で90秒戦の勝利と本編進行不変も確認した（seed 7331、改造Lv4・重装型・カジュアル・スキル使用）。既存の追加作戦・無限迎撃5波も通過。不具合は再現せず、変更は回帰テストと記録のみ。

Three.jsのシーンオブジェクトと戦闘処理をNodeで検査しており、実描画・実ブラウザ操作・性能・公開反映・Firebase実保存ではない。単独での全任務攻略も未検証。母艦統合・詳細内装・固有作戦・長編化・50時間実測など完成条件は未達。


## 2026-12-30：僚機の現在能力を編成画面に表示

僚機カードに現在の信頼を反映した射撃威力、射撃間隔、射程、防御型のシールド回復、支援型のHP回復を表示。旗艦への補助攻撃制限も明記。能力・信頼の増え方・保存形式は変更なし。

expansion-sessionで3役割×8信頼値の数値とカード反映・データ不変を確認。追加戦闘回帰（8作戦・旗艦連戦・90秒戦・制圧3危険度・無限迎撃5波・僚機解除再編成）も通過。Node／UI代役の検証であり、実ブラウザの表示・操作・性能、公開反映、Firebase実保存は未検証。母艦統合・詳細内装・長編物語・固有作戦・50時間実測など全体完成条件は未達。


## 2026-12-30：追加スキルの画面ボタン入力を保護

追加スキルとバーストのpointerdownが無条件でキー入力を立てていたため、戦闘中・同じセーブ・同じ画面世代・強化選択中でないことを確認するよう修正。イベントの既定動作と親要素への伝播も抑止する。スキルの数値効果・キーボード操作は変更なし。

expansion-checksで実際に生成されるボタンを呼び、通常受付、画面退出・画面世代変更・セーブ変更・強化選択中の拒否とイベント抑止を確認。既存の追加戦闘・無限迎撃5波・僚機解除再編成検査も通過。DOM代役による検証であり、実機で誤操作が発生したとの報告ではない。実ブラウザ・性能・公開反映・Firebase実保存は未検証。母艦統合・詳細内装・長編化・固有作戦・50時間実測など完成条件は未達。


## 2026-12-30：本編405任務の再走と旧入力テストの修正

最新版をseed 7331で再走し、3派閥405任務・90章・3エンディング到達まで通過。その後の入力検査が、廃止済みの歩行中fire前進を期待して失敗した。指の所有権とcapture失敗後の復帰を検査する2箇所を、射撃が有効な戦闘画面で実行するよう修正。歩行仕様は戻していない。

修正後は --branches-only 全項目が終了コード0で通過（施設・会話・分岐・襲撃・装備・保存・入力等）。accountsとsave-recoveryも通過。全実行は修正前に入力検査で停止したため、単一実行で全テスト成功とは扱わない。本編コードの変更なし。実ブラウザ・公開反映・性能・Firebase実保存は未検証。三層母艦統合、詳細内装、長編化・固有任務、50時間実測など完成条件は未達。


## 2026-12-30：スキル再使用までの秒数と使用可能状態

画面スキルに「あとN秒」を表示し、冷却中・バースト未充填は半透明の無効ボタンにする。pointerdown処理でも現在の冷却／充填を確認し、無効な入力を予約しない。効果・冷却時間・キーボードの発動条件は変更なし。

追加回帰で冷却残1.2秒→表示2秒、充填99/100%、発動後の無効化と入力拒否を確認。表示試験は敵・ドロップを除いた条件で行い、撃破による再充填と区別。既存の追加戦闘・無限迎撃5波・僚機・旧スキル操作検査も通過。Node／DOM代役であり実ブラウザ・性能・公開反映・Firebase実保存は未検証。母艦統合・内装・長編化・固有任務・50時間実測など完成条件は未達。


## 2026-12-30：目標切替と時間減速のキー競合を修正

既存のTキー目標切替と追加スキルの時間減速が同じ入力を使用していた。目標切替はTを維持し、時間減速をYへ分離。画面ボタンのキー表示と一時停止中の操作説明も追従し、追加スキルキーのブラウザ既定動作を抑止する。効果・冷却・保存形式は変更しない。

修正前の最新版でフル回帰が終了コード0で完走（seed 7331、405任務・90章・3エンディングと後続検査）。修正後は --branches-only と --expansion-only が通過し、実際のキー処理を呼んでTが時間減速を消費せず、Yが発動することを追加確認。修正後の405任務再走は行っていない。いずれもNode／DOM・通信代役であり、実ブラウザ・性能・公開反映・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。三層母艦統合、詳細内装、長編化・固有任務、50時間実測など全体完成条件は未達。


## 2026-12-30：無限迎撃の一時停止による強化再抽選を修正

波突破後の強化候補を選択完了まで保持し、一時停止・再開で候補が変わらないよう修正。選択完了と新しい出撃で候補をクリアする。画面表示方式・強化効果・保存形式は変更なし。

追加回帰は修正前コードで「pause rerolled upgrades」を再現し、修正後は候補保持、旧ボタン拒否、再開後の一度だけの選択、出撃時の候補クリアを確認。--expansion-only（残響8作戦・旗艦連戦・90秒戦・制圧3危険度・無限迎撃5波等）と --branches-only が終了コード0で通過。今回は本編405任務の再走なし。Node／DOM・通信代役の検証であり、実ブラウザ・性能・公開反映・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。三層母艦本編統合・詳細内装・長編化・固有任務・50時間実測など完成条件は未達。


## 2026-12-30：無限迎撃の全5強化を個別検証

既存の無限迎撃5波攻略では提示された先頭候補だけを選んでいたため、全5種類の強化を実際の選択ハンドラから適用する回帰を追加。火力+20%、連射間隔×0.88、HP50%修復の最大HP制限、バースト満充填、自動修復+1、非対象能力の維持、二重選択拒否、次波への一度だけの進行を確認した。不具合は再現せず、本編コードの変更なし。

--expansion-only は終了コード0で通過し、既存の残響8作戦・旗艦連戦・90秒戦・制圧3危険度・無限迎撃5波も再確認。本編405任務の再走なし。Node／DOM代役による検証であり、実ブラウザ・性能・公開反映・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。母艦統合・内装・長編化・固有任務・50時間実測など完成条件は未達。


## 2026-12-30：強化選択後の予約キー入力を解除

無限迎撃の強化選択中に押したスキル・誘導弾・回避・支援などのキーが次波へ残るため、選択確定時にキー状態を解除。強化効果や既存のタッチ操作方式は変更しない。

全5強化の選択前に戦闘キーを設定する回帰を追加し、修正前の入力持越しを再現、修正後の解除と既存の強化効果・二重選択拒否を確認。--expansion-only は終了コード0で通過（残響8作戦・旗艦連戦・90秒戦・制圧3危険度・無限迎撃5波等）。今回は本編405任務の再走なし。Node／DOM代役であり、実ブラウザ・性能・公開反映・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。母艦統合・内装・長編化・固有任務・50時間実測など完成条件は未達。


## 2026-12-30：強化候補の抽選方式を修正

無限迎撃の候補抽選をランダム比較によるsortから、残った候補から1つずつ取り出す非復元抽選へ変更。均一な乱数を前提に各強化の選出確率が同じになり、3候補内の重複を防ぐ。一時停止中の候補保持と既存の強化効果は維持。

回帰では5×4×3の全60順序を列挙し、各強化が36経路に含まれること、3回の乱数取得、候補重複なし、乱数の上下境界を確認。--expansion-only 全体が終了コード0で通過（残響8作戦・旗艦連戦・90秒戦・制圧3危険度・無限迎撃5波等）。本編405任務の再走なし。Node／DOM代役による検証であり、実ブラウザ・性能・公開反映・Firebase実保存は未検証。既存の承認拒否は迂回しない。三層母艦統合・内装・長編化・固有任務・50時間実測など全体完成条件は未達。


## 2026-12-30：追加5モードの敗北・再挑戦を検証

無限迎撃・旗艦連戦・90秒戦・残響編・星域制圧について、HPを0にして敗北処理を呼ぶ回帰を追加。敗北記録、残響チェックポイント・所有星域・僚機信頼・本編章任務の維持、敗北処理の二重適用拒否、同じ作戦への再挑戦、戦闘状態の初期化、再挑戦ボタンの二重実行拒否、保存読込を確認した。敵の攻撃による自然な敗北を再現する試験ではない。

--expansion-only 全体が終了コード0で通過。不具合は再現せず、本編コードの変更なし。本編405任務の再走なし。Node／DOM・通信代役による検証であり、実ブラウザ・性能・公開反映・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。三層母艦本編統合・内装・長編化・固有任務・50時間実測など完成条件は未達。


## 2026-12-30：無限迎撃の敗北報酬を検証

第1・2・6波到達時の敗北について、突破済み波だけの報酬、撃墜報酬、回収済みコイン、報酬強化Lv0／5、二重精算拒否、保存読込を6条件で検査。勲章の初回報酬は既取得にして切り離した。状態を設定してfinish(false)を呼ぶ計算・保存試験であり、各条件の実戦攻略ではない。

--expansion-only 全体が終了コード0で通過。不具合は再現せず、本編コードの変更なし。本編405任務の再走なし。実ブラウザ・性能・公開反映・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。三層母艦統合・詳細内装・長編化・固有任務・50時間実測など完成条件は未達。


## 2026-12-30：無限迎撃の任意終了と報酬精算

無限迎撃の一時停止画面に「作戦終了・報酬精算」を追加。従来は撤退で帰艦するだけで戦果の精算がなかった。戦闘中・強化選択中に終了して報告画面へ進み、突破済み波・撃墜・回収済みコインと既存の報酬強化を精算する。強化選択中は現在の波も突破済みとして数える。任意終了を「機体大破」と表示せず、勝利数・本編進行・勝利時の僚機信頼は増やさない。旧一時停止画面からの重複操作を拒否する。

--expansion-only と --branches-only が終了コード0で通過。追加回帰で戦闘中／強化選択中の精算額、作戦終了表示、本編進行不変、二重精算拒否、保存読込を確認。戦闘状態を設定したNode／DOM代役の検証で、実ブラウザ・性能・公開反映・Firebase実保存は未検証。本編405任務の再走なし。既存の承認拒否は迂回しない。三層母艦統合・内装・長編化・固有任務・50時間実測など完成条件は未達。


## 2026-12-30：任意終了を航海日誌でも区別

無限迎撃を任意終了した記録にのみwithdrawn:trueを保存し、航海日誌を「失敗」から「作戦終了」へ修正。勝利数・報酬・進行条件は変更しない。旧記録は任意終了だったか判別できないため推測で書き換えず、従来の成功／失敗表示を維持する。任意終了フラグは無限迎撃かつ非勝利の場合のみ受理する。

--expansion-only と --branches-only が終了コード0で通過。任意終了の保存読込・実際の日誌生成、旧成功／失敗記録の受理、不正な型・勝利との矛盾・他モードの任意終了フラグ拒否を確認。本編405任務の再走なし。Node／DOM・通信代役であり、実ブラウザ・性能・公開反映・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。三層母艦統合・内装・長編化・固有任務・50時間実測など完成条件は未達。


## 2026-12-30：任意終了・記録更新後の本編フル回帰

index blob 215319a80e1fa1c54e67cb9fe42633cc0c12c3dd をseed 7331でフル実行し、405任務・90章・3派閥エンディングと後続の分岐・装備・36施設・襲撃・旧セーブ・保存所有者・復旧・入力検査を単一実行で完走（終了コード0）。--expansion-only、accounts、save-recoveryも終了コード0。今回の変更はこの検証記録のみ。

これは指定装備・難易度と操作条件によるNodeシミュレーションで、全装備・全難易度の攻略保証ではない。描画・DOM・通信は代役。実ブラウザ・性能・公開反映・Firebase実保存復元は未検証で、既存の承認拒否は迂回していない。三層母艦本編統合・詳細内装・長編化・固有任務・50時間実測など完成条件は未達。

## 2026-12-30：無限迎撃の実戦シミュレーションから精算・再出撃まで

seed 7331の既存5波戦闘シミュレーションに、任意精算→報告の帰艦操作→保存の解析復元→再出撃を追加。突破済み5波・撃墜・回収コイン・報酬強化・新規勲章の合計、古い精算／帰艦ハンドラーの再実行拒否、最高波と記録の保存、一時強化の初期化、第1波からの再開、本編進行不変を確認。--expansion-onlyは終了コード0。今回の変更は回帰テストと記録のみで、ゲーム本体の変更なし。

Node／DOM代役による検証であり、実ブラウザ・描画性能・公開反映・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。三層母艦の本編統合・詳細内装・長編化・固有任務・50時間実測など完成条件は未達。次回もこの未達事項を維持して継続する。

## 2026-12-30：戦果報告の獲得合計表示

戦果報告の見出しが基本報酬のみだったため、実際の精算前後の所持金差額を「獲得合計」として表示し、基本報酬は内訳へ移動。戦果評価・回収分・報酬強化・新規勲章・緊急対応完了報酬を含む支給総額が分かるようにした。報酬計算・保存形式・アカウント・章進行は変更なし。

--expansion-onlyと--branches-onlyが終了コード0。拡張戦の勝利、無限迎撃の敗北（到達波と報酬強化の組合せ）、5波実戦シミュレーション後の任意終了で、表示合計と所持金増加額の一致を追加検証。本編全405任務の再走は今回なし。Node／DOM代役であり、実ブラウザ・描画性能・公開反映・Firebase実保存復元は未検証。既存の承認拒否を迂回しない。三層母艦統合・詳細内装・長編化・固有任務・50時間実測など完成条件は未達。

## 2026-12-30：本編の戦果報告に章内進捗と次の行動を追加

本編の報告画面に「完了した任務数／章の総任務数」を表示。途中の勝利では章が続くことと次の任務名、章末では次章、最終章末では帰艦後のエンディングを案内。敗北時は未完了であることと以前の完了任務が保持されることを明示。格納庫から搭乗して受注する既存導線を案内し、進行条件や任務数は変更しない。

--branches-only、--expansion-onlyが終了コード0。3派閥・90章それぞれの初回任務勝利／章末勝利／途中敗北の270報告状態を追加確認。結果処理を直接呼ぶNode／DOM代役の検証であり、270戦を実戦攻略したという意味ではない。本編405任務の再走は今回なし。実ブラウザ・性能・公開反映・Firebase実保存復元は未検証で、既存の承認拒否を迂回していない。三層母艦統合・詳細内装・長編化・固有任務・50時間実測など完成条件は未達。

## 2026-12-30：報告画面更新後の本編連続攻略回帰

index blob b6d5c549c7a0ea5d51d2c0c468ed6996942719b3／regression blob 70df4e7c963e918f5f732dbb0cdc202b816cab6d をseed 7331でフル実行。405任務の結果行・90章・3派閥のエンディング到達を確認し、後続の保存復旧・所有者分離・入力・施設・装備・襲撃・270報告状態の検査まで終了コード0で完走。今回の変更は検証記録のみ。

固定条件のNode戦闘シミュレーションであり、全装備・難易度の攻略保証や実ブラウザ描画の検証ではない。公開反映・実機操作／性能・Firebase実保存復元は未検証。既存の承認拒否を迂回していない。三層母艦統合・詳細内装・長編化・固有任務・50時間実測は引き続き未達で、完成扱いにしない。

## 2026-12-30：前線選択で本編と緊急対応を優先

追加モードの下に埋もれていた本編任務を、前線選択の所持金・階級表示の直後へ移動。章内任務一覧と緊急襲撃を先に確認できる順序にした。無限迎撃・旗艦連戦・時間制限戦・工廠・その他追加モードは「追加作戦・機体強化」にまとめ、追加作戦／自由任務では本編の章・任務が進まない旨を明記。搭乗導線・各モードの処理・アカウント・保存形式は変更なし。

--branches-onlyが終了コード0。序盤・第7章・最終章・全章クリア後で本編／達成表示と緊急対応が追加モードより前にあること、既存の分岐・保存・入力・270報告状態を確認。DOM代役の生成内容検査であり、実ブラウザの見た目・性能・公開反映・Firebase実保存は未検証。本編405任務の再走は今回なし。既存の承認拒否は迂回しない。三層母艦統合・詳細内装・長編化・固有任務・50時間実測など完成条件は未達。

## 2026-12-30：航海日誌を直近の物語から振り返れる順序へ

完了章を新しい順で表示し、章番号を付記。進行中の任務・目標・完了任務の再生を先頭に維持し、未開放章の反復表示を残り章数へ集約した。初回は完了章なし、全章終了後は物語再生の案内を表示。既存の章再生ボタンIDと会話・立ち絵の表示方式、保存形式、進行条件は変更しない。

--branches-onlyは終了コード0。3派閥×5進行地点で、新しい順・残り章数・初回／クリア後表示・直近章の再生と日誌への復帰・進行不変を追加確認。最初の検査はテスト側のボタンID引用符の誤りで失敗し、実際のHTML形式に修正して再実行した。Node／DOM代役であり、実ブラウザ・性能・公開反映・Firebase実保存は未検証。本編405任務の再走は今回なし。既存の承認拒否は迂回しない。三層母艦統合・詳細内装・長編化・固有任務・50時間実測など完成条件は未達。

## 2026-12-31：前線選択の古い操作と二重出撃を拒否

前線選択の本編・襲撃・自由任務・直接出撃・改造・工廠・日誌・降機の操作に、現在画面の版とプレイヤー所有者の検査を追加。既に保護されていた残響編・星域・僚機と同様、閉じた画面や別プレイヤーの古いハンドラーで画面遷移・出撃できないようにした。直接出撃の連打による出撃回数重複も拒否。自由任務は本編／襲撃フラグを両方解除して出撃する。

--branches-onlyが終了コード0。15種類の前線操作について画面再表示後・プレイヤー交換後の古い操作を拒否し、旗艦連戦・時間制限戦・無限迎撃の二重出撃防止を追加確認。既存の分岐・保存・入力・報告・日誌検査も通過。Node／DOM代役であり、実ブラウザ・性能・公開反映・Firebase実保存は未検証。本編405任務の再走は今回なし。既存の承認拒否を迂回しない。三層母艦統合・詳細内装・長編化・固有任務・50時間実測など完成条件は未達。

## 2026-12-31：分岐選択の取り消し後・別プレイヤーへの書込みを防止

分岐選択のハンドラーが既存選択の有無だけを確認していたため、閉じた画面から選択保存や出撃説明へ進める欠陥を修正。画面の版・モード・所有者・章・先頭任務の一致を必須にし、取り消し操作も同様に保護。エンディングの継続ボタンも古い画面・別プレイヤー・重複操作を拒否する。

--branches-onlyが終了コード0。全分岐で取り消し後の全選択肢拒否、選択確定後の二重実行／古い取り消し拒否、別プレイヤーへの選択保存拒否を追加確認。エンディング継続の重複・別プレイヤー操作も検証。既存の進行・保存・入力・日誌回帰も通過。Node／DOM代役で、実ブラウザ・性能・公開反映・Firebase実保存は未検証。本編405任務の再走は今回なし。既存の承認拒否は迂回しない。三層母艦統合・詳細内装・長編化・固有任務・50時間実測など完成条件は未達。

## 2026-12-31：出撃・分岐の所有者保護後の本編フル回帰

index blob 9362f821a8b4a467bd230923ab9df619826c13bd とregression blob 8f2b868fbc120385baa63d73ed2416f7939a1598をseed 7331で実行。405任務・90章・3派閥のエンディング到達、後続の旧保存・所有者・復旧・入力・施設・装備・日誌・分岐／出撃の古い操作拒否まで終了コード0。出撃や選択を保護する変更が通常の連続攻略を止めていないことを確認した。今回の変更はこの検証記録のみ。

固定条件のNodeシミュレーションであり、全装備・全難易度や実ブラウザの保証ではない。実機操作／描画性能・公開反映・Firebase実保存復元は未検証。既存の承認拒否を別経路で迂回していない。三層母艦統合・詳細内装・長編化・固有任務・50時間実測など完成条件は引き続き未達。

## 2026-12-31：機体改造の古い購入・換装操作を拒否

機体改造の購入処理が画面モードのみを確認していたため、再表示前や別プレイヤーの古い操作が所持金・装備を変更できる欠陥を修正。主兵装購入／換装、3系統の強化、モジュール・機体編集・戻る操作に画面版と所有者の検査を追加。価格・強化効果・保存形式は変更なし。

--branches-onlyが終了コード0。全改造ボタンの再表示後・別プレイヤーへの古い操作拒否、正常な強化／主兵装購入、重複操作で二重請求や所有重複がないことを検証。初回はテストの共有初期配列に前の検査の変更が残って失敗し、この検査専用の未強化・初期兵装配列で再実行して通過。既存回帰も通過。Node／DOM代役であり、実ブラウザ・性能・公開反映・Firebase実保存は未検証。本編405任務の再走は今回なし。既存の承認拒否を迂回しない。三層母艦統合・詳細内装・長編化・固有任務・50時間実測など完成条件は未達。

## 2026-12-31：強化の購入可否と上限表示を一致

強化工廠6系統は残高不足・Lv5で購入ボタンを無効化。機体改造3系統は最大強化で次の増分を表示せず、未到達時は次の増分と不足コインを表示する。価格・効果・保存形式は変更なし。処理側の購入条件検査も維持。

--branches-onlyが終了コード0。工廠6系統のLv0〜5、機体改造3系統のLv0〜4について価格の1 C不足／一致を検査（102条件）。無効状態、拒否時の保存不変、全額購入時の強化・残高、最大強化表示を確認し、既存回帰も通過。Node／DOM代役による検証で、本編405任務の再走、実ブラウザ操作・描画性能、公開反映、Firebase実保存復元は今回未検証。既存の承認拒否は迂回しない。三層母艦統合・固有任務拡充・50時間実測など完成条件は未達。

## 2026-12-31：改造画面修正後の本編フル回帰

index blob 4ba9fbbbcbd01a15df1335176672364846aae96f、regression blob 26454d14306636f320c6b3bdd5e9939f22eba7d9をseed 7331で実行し、終了コード0。3派閥405任務・90章の連続攻略と3エンディング、各任務後の章／任務番号、旧保存・所有者分離・破損／書込失敗時の復旧、改造9系統102条件を含む後続回帰が通過。今回の変更は検証記録のみ。

固定条件のNode／DOM代役による結果。実ブラウザ操作・描画性能・公開反映・Firebase実保存復元は未検証であり、既存の承認拒否は迂回しない。三層母艦の本編統合、固有作戦・物語の拡充、50時間の実測など完成条件は未達。

## 2026-12-31：機体登録の古い入力を拒否

機体登録の機体型・塗装・登録処理に、プレイヤー所有者・画面版・画面モードの検査を追加。閉じた登録画面や再表示前の入力、別プレイヤーの古い入力による機体変更を防ぎ、登録ボタンの二重処理も拒否する。表示方式・電力制約・価格・保存形式は変更なし。

--branches-onlyが終了コード0。再表示／甲板へ退出／プレイヤー交代の各状態で全機体型・塗装・登録の古い処理による状態変更を拒否。現在の画面での機体型変更、入力中の名前保持、塗装、登録成功と二重登録拒否を追加検証し、既存回帰も通過。Node／DOM代役であり、本編405任務再走・実ブラウザ操作／描画性能・公開反映・Firebase実保存復元は今回未検証。既存の承認拒否は迂回しない。三層母艦統合・固有作戦拡充・50時間実測など完成条件は未達。

## 2026-12-31：艤装と装備セットの古い画面操作を拒否

艤装の購入・取り外し・装備セットへの移動・艦内へ戻る操作を、所有者・画面版・画面モードで保護。装備セットの戻る操作にも同じ検査を追加。艤装専用の版カウンターを画面共通の版へ統一し、閉じた画面や別プレイヤーの古い操作による画面移動を防ぐ。価格・装備効果・保存形式は変更なし。

--branches-onlyが終了コード0。艤装18部品・取り外し・両移動ボタンと装備セットの戻る操作を、再表示／閉鎖／プレイヤー交代後に拒否すること、現在の画面での往復操作が通ることを追加検証。既存の購入・装備・保存・進行回帰も通過。Node／DOM代役であり、本編405任務再走、実ブラウザ操作・描画性能、公開反映、Firebase実保存復元は今回未検証。既存の承認拒否は迂回しない。三層母艦統合・固有作戦拡充・50時間実測など完成条件は未達。

## 2026-12-31：モジュール効果の単位を明確化

艤装の冷却装置を内部小数値から「主兵装の連射間隔12%／25%／6%短縮」へ修正。弾頭は装着後の基礎攻撃力に対する倍率（11倍／15倍／9倍、標準8倍）、推進器は重量減速前の加算、索敵距離はmを表示する。価格・戦闘計算・装備制約・保存形式は変更なし。

--branches-onlyが終了コード0。表示単位と冷却3部品×主兵装3種の実戦処理による発射間隔を照合し、既存回帰も通過。Node／DOM代役による検証で、本編405任務再走・実ブラウザ操作／描画性能・公開反映・Firebase実保存復元は今回未検証。既存の承認拒否は迂回しない。三層母艦統合・固有作戦拡充・50時間実測など完成条件は未達。

## 2026-12-31：購入前の換装性能比較

全18モジュールのカードにHP・シールド・速度・索敵距離の「現在 → 換装後」を追加。同系統の既存部品を置き換えた差分と重量による速度低下、派閥補正・機体型・改造レベルを反映する。比較表示は小数2桁までとし、価格・戦闘性能・保存形式は変更しない。

--branches-onlyが終了コード0。3派閥×3機体×18部品×未装備／既存6系統装備の324条件で、購入・換装処理後の実際の性能関数と事前表示が一致し、プレビューが保存状態を変更しないことを検証。既存回帰も通過。Node／DOM代役であり、本編405任務再走・実ブラウザでの可読性と操作／描画性能・公開反映・Firebase実保存復元は今回未検証。既存の承認拒否は迂回しない。三層母艦統合・固有作戦拡充・50時間実測など完成条件は未達。

## 2026-12-31：艤装の系統別絞り込み

全18部品を「すべて／装甲／推進／索敵／防壁／冷却／弾頭」で切替可能にした。各系統は3部品を表示し、購入・取り外し後も選択を維持する。表示対象外の部品の古い操作や、再表示・閉鎖・別プレイヤーの古い絞り込み操作は拒否。絞り込み状態は保存データへ追加せず、価格・装備制約・戦闘性能は変更なし。

--branches-onlyが終了コード0。6系統それぞれの対象ID、絞り込みによる保存状態不変、購入／取り外し後の維持、全18部品への復帰、古い購入・絞り込み操作の拒否と既存回帰を確認。Node／DOM代役であり、本編405任務再走・実ブラウザでの可読性／操作／描画性能・公開反映・Firebase実保存復元は今回未検証。既存の承認拒否は迂回しない。三層母艦統合・固有作戦拡充・50時間実測など完成条件は未達。


## 2026-12-31：第8章「誰もいない税関」の派閥別作戦

既存の4任務×3派閥を、救助住民の領収証／返送荷札と薬／独立した台帳原本を調べる12本の固有説明・帰還会話へ更新。3地点の調査目標名、スミレ・アケビ・コハクの護衛対象名を設定し、航海日誌から全4任務を再生できる。既存の章末会話も保持。任務数・戦闘ルール・報酬・時間・保存形式は変更せず、長時間化の達成とは扱わない。

seed 7331のフル回帰が終了コード0。405任務・90章・3派閥エンディングの連続シミュレーションと既存回帰に加え、第8章12任務の実出撃データ、調査地点名・座標、護衛対象名、任務途中の保存解析、全会話再生と日誌復帰を確認。Node／DOM・描画代役による結果で、実ブラウザ操作・描画性能、実ユーザーの旧セーブ移行、Firebase実保存復元、公開反映は未検証。既存の承認拒否は迂回していない。STARFALL専用アカウントは変更なし。三層母艦統合、固有の戦闘・作戦構成の拡充、50時間実測など完成条件は未達。


## 2026-12-31：第7章の選択を第8章の調査へ接続

住民救助／命令原本確保のどちらを選んでも第8章の調査説明が同じだったため、3派閥それぞれに選択後の18段落を追加。救助側は生存者の証言を独立した記録で裏付け、原本側は命令と執行履歴を照合し、救助船の負傷も報告に残す。初回調査・証拠の護衛・章末報告へ反映し、日誌再生も同じ選択を参照する。選択記録のない旧セーブには既存の説明を維持し、選択を補完しない。変更は物語の連続性であり、4任務の構成・目標座標・報酬・戦闘時間・保存形式は変更なし。

--branches-onlyが終了コード0。3派閥×救助／原本／選択記録なしの9条件で、反対ルートの混入防止、保存解析・復元後の説明一致、護衛出撃への引継ぎ、8場面の章再生と進行不変、戦闘設定不変を追加検証。既存の進行・保存・入力・装備回帰も通過。今回の本編405任務再走はなし。Node／DOM代役による検証であり、実ブラウザ操作・描画性能、実ユーザーの旧セーブ移行、Firebase実保存復元、公開反映は未検証。既存の承認拒否は迂回しない。三層母艦統合、固有の作戦構成、50時間実測など完成条件は引き続き未達。


## 2026-12-31：探索地図に調査・護衛対象の高度差を表示

前後左右の投影だけでは上下に離れた目標を判別できなかったため、調査地点と護衛艇に実距離・相対高度（上／下／同高度）を追加。探索地図の目標名の下と、一時停止中の目標説明に表示する。距離は3次元座標から計算し、移動後の位置を反映。戦闘中の短いHUD、敵の索敵範囲、回収順序、進行・報酬・アカウントは維持。

--branches-onlyが終了コード0。真上40 m、下30 m・前後40 mの実距離50 m、同高度への移動、回収済み目標の除外、護衛艇と自由任務の汎用名、地図描画命令・一時停止表示・保存不変を追加検証。既存回帰も通過。本編405任務再走は今回なし。Node／DOM・Canvas代役による検証であり、実ブラウザでの読みやすさ・操作・描画性能、実ユーザーの旧セーブ移行、Firebase実保存復元、公開反映は未検証。既存の承認拒否は迂回しない。三層母艦統合・固有作戦拡充・50時間実測など完成条件は未達。


## 2026-12-31：本編の別選択ルートを全章連続検証

連続攻略テストの分岐が先頭選択肢に固定されていたため、STARFALL_TEST_CHOICE=0／1で各分岐の選択を指定できるようにした（既定0、不正値は実行前に拒否）。選択確定時とエンディング後の保存再読込時に、3か所の選択が指定どおり保持されることも検査する。変更は回帰テストとこの記録のみ。

index blob d9bc7cfb5e5a725b63d84a225288b565ffae0f96をseed 7331・choice 1で実行し、405任務・90章・3派閥のエンディングと後続回帰まで終了コード0。第7・13・19章で毎回2番目を選ぶ経路であり、分岐の全組合せや全装備・難易度の攻略保証ではない。不正なchoice 2は想定どおり終了コード1で拒否。前回の未完了検証を成功扱いせず、今回再実行した結果を記録した。

Node／DOM・描画・通信代役による検証。実ブラウザ操作・性能、実ユーザーの旧セーブ移行、Firebase実保存復元、公開反映は未検証。既存の承認拒否は迂回しない。三層母艦統合・固有作戦拡充・50時間実測など完成条件は未達。


## 2026-12-31：談話室の古い操作による選択・担当変更を防止

支援担当の指名、仲間の記録の再生・戻る、会話の回答・保留を、画面版・モード・プレイヤー所有者で保護。閉じた画面や別プレイヤーの古い操作から担当変更、会話選択の保存、画面遷移ができないよう修正した。会話内容・開放条件・支援効果・保存形式は変更なし。

--branches-onlyが終了コード0。談話室／記録画面の再表示・退出・プレイヤー交代後、3人の初回会話を保留／再表示／プレイヤー交代した後の古い全選択肢・保留操作を拒否することを確認。正常な指名・選択保存・記録画面への復帰、二重回答拒否と既存回帰も通過。本編405任務再走は今回なし。Node／DOM代役の検証であり、実ブラウザ操作・描画性能、実ユーザーの旧セーブ移行、Firebase実保存復元、公開反映は未検証。既存の承認拒否は迂回しない。三層母艦統合・固有作戦拡充・50時間実測など完成条件は未達。


## 2027-01-01：談話室の開放済み未読会話を案内

談話室の入口案内・艦内地図の施設一覧・「仲間の記録」ボタンに、新しい会話の件数を表示。現在の章と同じ仲間の前話読了条件を満たす未読会話だけを数え、未開放の題名は表示しない。保留では件数を維持し、回答後は次話の開放も含めて再計算する。会話・報酬・章進行・専用アカウント・保存形式は変更なし。

--branches-onlyが終了コード0。章条件／前話条件、回答0と1、保留・再生・保存復元・全話読了、入口と地図の案内、表示による保存不変と既存回帰を確認。本編405任務再走は今回なし。Node／DOM・Canvas代役の検証であり、実ブラウザ操作・描画性能、実ユーザーの旧セーブ移行、Firebase実保存復元、公開反映は未検証。既存の承認拒否は迂回しない。三層母艦統合・固有作戦拡充・50時間実測など完成条件は未達。


## 2027-01-01：支援の使用条件とボタン表示を統一

支援が効果を発揮しない状態でも押せる表示だったため、装甲満タン・盾満タン・装填済・使用済・未合流を区別して無効化。使用可能時は補修／防壁／装填支援を表示し、説明と読み上げ用ラベルに担当者・効果・使用条件を設定。Fキーとボタンが同じ使用条件を参照する。回復量・待機解除・1出撃1回の制約、章進行、専用アカウント、保存形式は変更なし。

seed 7331・choice 0のフル回帰が終了コード0。405任務・90章・3派閥エンディングの連続シミュレーションと既存回帰を通過。追加検証は3人の満タン／待機なし時の非消費、使用可能表示、部分補修の上限、誘導弾のみ／回避のみの待機解除、休止中・未合流時の拒否、使用直後の無効化と次回出撃のリセット、保存状態不変。Node／DOM・描画・通信代役の検証であり、実ブラウザ操作・表示・性能、実ユーザーの旧セーブ移行、Firebase実保存復元、公開反映は未検証。既存の承認拒否は迂回しない。三層母艦統合・固有作戦拡充・50時間実測など完成条件は未達。


## 2027-01-01：敵戦闘機21機種・敵機図鑑・モジュール外装（大型更新の初回実装）

敵戦闘機を針翼／鎌翼／環翼の3系列×迎撃・高速・エース・重装・突撃・分離・修復の7役割、計21機種の固有名・モデルへ変更。翼と胴体、推進器、役割別の装備形状を分け、通常出現と戦闘中の名称表示に接続した。行動・耐久・出現頻度は既存の7分類を継承しており、21種類の新AIや新攻撃を追加したものではない。大型艦の追加ではない。

前線選択の「敵機図鑑」で遭遇済み機体の3Dモデルを左右・上下から確認し、武装・行動・対処・遭遇数・撃破数を閲覧できる。未遭遇は未確認表示。enemyLogを保存し、旧セーブは空欄から開始、過去の撃破数から機種別記録を捏造しない。分離子機も高速型の外観・記録へ統一し、同一撃破の図鑑二重加算を防止。

装甲・推進・索敵・防壁・冷却・弾頭の18モジュールを自機モデルに追加。追加装甲、ノズル、アンテナ、投射器、放熱フィン、発射管を装着部品に合わせて生成し、レールガン／イオン砲も外観反映。艤装の「外観プレビュー」は購入・装備変更なしの試着で、購入・取り外し・装備セット・改造画面・格納庫・出撃・保存復元で現在装備に戻す。NPCへ装備を流用しない。

seed 7331・choice 0のフル回帰が終了コード0（405任務・90章・3派閥エンディングと既存回帰）。追加で21モデルの形状データ差・有限座標、自然出現による全機種登録、行動との一致、分離子機、記録復元と不正記録拒否、未遭遇制限、図鑑回転・退出・古い操作の拒否、18部品×3機体型、試着の保存不変・退出時復元、購入・取り外し・出撃時の装着を検証。

Node／DOM・描画・通信代役の結果であり、実ブラウザでの見栄え・操作・描画性能、実ユーザーの旧セーブ移行、Firebase実保存復元、公開反映は未検証。既存の承認拒否は迂回していない。形状データ検査を目視品質確認とは扱わない。21機種の個別攻撃・編隊戦術の拡張、実画面での全外装の干渉・プレビュー可読性・性能点検が残る。三層母艦統合・固有作戦拡充・50時間実測も未達であり、大型更新全体の完成とはしない。変更はstarfall配下のみ、専用アカウント・旧クラウド記録は変更なし。


## 2027-01-01：敵戦闘機の系列別射撃

21機種の既存7役割に加え、3系列の射撃を区別。針翼は112 m/sの単射、鎌翼は94 m/sの左右双連射、環翼は78 m/sの扇状三連射。基準発射間隔は斉射数に合わせて1／2／3倍とし、平均発射数の単純な増加を避けた。耐久・接近行動・出現頻度・章任務数・報酬は維持。旗艦など図鑑対象外は従来の単射のまま。図鑑に各射撃の説明と対処を反映した。各機種固有AI21種類の完成とは扱わない。

seed 7331・choice 0のフル回帰が終了コード0。405任務・90章・3派閥エンディングと既存回帰を通過。21機種の弾数・速度・左右対称の拡散、真上への照準、ゼロ距離での発射抑制、旗艦の弾速維持、図鑑説明一致を追加検証。Node／DOM・描画・通信代役の結果であり、実ブラウザ操作・難易度の体感・描画性能・公開反映・実ユーザー旧セーブ移行・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。外観の目視品質、個別攻撃・編隊戦術、三層母艦統合、50時間実測など完成条件は未達。専用アカウント・旧クラウド記録は変更なし。


## 2027-01-01：モジュール外装の専用確認画面

艤装一覧の外観プレビューを専用画面へ変更し、左右30度ずつの回転、上下角度の切替、試着と現在装備の比較を追加。部品一覧へ戻ると現在装備を再表示し、選択中の分類を維持する。所持品にも「未購入」と表示していた文言を修正。購入・装備・保存は変更せず、出撃開始時も保存中の装備から自機外装を再生成する。閉じた確認画面の古い操作は無効。

--branches-onlyが終了コード0。回転・上下角度、試着／現在装備の比較、武器外観の維持、保存内容不変、場面オブジェクトの表示状態、退出後の古い操作拒否、一覧復帰と出撃での現在装備復元、既存の21敵機・図鑑・54部品機体組合せ・射撃・保存・入力回帰を確認。本編405任務の再走は今回なし。Node／DOM・描画・通信代役による検証であり、実ブラウザの見栄え・操作・性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。外装の実画面点検、個別攻撃・編隊戦術、三層母艦統合、固有作戦拡充、50時間実測など完成条件は未達。変更はstarfall配下のみ。


## 2027-01-01：修復型による撃破済み敵の復活を防止

修復型の範囲回復が撃破処理より先に実行され、耐久0以下の敵や撃破された修復型まで対象としていた問題を修正。修復側と対象の双方を耐久が正の機体に限定した。従来の90未満の射程、秒間12回復、最大耐久上限、自己回復と旗艦の除外は維持。

seed 7331・choice 0のフル回帰が終了コード0。405任務・90章・3派閥エンディングと既存回帰を通過。耐久0／負値の対象が復活しないこと、撃破済み修復型が回復しないこと、射程境界・回復量・上限・旗艦除外を追加検証。Node／DOM・描画・通信代役による結果であり、実ブラウザ操作・描画性能、実ユーザー旧セーブ移行、Firebase実保存復元、公開反映は未検証。既存の承認拒否は迂回しない。外装の目視品質・編隊戦術・三層母艦統合・固有作戦拡充・50時間実測など完成条件は未達。変更はstarfall配下のみ、専用アカウントと旧クラウド記録は変更なし。


## 2027-01-01：敵機図鑑の系列・役割絞り込み

3系列と7役割で図鑑を絞り込み、表示機種数と確認済み数を表示。詳細から戻っても条件を保持し、未遭遇機の詳細制限を維持。退出済み画面の古い操作は無効。保存形式・戦闘・報酬・アカウントには変更なし。

--branches-onlyが終了コード0。全21組合せ、系列単独、詳細からの条件復元、不正条件のリセット、退出後の操作拒否と既存回帰を確認。初回はテスト側が前線画面の内部モード名を誤記して失敗し、sortieへ訂正後に再実行して通過。本編405任務再走は今回なし。実ブラウザ操作・描画性能・公開反映・実ユーザー旧セーブ移行・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体・三層母艦統合・50時間実測などの完成条件は未達。


## 2027-01-01：撃破効果の二重実行を防止

onKillの再実行防止を図鑑だけから撃破効果全体へ拡張。同じ敵への重複呼び出しで分離子機・ドロップ・バーストゲージ・エース撃破数が重複しないようにした。通常プレイでの重複発生経路を再現したという意味ではなく、関数を重複実行して確認した保護修正。異なる敵の初回撃破は従来どおり処理する。

--branches-onlyが終了コード0。エース・重装・分離・旗艦・通常機の3回呼び出し、異なる2機の独立加算と既存回帰を確認。本編405任務の再走は今回なし。実ブラウザ操作・描画性能・公開反映・実ユーザー旧セーブ移行・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、三層母艦統合、固有作戦拡充、50時間実測など完成条件は未達。starfall配下のみ変更し、専用アカウントと旧クラウド記録は変更なし。


## 2027-01-01：戦闘中の敵機識別表示

指定中または照準内の戦闘機に、図鑑と共通の機種コード・系列名・射撃方式を2行目として表示。3系列の単射／双連射／扇状三連射を戦闘中に区別できるようにした。それ以外の敵や回収目標は従来の1行表示を維持。旗艦・防壁装置に戦闘機情報は付けない。攻撃・照準判定・報酬・保存・専用アカウントは変更なし。

--branches-onlyが終了コード0。21機種の図鑑との一致、図鑑対象外の除外、2行の描画呼出しと15px間隔、既存の1行表示、既存回帰を確認。本編405任務の再走は今回なし。Canvas代役による検査であり、実ブラウザでの文字の重なり・可読性・性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、三層母艦統合、固有作戦拡充、50時間実測など完成条件は未達。


## 2027-01-02：撃破済み・自爆済み敵の行動停止

敵の行動ループ開始時と突撃接触の処理直後に耐久を確認し、耐久0以下なら移動・照準候補・射撃へ進ませないよう修正。突撃機が自爆した同じフレームに追加射撃する問題を防いだ。接触ダメージ量・撃破報酬・図鑑・専用アカウント・章任務数は変更なし。

--branches-onlyが終了コード0。戦闘更新関数を実行し、耐久0と負値の敵が射撃・ロック対象化しないこと、近距離の突撃機が接触後に射撃しないこと、次フレームで接触ダメージが繰り返されないこと、既存回帰を確認。本編405任務再走は今回なし。Node／DOM・描画・通信代役による結果であり、実ブラウザ操作・描画性能・公開反映・実ユーザー旧セーブ移行・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、三層母艦統合、固有作戦拡充、50時間実測など完成条件は未達。


## 2027-01-02：別分岐の本編通し検証と図鑑保存の検査強化

本編通しテストの各任務終了時に実際のparseSaveを通し、enemyLogが現在状態と完全一致することを検査。エンディング後もJSON.parseだけでなくparseSaveで復元し、図鑑記録の保持を確認するよう変更した。ゲーム本体は変更なし。

index blob 2e3cabe92d0eec2bfdbcf19466e4919b7044aebeをseed 7331・choice 1で検証。従来テストと強化後テストの双方が終了コード0。強化後は405任務・90章・3派閥エンディング、各任務の保存検証、終了後の分岐と図鑑復元、既存回帰を通過。終了時の確認済み敵機数は派閥順20／20／18であり、この攻略経路で21種すべてを発見できたとはしない。choice 1は各分岐で2番目を選ぶ経路で、全組合せ攻略ではない。

Node／DOM・描画・通信代役の結果。実ブラウザ操作・描画性能・公開反映・実ユーザー旧セーブ移行・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、三層母艦統合、固有作戦拡充、50時間実測など完成条件は未達。


## 2027-01-02：指定役割の敵機生成を統一

spawnのforcedRoleが外観だけに反映され、行動フラグ・耐久・拡大率は出現順依存だった不整合を修正。決定した役割をモデル・各フラグ・耐久・大きさで共用する。通常出現順は維持し、不正な指定は通常出現へ戻す。旗艦には役割指定を適用しない。分離子機の耐久60・縮小率0.9の個別調整は維持。既存の分離処理は従来も生成後にフラグを修正しており、今回の変更を新しい敵AI追加とは扱わない。

--branches-onlyが終了コード0。7役割×22出現カウンタでモデル・行動・耐久一致、不正値・旗艦除外、既存の自然出現21機種・分離子機ほか回帰を確認。本編405任務再走は今回なし。実ブラウザ操作・描画性能・公開反映・実ユーザー旧セーブ移行・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、固有作戦・編隊戦術、三層母艦統合、50時間実測など完成条件は未達。変更はstarfall配下のみ。


## 2027-01-02：図鑑モデルを同じ角度で連続確認

敵機詳細に前／次の機体ボタンを追加。現在の絞り込みに含まれる遭遇済み機体だけを移動し、回転・上下角度を保って外形を比較できる。先頭・末尾・1機のみの場合は該当操作を無効化。図鑑一覧へ戻ると条件を維持する。未遭遇機の開放や保存変更は行わない。

--branches-onlyが終了コード0。未遭遇を飛ばした移動、別系列の除外、角度保持、両端・単独機体、古い操作拒否、一覧復帰、保存不変と既存回帰を確認。本編405任務再走は今回なし。実ブラウザの見栄え・可読性・操作・性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、固有作戦・編隊戦術、三層母艦統合、50時間実測など完成条件は未達。


## 2027-01-02：自動追尾・援護攻撃も生存中の敵だけを対象化

手動目標選択と敵自身の行動に続き、自動追尾とfoes（援護ドローン・斉射の対象抽出）でも耐久0以下の敵を除外。撃破処理待ちの機体へ視点や援護攻撃が向く不整合を修正。移動入力による追尾解除、追尾OFF、射程・旗艦防壁・防壁装置の既存条件は維持。

seed 7331・choice 0のフル回帰が終了コード0。405任務・90章・3派閥エンディング、各任務保存の図鑑一致と終了後復元、既存回帰を通過。追加で耐久0／負値と生存機の混在、死体のみ、自動追尾方向、援護対象、射程・防壁条件、手動移動・追尾OFFを確認。Node／DOM・描画・通信代役の結果であり、実ブラウザ操作・描画性能・公開反映・実ユーザー旧セーブ移行・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、編隊戦術・固有作戦、三層母艦統合、50時間実測など完成条件は未達。

## 2027-01-02：敵機図鑑の収集状況を絞り込み

全記録／未確認／遭遇済み未撃破／撃破済みを追加。既存の系列・役割条件と組み合わせられ、詳細画面の前後移動も該当する遭遇済み機体に限定。一覧へ戻ると条件を保持する。図鑑記録・保存形式は変更しない。

--branches-onlyが終了コード0。未確認18機種、遭遇済み未撃破2機種、撃破済み条件、系列・役割との組合せと0件、詳細移動と復帰、古い操作拒否、不正条件の初期化、保存不変、既存回帰を確認。本編405任務再走は今回なし。Node／DOM・描画・通信代役の結果であり、実ブラウザ操作・描画性能・公開反映・実ユーザー旧セーブ移行・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、編隊戦術・固有作戦、三層母艦統合、50時間実測など完成条件は未達。

## 2027-01-02：レールガン貫通処理の生存条件を明示

貫通ダメージ処理をrailPierceへ切り出し、耐久0以下の機体を除外。従来のMath.max(1, ...)に破壊済み機体を渡すと耐久1へ戻る潜在的不整合を防止した。通常戦闘での再現は未確認。主目標・旗艦の除外、射程・射角、生存する巻き込み対象の耐久を最低1に留める仕様は維持。

--branches-onlyが終了コード0。実処理に生存機・瀕死機・耐久0／負値・主目標・旗艦・射角外・射程外を渡し、対象判定と耐久値を確認。既存回帰も通過。本編405任務再走は今回なし。Node／DOM・描画・通信代役の結果であり、実ブラウザ操作・描画性能・公開反映・実ユーザー旧セーブ移行・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、固有作戦・編隊戦術、三層母艦統合、50時間実測など完成条件は未達。

## 2027-01-02：各任務後の実読み込み再開を通し検証

本編回帰テストを強化し、最終任務以外の各任務後に保存済みJSONをparseSave→startで再開。章・任務番号・コイン・経験値・強化・武器・所有武器・部品・装着・分岐・支援仲間・図鑑・戦績を再開前と比較する。ゲーム本体は変更なし。

index blob f105c25aa1d3a7364600e1a723bdf439145d20a8をseed 1927・choice 1で確認。従来テストと強化後テストの双方が終了コード0。強化後は405任務・90章・3派閥エンディング、402回の途中再開、各任務保存と終了後復元、既存回帰を通過。確認済み機種数は派閥順21／19／20。全分岐組合せや全派閥での全機種収集達成ではない。

Node／DOM・描画・通信代役の結果。実ブラウザ操作・描画性能・公開反映・実ユーザー旧セーブ移行・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、固有作戦・編隊戦術、三層母艦統合、50時間実測など完成条件は未達。

## 2027-01-02：外観プレビューに換装候補の性能を併記

モジュール外観プレビューに候補名・固有効果・換装後の電力／重量／HP／シールド／速度／索敵比較と購入・装着不可理由を表示。現在装備との外観切替中も「比較候補」を明示して数値を維持する。購入・装備変更・保存は行わず、既存の回転・上下確認・一覧復帰を維持。

--branches-onlyが終了コード0。18部品すべてで効果・換装比較・コイン不足理由の表示、現在装備との比較と一覧復帰、保存状態不変、既存回帰を確認。本編405任務再走は今回なし。実ブラウザでのパネル可読性・機体の見やすさ・操作・性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、固有作戦・編隊戦術、三層母艦統合、50時間実測など完成条件は未達。

## 2027-01-02：装備セットと外装の連動回帰を追加

空装備＋6系統同時装着の2構成を3スロットへ保存し、3機体型それぞれで0→1→2→1→0の順に切替。保存済みセットの読み込み、武器外装の切替・残留除去、モジュール外装の完全一致、コイン不変・容量内、再開後のHP／シールド／速度／索敵／冷却／誘導弾効果、出撃後の外装を検査する回帰を追加。今回の検証範囲では不整合は見つからず、ゲーム本体は変更なし。

--branches-onlyが終了コード0。15回のセット適用・再開・出撃と既存回帰を通過。全装備組合せの網羅や本編405任務再走ではない。Three.jsオブジェクト構造と状態値の検証であり、実ブラウザの見栄え・装備同士の干渉・操作・性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、固有作戦・編隊戦術、三層母艦統合、50時間実測など完成条件は未達。

## 2027-01-02：優先目標切替の通知に機種と役割を表示

戦闘中の優先目標指定通知を、汎用の「敵機」から図鑑の機体番号・名称・役割へ変更。防壁装置・指揮艦の表示、追尾OFF時の手動照準案内、自動目標選択へ戻す動作は維持。目標候補の判定や戦闘性能は変更なし。

--branches-onlyが終了コード0。21機種すべてで実際のcycleTargetを呼び、選択対象・機体番号・名称・役割・追尾OFF案内・自動選択復帰を確認。特殊目標の名称と既存回帰も通過。本編405任務再走は今回なし。実ブラウザでの通知の長さ・可読性・操作・性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、固有作戦・編隊戦術、三層母艦統合、50時間実測など完成条件は未達。

## 2027-01-02：敗北・撤退時の敵機図鑑保存を検証

回帰テストに、通常任務の敗北と生存戦からの撤退で遭遇・撃破記録を保存し、parseSave→start後も保持する検査を追加。7役割を生成し、撃破記録を付けた状態でfinishを実行。結果処理の二重呼出しによる保存変更がないこと、章・任務進行が変わらないこと、復元後の図鑑件数も検査した。今回の範囲では不整合は見つからず、ゲーム本体は変更なし。

--branches-onlyが終了コード0。追加検査と既存回帰を通過。本編405任務再走は今回なし。Node／DOM・描画・通信代役の結果。実ブラウザ操作・描画性能・公開反映・実ユーザー旧セーブ移行・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、固有作戦・編隊戦術、三層母艦統合、50時間実測など完成条件は未達。

## 2027-01-02：修復機の編隊連携を回帰検証

実際のspawnで修復機2機と残り6役割を生成し、回復の重複加算、修復機同士の回復、自機回復の除外を検査。1秒を1・30・60・144分割した場合の回復量一致、配列順序の反転、修復機撃破後の回復量減少、距離90の境界、役割ごとの最大HP、図鑑記録不変も検査した。今回の範囲では不整合は見つからず、ゲーム本体は変更なし。

--branches-onlyが終了コード0。追加検査と既存回帰を通過。本編405任務再走は今回なし。フレーム間隔の検査は数値処理の検証であり実測FPSではない。Node／DOM・描画・通信代役の結果で、実ブラウザ操作・描画性能・公開反映・実ユーザー旧セーブ移行・Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体、固有作戦・編隊戦術、三層母艦統合、50時間実測など完成条件は未達。

## 2027-01-02：修復機図鑑の戦術説明を具体化

3系列の修復機図鑑に毎秒12 HP・距離90 m未満・生存機のみ・自機と指揮艦の除外・複数機の重複回復・最大HP上限を明記。距離と回復量は戦闘処理と説明で共通定義を使い、数値の食い違いを防ぐ。戦闘バランスは変更なし。

--branches-onlyが終了コード0。3機種の図鑑説明と既存の編隊回復検査を含む重点回帰が通過。本編405任務再走は今回なし。Node上の代役環境の検証であり、実ブラウザの表示・操作・性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体と50時間実測の完成条件は未達。

## 2027-01-02：直近更新後の全章自動回帰

index.htmlのblob bd2f9ad3084b500676a2c2cd144594032bea665aを対象に、seed=1927・分岐選択=1で回帰テスト全体を実行し終了コード0。3派閥の計405任務・90章・3エンディング、各非最終任務後の保存再開、章内任務進行を検査。最近追加した外装セット、図鑑、修復編隊の重点回帰も通過。今回ゲーム本体とテストの変更はなし。

これはNode上の自動戦闘・DOM／描画／通信代役による検証であり、手動での全章攻略・難易度評価・50時間の実測ではない。実ブラウザ操作・描画性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。固有作戦の充実、三層母艦統合など大型更新の完成条件は未達。

## 2027-01-02：敵機図鑑の詳細に遭遇・撃破記録を表示

3D機体詳細にも遭遇数・撃破数を表示し、前後の機体へ移動しながら収集記録を確認できるようにした。既存の外観・回転操作・絞り込み復帰は維持。

--branches-onlyが終了コード0。3系列をまたぐ詳細切替で件数表示と保存状態不変を検査し、既存回帰も通過。今回は全章再走なし。実ブラウザでの可読性・描画性能・操作、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体・50時間実測の完成条件は未達。

## 2027-01-02：装備セットから戻る際の艤装絞り込みを保持

艤装で選択した部品系統が装備セット画面から戻ると解除されていたため、保存・改名・適用による画面更新後も元の系統へ戻るよう修正。セーブ形式・装備性能は変更なし。

--branches-onlyが終了コード0。装甲に絞り込み→セット保存→改名→適用→艤装復帰を実行し、他系統が混入しないことと既存回帰を確認。今回は全章再走なし。実ブラウザ操作・描画性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体・50時間実測の完成条件は未達。

## 2027-01-02：空の装備セット表示を明確化

保存済みセットのモジュール欄が空文字だった箇所を「モジュール未搭載」に変更し、「未登録」のスロットと区別。武器・性能・保存形式は変更なし。

--branches-onlyが終了コード0。未登録→空装備保存→装甲装着→空セット適用で表示の区別とモジュール解除を検査し、既存重点回帰も通過。今回は全章再走なし。実ブラウザ操作・描画性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体と50時間実測は未達。

## 2027-01-02：全モジュールの購入境界と無料換装を検証

18部品それぞれで価格より1 C不足時の理由表示・購入拒否・状態不変、価格ちょうどでの購入、取り外し後の残高0 Cでの無料再装着、所持品の重複防止、保存再開後の所持・搭載・残高を検査する回帰を追加。今回の範囲では不整合は見つからず、ゲーム本体は変更なし。

--branches-onlyが終了コード0。追加検査と既存重点回帰が通過。今回は全章再走なし。Nodeの代役環境であり、実ブラウザ操作・描画性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体・50時間実測は未達。

## 2027-01-02：図鑑に撃破済み機種の収集進捗を表示

敵戦闘機図鑑の全体概要に「撃破済み n / 21機種」を追加。同じ機種の複数撃破は1機種として数え、一覧の絞り込み中も全体の進捗を維持。既存記録から計算し、セーブ形式は変更なし。

--branches-onlyが終了コード0。未撃破・重複撃破・系列絞り込み・保存再開・全21機種撃破時の表示と既存重点回帰が通過。今回は全章再走なし。実ブラウザ操作・描画性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体・50時間実測は未達。

## 2027-01-02：冷却・弾頭の換装前後を比較表示

モジュール一覧と外観プレビューの換装比較に連射間隔短縮率（%）と誘導弾倍率を追加。冷却装置・弾頭を交換する場合も、候補単体の効果だけでなく現在装備との差を表示する。性能・購入条件・セーブ形式は変更なし。

--branches-onlyが終了コード0。既存の324通り（3派閥×3機体型×2装備状態×18候補）の比較検査を6項目へ拡張し、実際に購入・装着した結果との一致と既存重点回帰が通過。今回は全章再走なし。実ブラウザの可読性・操作・描画性能、公開反映、実ユーザー旧セーブ移行、Firebase実保存復元は未検証。既存の承認拒否は迂回しない。大型更新全体・50時間実測は未達。
