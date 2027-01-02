# Ludo Yaar (working title)

Free-to-play multiplayer Ludo by **Nuvsera Technology Pvt Ltd**.
**No real money, no betting, no cash prizes.** Coins and items will be cosmetic only and can never be
withdrawn, transferred or exchanged (India's Promotion and Regulation of Online Gaming Act 2025,
Google Play and App Store policies).

> **Name:** "Ludo Yaar" is a placeholder. Before release, search it at IP India (classes 9 and 41) and
> in both app stores. To rename, change `lib/config.dart`, `android/app/src/main/AndroidManifest.xml`,
> `ios/Runner/Info.plist`, `web/manifest.json` and `web/index.html`, plus `appTitle` in `lib/l10n/*.arb`.

## Layout

```
ludo/
  packages/ludo_core/   Pure Dart: board, rules engine, dice, computer players. No Flutter.
    lib/src/board.dart    15x15 board: 52-square track, home columns, bases, safe squares
    lib/src/rules.dart    Every house rule as a setting, plus presets (classic, 1v1, 2v2, quick, timer)
    lib/src/engine.dart   LudoGame: roll(value) / move(token), events, teams, timers, save/load
    lib/src/dice.dart     SecureDice (Random.secure), ProvablyFairDice (commit/reveal), ScriptedDice (tests)
    lib/src/ai.dart       LudoBot: easy / medium / hard
    tool/export_vectors.dart  Writes vectors/games.json.gz for the server (see below)
  app/                  Flutter + Flame app (Android, iOS, web)
    lib/game/controller.dart   Runs an offline game: turns, bots, turn timer, Timer mode clock
    lib/game/board_game.dart   Flame: board drawing, hopping tokens, taps
    lib/game/dice.dart         3D dice (perspective cube)
    lib/game/board_theme.dart  5 board themes; a shape for each colour (colourblind friendly)
    lib/screens/               Home, setup, game, settings, help
    lib/l10n/                  English, Hindi, Bengali
```

### Why the engine is a separate package

The engine never rolls the dice itself: `game.roll(value)` takes the number from outside. Offline
games pass `SecureDice`; online games will pass the number the **server** generated. The Phase 2
server (Node.js + TypeScript + Colyseus) must follow exactly the same rules, so
`tool/export_vectors.dart` records 24 complete games (every roll, every legal move list, every state)
into `vectors/games.json.gz`. The server's test suite replays the file and must match it move for
move. If a rule changes, regenerate the file and both sides' tests show what to update.

## Rules as implemented

| Rule | Default | Setting |
|---|---|---|
| Open a token | on a 6 | `openOn: {1, 6}` for "1 or 6" |
| Extra roll | for a 6, a cut, a token reaching home | `extraTurnOnSix/Cut/Home` |
| Three 6s in a row | turn lost, the third 6 is not played | `threeSixesLoseTurn` |
| Safe squares | 4 start squares + 4 stars | fixed |
| Cutting | every opponent token on the landing square goes back to base | — |
| Blockades | off; when on, 2+ tokens of one colour on a non-safe square block everyone else, teammates included | `blockades` |
| Reaching home | exact roll needed | `exactRollHome` |
| No legal move | the turn passes, even on a 6 | — |
| 2 vs 2 | Red+Yellow vs Green+Blue; teammates share squares and cannot cut each other; the team wins when all 8 tokens are home | `rollForTeammate` (after your 4 are home you move your teammate's tokens) |
| Free-for-all end | 1 vs 1 and Quick: first player home wins; 3–4 players: play on until every place is decided | `endCondition` |
| Timer mode | 10 minutes, then the most points wins (teams add their points); 1 point a square, +20 a cut, +20 a token home; points go to the player who rolled | `timeLimit`, `scoring` |
| Turn timer | off offline; 10 / 15 / 30 s | `turnSeconds` |
| Missed turns | Auto (bot plays) after 3, removed after 5 | `autoAfterMissed`, `kickAfterMissed` |

## Set up

Needs Flutter 3.50 or later (Dart 3.14).

```bash
cd ludo/packages/ludo_core
dart pub get
dart test
```

```bash
cd ludo/app
flutter pub get
flutter run            # a connected Android phone or emulator
flutter run -d chrome  # in the browser
```

Release builds:

```bash
flutter build appbundle --release   # Play Store (needs a signing key: see docs.flutter.dev/deployment/android)
flutter build ipa --release         # App Store (on a Mac with Xcode)
flutter build web --release
```

## Tests

- `packages/ludo_core`: `dart test` runs 89 tests: board geometry, every rule above, the 2 vs 2
  rules, save/load, the dice spread and provably fair checks, 2,100 complete bot games across all
  modes, "hard beats easy", and the replay of the 24 recorded games.
- `app`: `flutter test` runs 8 tests: the home screen in 3 languages, setup → game, rolling a 6 and
  tapping a token on the board, whole bot games through the controller, Auto after missed turns, and
  Timer mode ending.

## Provably fair dice (for online games)

Before a game the server picks a secret 32-byte seed and publishes `SHA-256(seed)`. Roll *n* is
`HMAC-SHA256(seed, "<clientSeed>:<n>")`; the first byte below 252 gives `byte % 6 + 1` (this
avoids bias). After the game the server reveals the seed, and anyone can check every roll with
`ProvablyFairDice.verify`. The known-answer test in `test/dice_and_bots_test.dart` was computed
separately in Python, and the TypeScript server must produce the same 12 rolls.

## Not in Phase 1

Online play, rooms and friends (buttons show "Coming soon"), accounts, chat and voice, the store,
leaderboards, sounds, push notifications, analytics, the other 7 Indian languages (they need
professional translators; until then those phones show English), and the admin panel.
