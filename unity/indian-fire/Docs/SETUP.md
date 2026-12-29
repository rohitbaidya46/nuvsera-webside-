# Setup: open the project in Unity and test the player controller

Time needed: about 30 minutes, most of it downloading Unity.

## 1. Install Unity

1. Install **Unity Hub** from unity.com.
2. Hub ▸ Installs ▸ Install Editor ▸ choose the newest **Unity 6 LTS** (version starts with `6000.`).
3. Tick **Android Build Support** with **OpenJDK** and **Android SDK & NDK Tools**. Add **iOS Build Support** later, on a Mac.

## 2. Get the project and open it in Unity

The Unity project lives in the folder `unity/indian-fire/` of the `nuvsera-webside-` repository, next to the website.
The repository holds our code and docs (`Assets/_Project`, `Docs`); Unity's own project files are added once, like this:

1. Clone the repository (skip if you already have it), and install Git LFS once, for art and audio files later:

```bash
git clone https://github.com/rohitbaidya46/nuvsera-webside-.git
```

```bash
git lfs install
```

2. Unity Hub ▸ Projects ▸ **New project** ▸ template **Universal 3D** (URP) ▸ name `IndianFireTemplate`, anywhere outside the repository ▸ Create. Close Unity when it has opened.
3. Copy the **`Packages`** and **`ProjectSettings`** folders from `IndianFireTemplate` into `nuvsera-webside-/unity/indian-fire/`. (Then delete `IndianFireTemplate`.)
4. Unity Hub ▸ Projects ▸ **Add ▸ Add project from disk** ▸ choose `nuvsera-webside-/unity/indian-fire`. Open it. The scripts in `Assets/_Project` compile; the Console must show no red errors.
5. Commit Unity's files so everyone shares the same settings and package versions:

```bash
cd nuvsera-webside-/unity/indian-fire
git add Packages ProjectSettings Assets
git commit -m "Unity project files"
git push
```

`unity/indian-fire/.gitignore` keeps Unity's large generated folders (`Library`, `Temp`, builds) out of git. The website's server build ignores the whole `unity` folder.

## 3. Packages

The Universal 3D template already includes these; check in Window ▸ Package Manager ▸ In Project:

| Package | Why |
|---|---|
| Universal RP | Mobile renderer |
| Input System | Keyboard, mouse, gamepad and touch input |
| Unity UI (uGUI) | The touch controls |
| Test Framework | The automated tests |

If the Console says `UnityEngine.InputSystem` is missing, install **Input System** from the Unity Registry.

## 4. Project settings (Edit ▸ Project Settings)

**Player ▸ Other Settings**

| Setting | Value | Why |
|---|---|---|
| Active Input Handling | Input System Package (New) | The scripts support both, but new is the Unity 6 standard |
| Scripting Backend | IL2CPP | Required for Play Store 64-bit; faster |
| Target Architectures | ARM64 (also ARMv7 if you need very old phones) | Play Store requires 64-bit |
| Minimum API Level | Android 8.0 (API 26) | Covers almost all phones still in use in India |
| Target API Level | Automatic (highest installed) | Play Store requires a recent target |
| Graphics APIs | untick Auto, then Vulkan, OpenGLES3 | Budget GPUs with weak Vulkan drivers fall back to GLES3 |
| Multithreaded Rendering | On | |

**Player ▸ Resolution and Presentation:** Default Orientation = Auto Rotation, with only **Landscape Right** and **Landscape Left** allowed.

**Player ▸ Other Settings ▸ Identification:** Package Name `com.nuvsera.<final game name>`. Choose it once: it can never change after release.

## 5. Build the test scene and play

1. Menu **Tools ▸ Nuvsera ▸ Build Movement Test Scene**. It creates `Assets/_Project/Scenes/Test/MovementTest.unity` with:
   - a test course, the player, the camera and the touch controls, all connected;
   - `Assets/_Project/Data/Settings/PlayerMovementSettings.asset`, where you tune movement.
2. Press **Play**.

| Action | Keyboard / mouse | Touch (or click and drag in the Game view) | Gamepad |
|---|---|---|---|
| Move | WASD | Left joystick | Left stick |
| Look | Hold right mouse button (Tab locks the cursor, Esc unlocks) | Swipe on the right side | Right stick |
| Jump | Space | JUMP | A / Cross |
| Sprint | Hold Left Shift | SPRINT (toggle), or drag the joystick far up and let go to lock sprint | Left stick click |
| Crouch | C (toggle) | CROUCH | B / Circle |
| Prone | Z (toggle) | PRONE | Y / Triangle |

To see the phone layout in the editor: Game view ▸ change "Game" to **Simulator** and pick an Android phone.

## 6. What to check (test course)

| Where | What should happen |
|---|---|
| Spawn | The debug text (top left) shows FPS, stance, speed and grounded |
| Open ground | Small joystick push walks, full push runs (4.6 m/s), sprint 6.4 m/s. Sprinting sideways or backwards is not possible |
| Stairs (0.25 m steps) | Walk up without jumping, onto the 2 m platform |
| Platform edge | Run off: you can still jump for a moment after leaving the edge |
| 25° ramp | Walk up. 55° ramp: you slide back, you can't climb it |
| 0.9 m wall | Jump over it. 1.4 m box: too high to jump |
| Crouch tunnel | Crouch to go in; inside, Crouch or Jump does **not** stand you up |
| Prone tunnel | Only prone fits. Inside, Jump only brings you to crouch if there's room |
| Sprint, then Crouch | Sprint stops; the SPRINT toggle turns off. Press Sprint again to stand and sprint |
| Pillars and wall near spawn | Turn the camera into them: it moves closer, never through the wall |

## 7. Automated tests

Window ▸ General ▸ **Test Runner**:
- **EditMode** ▸ Run All: input rules (a quick tap between ticks is never lost, and similar). 5 tests.
- **PlayMode** ▸ Run All: movement with real physics (speeds, jump height, stances, low ceiling, sprint rules, replaying a saved state). 10 tests.

## 8. On a phone

1. Phone: Settings ▸ About ▸ tap Build number 7 times ▸ Developer options ▸ USB debugging on.
2. File ▸ Build Profiles ▸ Android ▸ Switch Platform. Add `MovementTest` to the scene list if it isn't there.
3. Connect the phone by USB ▸ **Build and Run**.
4. Test on the cheapest phone you have (2 GB RAM). The debug text must show FPS cap 30 and a steady 30.

## Unity Smart Merge (for scenes and prefabs)

So two people can change the same scene, add this to your git config (path differs per OS; see Unity's "Smart Merge" manual page):

```
[merge]
    tool = unityyamlmerge
[mergetool "unityyamlmerge"]
    trustExitCode = false
    cmd = '<Unity install>/Editor/Data/Tools/UnityYAMLMerge' merge -p "$BASE" "$REMOTE" "$LOCAL" "$MERGED"
```
