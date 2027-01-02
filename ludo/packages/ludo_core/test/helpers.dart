import 'package:ludo_core/ludo_core.dart';

const red = LudoColor.red, green = LudoColor.green, yellow = LudoColor.yellow, blue = LudoColor.blue;

/// A free-for-all game with the given colours.
LudoGame ffa(List<LudoColor> colors, {LudoRules rules = LudoRules.classic}) => LudoGame.start(
  rules: rules,
  seats: [for (final c in colors) Seat(color: c, name: c.name)],
);

/// A 2 vs 2 game: red+yellow (team 0) against green+blue (team 1).
LudoGame teams({LudoRules rules = LudoRules.teams}) => LudoGame.start(
  rules: rules,
  seats: [
    Seat(color: red, name: 'R', team: 0),
    Seat(color: green, name: 'G', team: 1),
    Seat(color: yellow, name: 'Y', team: 0),
    Seat(color: blue, name: 'B', team: 1),
  ],
);

/// Sets token positions directly (progress values). Unlisted tokens keep theirs.
void place(LudoGame g, LudoColor c, List<int> progress) {
  for (var i = 0; i < progress.length; i++) {
    g.tokens[c]![i] = progress[i];
  }
}

/// Progress a token of [c] needs to stand on main-track square [square].
int progressOn(LudoColor c, int square) => (square - c.startSquare + trackLength) % trackLength;

/// Makes [c] the player to move, waiting for a roll.
void turnOf(LudoGame g, LudoColor c) {
  g.currentSeat = g.seats.indexWhere((s) => s.color == c);
  g.phase = Phase.awaitingRoll;
  g.sixesInRow = 0;
}

extension EventTypes on List<LudoEvent> {
  bool has<T extends LudoEvent>() => any((e) => e is T);
  T one<T extends LudoEvent>() => whereType<T>().first;
}
