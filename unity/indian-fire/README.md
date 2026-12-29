# INDIAN FIRE (working title)

Mobile battle royale, third-person shooter, made in India. Unity 6 LTS, URP, C#.
This Unity project lives in `unity/indian-fire/` of the nuvsera-webside- repository; open this folder in Unity Hub.
**The final name is not chosen yet.** "Indian Fire" is a working title only: see [Docs/RISKS.md](Docs/RISKS.md).

## Status

| Phase | Item | State |
|---|---|---|
| 1 Offline prototype | Project structure, assembly definitions, git setup | Done |
| 1 | Third-person controller: run, sprint, crouch, prone, jump, stance checks | Done |
| 1 | Mobile controls: floating joystick with sprint lock, swipe look, buttons; keyboard, mouse and gamepad | Done |
| 1 | Third-person camera with wall collision | Done |
| 1 | Test scene builder, automated tests | Done |
| 1 | Gyroscope aim, customizable HUD layout | Next |
| 1 | Two weapons, shooting, health and shield, bots | Next |

## Start here

1. [Docs/SETUP.md](Docs/SETUP.md): install Unity, open the project, build the test scene, play and test.
2. [Docs/ARCHITECTURE.md](Docs/ARCHITECTURE.md): how the code is organised and why (netcode-ready design).
3. [Docs/RISKS.md](Docs/RISKS.md): IP, legal, cheating and performance decisions still to make.

## Rules for this project

- Everything original: no names, characters, maps, UI layouts, art, logos or sounds from Free Fire, PUBG or any other game.
- All purchases cosmetic. No real-money gaming, betting or cash prizes.
- Gameplay-critical logic runs on the server in multiplayer; the client sends inputs only.
- 30 FPS on 2 GB RAM phones is a hard requirement.
