# Flip Dash: Two Worlds — Phase 1 prototype

An original endless runner for Android, iOS and WebGL, built in Unity 6 LTS with URP and C#.
Publisher: Nuvsera Technology Pvt Ltd.

> **Placeholder names.** "Flip Dash: Two Worlds", the hero's name and "Shadow Catcher" are working
> names. Run a trademark search (IP India, WIPO Global Brand Database, USPTO, Play Store and App Store
> search) before the store listing. All characters, art, music and UI are our own; nothing is taken
> from any other runner game.

## What Phase 1 contains

| Feature | Where |
|---|---|
| 3 lanes, lane change, jump, slide (and fast-fall into a slide in the air) | `Core/RunnerMotor.cs` |
| Swipes, two-finger swipe up (flip), double tap (board) | `Core/SwipeDetector.cs`, `Game/InputRouter.cs` |
| Keyboard (arrows/WASD, Space, F, Esc/P, Enter) and gamepad | `Game/InputRouter.cs` |
| Procedural track from a seed, fair in both worlds | `Core/TrackGenerator.cs` |
| Object pooling: no objects are created or destroyed during a run | `Game/ObjectPool.cs`, `Game/TrackView.cs` |
| World flip: Real World ↔ Mirror World, energy bar, portal flash, FOV kick | `Core/FlipEnergy.cs`, `Core/RunSimulation.cs`, `Game/WorldLook.cs` |
| Hits: first hit = stumble (the Shadow Catcher comes close), second hit within 8 s = caught | `Core/RunSimulation.cs` |
| Board: absorbs one hit, 3 per run | `Core/RunSimulation.cs` |
| Coins (Real World), Star Shards (Mirror World), energy orbs before each gate | `Core/TrackGenerator.cs` |
| Speed rises from 11 to 27 m/s (most of the rise in the first 3–5 minutes) | `Core/Tuning.cs` |
| Input log plus SHA-256 hash, so a run can be replayed and checked later | `Core/RunRecorder.cs` |
| Bot player (title-screen background, and proves every track is passable) | `Core/AutoPilot.cs` |
| Prototype HUD (OnGUI), placeholder block art | `Game/PrototypeHud.cs`, `Game/PrototypePalette.cs` |

### How the two worlds work

* Each obstacle belongs to one world. The world you are in is drawn solid; the other is drawn as a
  faint ghost, so you can see what a flip would give you.
* **Split rows:** a lane blocked by a train in the Real World is often open in the Mirror World, and the
  other way round.
* **Gates** (from 300 m): a crossing gate closes all three lanes in the Real World. You must flip
  through. Energy orbs across all lanes just before each gate make sure you always can.
* **Voids:** the Mirror platforms stop across all lanes. Flip back, or you fall: that counts as a hit
  and the bracelet pulls you back to the Real World.
* Energy drains in the Mirror World (about 6 s from full) and recharges in the Real World (10 s). You
  need at least 25% to enter. At 0 you are pulled back automatically.

### Architecture

```
Assets/FlipDash/Scripts/
  Core/    FlipDash.Core.asmdef, pure C# with no UnityEngine: the whole game rule set, a fixed 60 Hz
           step and its own seeded RNG (xoshiro128**), so a run gives the same result on Mono,
           IL2CPP, WebGL and a .NET server.
  Game/    FlipDash.Game.asmdef: input, pooled views, camera, world looks, HUD.
  Editor/  FlipDash.Editor.asmdef: the "Flip Dash > Create Prototype Scene" menu.
tests/FlipDash.Core.Tests/   xunit tests of Core, compiled as C# 9 like Unity.
```

Keeping the rules out of Unity matters for the security plan. In Phase 5 the server issues the seed
and a session token for each run. The game sends the summary and input log. The server replays the run
with the same `FlipDash.Core` code and only accepts the score if it matches.

## Unity setup

1. Install **Unity 6 LTS** (6000.0.x) with Android Build Support (with OpenJDK and the Android SDK &
   NDK), iOS Build Support (on a Mac) and WebGL Build Support.
2. Unity Hub → New project → **Universal 3D** template. Save it as `flipdash/unity` in this repository,
   or create it anywhere and copy `flipdash/unity/Assets/FlipDash` into its `Assets` folder.
3. Window → Package Manager → Unity Registry → install **Input System**. When Unity asks to enable
   the new input backends, choose **Yes** (Unity restarts). Then Edit → Project Settings → Player →
   Other Settings → **Active Input Handling = Input System Package (New)**.
4. Menu **Flip Dash → Create Prototype Scene**. This creates:
   * `Assets/FlipDash/Art/Prototype/Materials/*.mat` (a solid and a ghost material for every look)
   * `Assets/FlipDash/Art/Prototype/PrototypePalette.asset`
   * `Assets/FlipDash/Scenes/Prototype.unity`, with *Main Camera*, *Sun* (Directional Light, soft
     shadows) and *Flip Dash* (the `RunnerGame` component with Palette, Main Camera and Sun assigned)
   * that scene as the first entry in Build Settings
5. Open the scene and press **Play**. Press Enter (or click RUN!) to start.

`RunnerGame` inspector values:

| Field | Value | Meaning |
|---|---|---|
| Palette | `PrototypePalette.asset` | Must be set for builds (it keeps the URP shaders in the build) |
| Main Camera / Sun | the scene objects | Set by the builder |
| Fixed Seed | 0 | 0 = random track each run; set e.g. 28 to replay one track |
| Auto Pilot | off | On = the bot plays your runs (good for soak tests) |

Recommended Player settings (Edit → Project Settings → Player):

* **Android:** Scripting Backend **IL2CPP**, Target Architectures **ARM64** (plus ARMv7 only if you need
  2 GB phones on 32-bit Android), Minimum API Level 24, Managed Stripping Level **Medium**, Graphics APIs
  Vulkan + OpenGLES3.
* **iOS:** IL2CPP (always), Target minimum iOS 13.
* **WebGL:** Compression Format **Brotli**, Code Optimization **Disk Size with LTO**, Managed Stripping
  **High**, Exceptions **None** in release, Decompression Fallback **off** (the server sends
  `Content-Encoding: br`).
* URP asset: for mobile and WebGL use the template's *Mobile_RPAsset* (or a copy): MSAA 2×, HDR off, soft
  shadows off on low tier, shadow distance 60.

## How to test

### Core rules (no Unity needed)

```bash
cd flipdash/tests/FlipDash.Core.Tests && dotnet test
```

31 tests cover the RNG against reference values, track fairness over 60 seeds, jump height and timing,
lane changes, energy, hits, the Shadow Catcher, the board, gaps, pickups, exact replay of a run from its
input log, gestures, and the bot running **40 seeds for 6 minutes each with zero hits**.

### In the editor

* Keyboard: ←/→ or A/D lanes, ↑/W jump, ↓/S slide, **F** flip, **Space** board, Esc/P pause.
* Check: the ghost of the other world is visible; the flip flashes violet (to the Mirror) or warm white
  (back); a gate (yellow wall across the road) can only be passed in the Mirror; falling into a dark
  Mirror void brings you back with a stumble; after one hit the purple Shadow Catcher bounces behind
  you, and a second hit within 8 s ends the run.
* Window → Analysis → Profiler during a 5-minute run: **GC Alloc per frame should stay at 0 B** once the
  pools are warm.

### Android

1. File → Build Profiles → Android → Switch Platform.
2. Enable Developer Options and USB debugging on the phone, connect it, then **Build And Run**.
3. Test swipes with one finger, the two-finger swipe up to flip, a double tap for the board, and the
   FLIP/BOARD buttons (a touch that starts on a button never counts as a swipe).
4. Performance: turn on Development Build + Autoconnect Profiler, play 5 minutes. Aim for 60 FPS on a
   mid-range phone. On a 2 GB phone set Application.targetFrameRate to 30 (Phase 7 adds an automatic
   quality tier).

### WebGL

1. File → Build Profiles → Web → Switch Platform → Build, into `flipdash/unity/Builds/WebGL`.
2. Unity's "Build And Run" serves the files correctly. To test another way, serve the folder with a
   server that sends `Content-Encoding: br` for `.br` files.
3. Test arrows/WASD, F, Space, a gamepad (press a button first so the browser exposes it), and touch
   on a phone browser.
4. Check in DevTools → Network that the total download is under 30 MB.

Putting the web build on nuvseratechnology.com (its own subdomain, a sandboxed iframe, the CSP headers)
is part of the web-release phase and is not done yet.

## Not in Phase 1 (on purpose)

* No backend yet: the seed is made on the device and the best distance is saved in PlayerPrefs only
  on the device. It is never sent anywhere. Server seeds and tokens, signed run summaries and server
  replay checks, validated leaderboards, encrypted saves and server-held balances all come in Phase 5.
* No economy, revive, ads or purchases yet (Phase 4). When they come: cosmetic-only, no gambling, exact
  odds shown for any mystery box, no ads during a run, no forced video ads for children.
* No sound, haptics, real characters, the city art or localisation yet (Phases 3 and 6).

## Risks

* **Not yet opened in Unity.** Core and Game compile with no warnings against Unity's reference
  assemblies (2021.3 API). The Input System was checked only with stand-ins that use its names. The
  editor script has not been compiled, and nothing has run in the Unity editor. Expect small fixes on the
  first import.
* **URP transparency set from code.** The ghost materials switch URP Lit to transparent by setting its
  properties. If a URP update renames them, the ghosts show as solid. Opening each ghost material
  in the inspector once fixes it.
* **OnGUI HUD** is for the prototype only (it is slow on low-end phones and cannot be localised well).
* **Two-finger swipe** may clash with some phones' system gestures (for example a three-finger
  screenshot gesture). The FLIP button is always there as the fallback.
* **Tuning** values (speed curve, gaps, energy) are first guesses; they need play-testing with kids and
  adults (age rating 3+).
