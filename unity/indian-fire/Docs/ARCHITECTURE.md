# Architecture

## Folder structure

```
Assets/_Project/                 everything of ours (Asset Store and SDK folders stay outside)
  Art/        Characters, Environment, Weapons, Vehicles, UI, VFX, Materials, Shaders
  Audio/      Music, SFX, Voice
  Data/       ScriptableObject settings (movement, weapons, characters...)
  Localization/                  string tables (Unity Localization package, later)
  Prefabs/    Player, UI, Environment
  Scenes/     Boot, Lobby, Maps, Test
  Settings/   URP assets per quality preset, input actions
  Scripts/
    Runtime/                     game code → Nuvsera.BattleRoyale.Runtime.asmdef
      Core/      boot, device tier, frame-rate cap
      Input/     input frame, collector, keyboard/mouse/gamepad
      Player/    motor, controller, settings, animation bridge
      Camera/    third-person camera
      UI/Mobile/ joystick, look area, buttons
      Debugging/ dev-only overlays
    Editor/                      editor tools → Nuvsera.BattleRoyale.Editor.asmdef
    Tests/EditMode, Tests/PlayMode
Docs/
```

The C# namespace is `Nuvsera.BattleRoyale`, not the game's name, so the final name can change without renaming code.

## How the player works

```
Touch HUD ──┐
Keyboard ───┼─► PlayerInputCollector ──(every rendered frame)──► view angles ──► ThirdPersonCamera
Gamepad ────┘          │
                       └─(once per tick: PlayerInputFrame)──► PlayerController ──► PlayerMotor.Simulate(input, dt)
                                                                    │
                                                                    └─► smooths the Visual between ticks
```

| Script | Job |
|---|---|
| `PlayerInputFrame` | One tick of input: move (2 floats), yaw, pitch, held and pressed buttons (2 × 16 bits). This is what the client will send to the server. |
| `InputAccumulator` | Rendered frames → ticks. A tap shorter than a tick is never lost; a press goes to exactly one tick. |
| `PlayerInputCollector` | Polls every input source each frame and merges them. |
| `MobileJoystick`, `TouchLookArea`, `MobileButton`, `MobileControls` | Touch HUD. Floating joystick with dead zone and sprint lock; resolution-independent swipe look; tap/hold/toggle buttons. |
| `KeyboardMouseInput` | PC, emulator, editor, gamepad. |
| `PlayerMotor` | All movement rules, as one function `Simulate(input, dt)` on a CharacterController. Stance changes check for room. Has `CaptureState` / `RestoreState` for netcode. |
| `PlayerController` | Runs the motor at a fixed tick rate (60 offline) and interpolates the visible model. |
| `ThirdPersonCamera` | Over-the-shoulder camera with wall collision, stance height and sprint FOV. |
| `PlayerAnimatorBridge` | Sends speed, direction, stance, grounded, jump and land to the Animator. |
| `FrameRateBootstrap`, `DeviceTiers` | 30 FPS on 2–3 GB phones, 60 elsewhere; the player can choose 90/120. |

## Why it is built this way

**Fixed tick + input frames.** The multiplayer game must be server-authoritative: the client sends only inputs, and the server runs `PlayerMotor.Simulate` with them. A speed hack or teleport hack then simply doesn't work, because the client never tells the server where it is. Building the offline controller the same way means the netcode phase plugs into it instead of rewriting it:

| Now (offline) | Phase 3 (Photon Fusion 2, server mode) |
|---|---|
| `PlayerController.Update` runs ticks | Fusion's `FixedUpdateNetwork` runs ticks |
| `PlayerInputCollector.ConsumeTick()` | Fusion's `OnInput` sends the same `PlayerInputFrame` |
| `PlayerMotor.State` | becomes `[Networked]` properties |
| `CaptureState` / `RestoreState` | Fusion's rollback and re-simulation for prediction |
| Interpolated `Visual` | Fusion's interpolation |

**CharacterController, not a Rigidbody.** It is kinematic: it moves exactly where it's told, is cheap on the CPU, and gives the same result on client and server. Rigidbody characters drift between client and server and are costly with 50 players.

**No per-frame garbage.** No LINQ, no `new` in Update, NonAlloc physics queries, cached Animator hashes. Garbage collection pauses are the main cause of stutter on budget phones.

## Netcode decision

**Photon Fusion 2, Server mode**, with dedicated servers.

| | Fusion 2 | FishNet | Netcode for GameObjects |
|---|---|---|---|
| Client prediction and rollback | built in | built in (v4) | not built in |
| Lag compensation (hitbox rewind) | built in | Pro version | not built in |
| Interest management for 50 players | built in | built in | basic |
| Shipped in mobile shooters | yes | some | few |
| Cost | per CCU licence | free | free |

Fusion is the lowest risk for a 50-player mobile shooter. The cost is a per-CCU licence; budget for it before soft launch. FishNet is the fallback if the licence cost is a blocker: the motor and input design fit it equally well.

**Servers:** AWS GameLift has regions in Mumbai (ap-south-1) and Hyderabad (ap-south-2). Delhi needs an edge provider such as Edgegap, or GameLift Anywhere on a Delhi host. Check Unity Multiplay's current status before choosing it: its hosting has been changing hands, so it is the riskiest of the three to build on.
