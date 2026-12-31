# RCM: Unreal Engine 5 prototype (Phase 1, task 1)

A realistic online first-person shooter. This first task contains:

- the project structure
- a networked first-person character: walk, sprint, crouch, slide, jump, mantle and aim down sights (ADS)
- one assault rifle, the **Corvex AR-7** (an original name and design), with a learnable recoil pattern, spread, bullet drop, damage falloff, headshots and reloads
- server-authoritative hits, a test range with target dummies, and a simple HUD

All of it is C++. You don't need any art, Blueprints or `.uasset` files to run it. Stand-in shapes are built from the engine's own cubes and cylinders.

> **Status:** this code was written without Unreal Engine (it isn't installed where the code was written), so it **has not been compiled or played yet**. Expect a few compile fixes on the first build. Send me the error lines and I'll fix them.

---

## 1. What you need

| | |
| --- | --- |
| Unreal Engine | **5.5** (from the Epic Games Launcher) |
| Windows | Visual Studio 2022 with the **Game development with C++** workload, plus the **.NET desktop** workload (for UnrealBuildTool) |
| Mac | Xcode 15 or later |
| Git | Git LFS for future `.uasset` and `.umap` files (`git lfs install`) |

## 2. First run

1. Copy or clone the repo. The project is in `unreal/rcm/`.
2. Right-click `RCM.uproject` and choose **Generate Visual Studio project files**. On Mac, use **Services → Generate Xcode Project**.
3. Open `RCM.sln`. Set the configuration to **Development Editor** and the platform to **Win64**, then build the `RCM` project (Ctrl+Shift+B).
   - You can also double-click `RCM.uproject` and click **Yes** when it asks to rebuild the modules.
4. When the editor opens, choose **File → New Level → Basic**. Save it as `Content/Maps/L_Range`.
5. Choose **Edit → Project Settings → Maps & Modes**. Set **Editor Startup Map** and **Game Default Map** to `L_Range`. **Default GameMode** is already `RCMGameMode`, set in `Config/DefaultEngine.ini`.
6. Press **Play**. You spawn on the test range, built from cubes when the game starts. It has:
   - a target lane with dummies at 10, 25 and 50 m (the yellow-headed blue cylinders; one of them strafes)
   - a row of ledges on the left: 40 cm (a step), 70, 100, 140 and 180 cm, plus 230 cm, which is too tall
   - a slide lane with a ramp on the right
   - cover boxes

## 3. Controls

| Action | Keyboard and mouse | Gamepad |
| --- | --- | --- |
| Move | W A S D | Left stick |
| Look | Mouse (raw input, no smoothing) | Right stick (dead zone 0.12, response curve) |
| Sprint | Left Shift (hold; toggle with `RCMToggleSprint`) | L3 / left stick click |
| Crouch / slide | C or Left Ctrl (toggle; hold with `RCMToggleCrouch`). Press while sprinting to slide. | B / Circle |
| Jump / mantle | Space. Facing a ledge from 46 to 200 cm, it mantles. | A / Cross |
| Aim down sights | Right mouse (hold) | LT / L2 |
| Fire | Left mouse | RT / R2 |
| Reload | R | X / Square |
| Console | ` (backquote) | |

Console commands are saved to your own `Game.ini`:

| Command | What it does |
| --- | --- |
| `RCMSens 0.045` | Mouse sensitivity in degrees per mouse count. 0.045 is about 29 cm per 360° at 800 DPI. |
| `RCMFov 90` | Field of view at the hip, from 70 to 120 |
| `RCMToggleSprint`, `RCMToggleCrouch`, `RCMToggleAim`, `RCMInvertY` | Switch between hold and toggle, or invert the look |
| `RCMDamageNumbers` | Damage numbers on or off |
| `RCMDebug` | Shows or hides the debug panel (movement state, speed, spread, ping) |
| `rcm.Tracers 0` / `1` | Prototype bullet tracers (debug lines) |

## 4. How the code is laid out

```
unreal/rcm/
├── RCM.uproject
├── Config/
│   ├── DefaultEngine.ini   game mode, "Weapon" trace channel, 60 Hz server tick, rendering
│   ├── DefaultGame.ini     player settings (sensitivity, FOV, toggles), test-range switch
│   └── DefaultInput.ini    raw mouse, Enhanced Input
└── Source/
    ├── RCM.Target.cs, RCMEditor.Target.cs, RCMServer.Target.cs
    └── RCM/
        ├── RCM.Build.cs, RCM.h/.cpp        module, log category, ECC_RCMWeapon
        ├── Core/RCMHelpers.h               hitbox and stand-in helpers
        ├── Input/RCMInputSet               Enhanced Input actions and key bindings, made in code
        ├── Movement/RCMCharacterMovementComponent   sprint, slide, mantle, ADS speed (predicted)
        ├── Character/RCMCharacter          camera, full-body view, hitboxes, input, death
        ├── Weapons/RCMWeapon               Corvex AR-7: firing, recoil, ballistics, server checks
        ├── Combat/RCMHealthComponent       server health and regeneration
        ├── Game/RCMGameMode                spawning, respawn, test range
        ├── Player/RCMPlayerController      settings console commands
        ├── UI/RCMHUD                       crosshair, hit markers, health, ammo, debug
        └── World/RCMTestRange, RCMTargetDummy
```

### Key technical decisions

- **Movement prediction.** The custom `CharacterMovementComponent` uses Unreal's saved moves. Sprint and ADS travel as move flags. Slide and mantle state is stored in each saved move so client replays stay correct. The server runs the same code, so speed hacks get corrected.
- **Slide.** A slide is walking with a crouched capsule, a 260 cm/s boost, low friction and a timer (0.85 s), plus extra speed down slopes. It reuses the engine's floor, step and ledge code instead of a custom physics mode, which is the more stable choice.
- **Mantle.** A ledge check runs three traces: a wall in front, a walkable top, and room for the capsule and your head. Then a `MoveToForce` root motion source moves you onto the ledge. The engine replicates and predicts these.
- **Hit registration.** The client fires instantly (recoil, spread and effects) and sends its eye position and direction. The server checks:
  - fire rate (a token bucket with 15 % jitter allowance)
  - ammo and reload state
  - that the shot starts within 1.5 m of the player's eyes
  - that it points within 60° of the player's view
  
  Then the server simulates the bullet in 20 ms steps with gravity and applies damage. Only the server shows hit markers.
- **Recoil.** It moves your real aim, not only the camera. The pattern is fixed (24 steps, with the last 8 repeating) with ±7 % noise, so you can learn to pull against it. After a burst, 70 % of the climb you didn't correct yourself drifts back.
- **Visibility.** You see a first-person gun on the camera and your own body without its head (once a skeletal mesh is set). Everyone else sees the third-person body and gun.
- **Hitboxes.** The movement capsule ignores bullets. A head sphere and a body capsule take hits and follow crouching. With MetaHuman bodies, these become physics-asset bodies per limb.

### Corvex AR-7 numbers

| Stat | Value |
| --- | --- |
| Fire rate | 750 RPM |
| Magazine | 30 + 1 in the chamber on a tactical reload |
| Reserve ammo | 210 |
| Damage | 30 up to 25 m, falling to 22 at 50 m and beyond |
| Headshot multiplier | ×1.4 |
| Shots to kill (100 HP) | 4 body shots up to 25 m, 5 at 50 m, 3 headshots close up |
| Bullet speed | 800 m/s with gravity (about 8 cm of drop at 100 m) |
| Reload | 2.1 s tactical, 2.7 s empty |
| Sprint-to-fire delay | 0.18 s |
| ADS | 0.22 s, FOV 72 |
| Hip spread | 2.2° standing, up to +2.7° moving, +4° in the air, plus bloom while firing |
| ADS spread | 0° on the first shot |
| Health regeneration | starts 4 s after the last hit, 50 HP/s |

Every value is an editable property on the weapon or movement component. Make a Blueprint child (for example `BP_CorvexAR7`) to tune them without recompiling.

## 5. How to test

### Single player (press Play)

| Test | What you should see |
| --- | --- |
| Sprint | Hold Shift and W. The debug panel shows `SPRINT` at about 660 cm/s. Strafing or walking backwards doesn't sprint. |
| Crouch | Press C and the camera eases down. Speed is 220. |
| Slide | Sprint, then press C. The panel shows `SLIDE`, speed jumps to about 900, then the slide ends crouched after under 1 s. If you keep holding Shift, you stand up and keep sprinting. Sliding down the ramp lasts longer. |
| Slide jump | Press Space during a slide. You jump and stand up in the air. |
| Mantle | Face the ledges on the left and press Space. The 70, 100, 140 and 180 cm ledges mantle. The 40 cm one is just a step. The 230 cm one gives a normal jump. |
| ADS | Hold right mouse. The FOV narrows, the sights line up with the screen centre, the crosshair disappears and movement slows to about 250. |
| Recoil | ADS on the 25 m dummy and hold fire. The aim climbs, drifts right, then left, the same way every time. Pull the mouse down to keep on target. Release and the view settles back partway. |
| Hip spread | The crosshair opens up while moving, jumping and firing. |
| Damage | 4 body shots kill the 10 m dummy. A headshot shows a yellow hit marker and number. A kill shows a red marker. The dummy shows `DOWN` and stands up again after 2 s. |
| Falloff | The 50 m dummy takes 22 per body hit, so 5 shots. |
| Reload | Press R at 20/210 to get 31/199 after 2.1 s. On an empty mag, firing auto-reloads (2.7 s) to 30. |

### Multiplayer (the real test)

1. Next to the Play button, open **⋮ → Net Mode: Play As Client** and set **Number of Players: 2**. The editor then runs a dedicated server in the background.
2. Open **Editor Preferences → Level Editor → Play → Multiplayer Options** and turn on **Enable Network Emulation** with the **Average** profile (about 30–60 ms of lag and a little packet loss). Try **Bad** too.
3. Press Play and test everything from the table above. Also shoot the other player: you need 4 body hits, and they respawn 3 s after dying.
4. Type `p.NetShowCorrections 1` in the console. Red and green capsules appear when the server corrects your position. You should see almost none while walking, sprinting, sliding or mantling. Many corrections mean the prediction is broken, so send me a screenshot.
5. `stat net` shows bandwidth, and `stat unit` shows frame and game thread times.

A dedicated server build (`RCMServer` target) needs Unreal Engine built from source. "Play As Client" covers testing until Phase 2.

## 6. Using a real character (optional, full-body view)

1. In the Content Browser, choose **Add → Add Feature or Content Pack → Third Person** to get Epic's free mannequin (Manny or Quinn), which is free to use in Unreal projects.
2. Create a Blueprint child of `RCMCharacter` called `BP_RCMCharacter`. In its **Mesh** component, set:
   - **Skeletal Mesh:** `SKM_Manny_Simple`
   - **Anim Class:** `ABP_Unarmed` (it reads the movement component, so walking, running and falling animate)
3. Create a Blueprint child of `RCMGameMode` and set **Default Pawn Class** to `BP_RCMCharacter`. Use it in **Maps & Modes**.
4. When you play, you see your legs and body when you look down, and other players see the full body. Rifle-holding animations and a first-person arms rig are later Phase 1 tasks.

## 7. Risks and notes

### Performance
- The HUD draws on the canvas and the tracers are debug lines. That's fine for a prototype, but they're replaced in the UI and FX phases (UMG/Common UI, Niagara). Debug lines don't exist in Shipping builds.
- The test range uses about 30 runtime boxes, which costs very little. Real maps use Nanite, HLOD and World Partition.
- Each shot costs about 10 line traces on the server (the bullet path). That's cheap for 12 players. For 100-player battle royale, this goes into a batched bullet manager.

### Cheating
- **Server checks cover:** fire rate, ammo, reloads, movement speed (through movement prediction), shot origin, and an aim angle check that only stops crude hacks.
- **Not stopped yet:**
  - aimbots and triggerbots, which send valid shots (needs Easy Anti-Cheat or BattlEye plus stats analysis in Phase 7)
  - wallhacks (needs server-side relevancy culling)
  - recoil scripts (detectable from input statistics later)
- **No lag compensation yet.** The server traces against current positions, so players with high ping have to lead their shots. Phase 2 adds server rewind at the marked spot in `ServerProcessShot`.
- **Logging:** rejected shots are logged (`LogRCM`) every 20th time. Later they feed the anti-cheat backend.

### Legal and IP
- **Game name.** "RCM" is a short acronym that many companies already use (for example music, finance and RC-model brands). Before spending on branding, have a trademark search done in classes 9, 28 and 41: IP India, USPTO, EUIPO and WIPO Madrid. A distinctive longer name, such as "RCM: …", is easier to register.
- **Original content.** The weapon name "Corvex AR-7", the range and all code here are original. Don't import Call of Duty, Free Fire, PUBG or other games' sounds, models, UI or names, including "inspired" copies of their HUD layout.
- **Engine licence.** Unreal Engine is free until $1M gross revenue, then 5 % royalties (or 3.5 % with a Launch Everywhere with Epic deal). MetaHumans may only be rendered in Unreal Engine. Read Epic's current EULA before release.
- **Platform and audio.** Sounds must be your own or properly licensed. Don't ship ripped audio.

### Network
- **Simulated proxies.** Other players' sprint and slide states are guessed from speed, which is enough for animation. If needed, Phase 2 replicates a compact movement state byte.
- **Slide timer after corrections.** After a rare server correction during a slide, the client keeps its own slide timer. It resyncs at the end of the slide.

## 8. Next three tasks

1. **Phase 1 completion:**
   - first-person arms and rifle animations (procedural ADS, reload and sprint poses with Control Rig), replacing the cube gun
   - real gunshot and footstep audio hooks (MetaSounds, surface types)
2. **Second weapon and switching:**
   - an SMG built on the same `ARCMWeapon` stats, as a data asset per weapon
   - weapon switching, tactical and empty reload animations, inspect
3. **Practice bots:** AI soldiers that move, take cover and shoot, using the same character and weapon code and the same server rules.

After Phase 1: Phase 2 (dedicated servers, lag compensation, Team Deathmatch on one map).
