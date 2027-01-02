/// Board geometry for a standard 15x15 Ludo board.
///
/// Colours are numbered clockwise from the top-left corner:
///   0 = red (top-left), 1 = green (top-right), 2 = yellow (bottom-right), 3 = blue (bottom-left).
/// Opposite corners are 0/2 and 1/3, which is why 2 vs 2 teams are red+yellow against green+blue.
///
/// A token's position is its *progress* along its own path:
///   -1        in the base (not yet opened)
///   0..50     on the shared main track (0 = its own start square)
///   51..55    in its own coloured home column
///   56        home (finished)
library;

/// Squares on the shared main track.
const int trackLength = 52;

/// Last progress value that is still on the main track.
const int lastTrackProgress = 50;

/// First square of the private home column.
const int homeColumnStart = 51;

/// A token that reached the centre.
const int homeProgress = 56;

/// A token in its base.
const int baseProgress = -1;

/// The four colours, clockwise from the top-left corner.
enum LudoColor {
  red,
  green,
  yellow,
  blue;

  /// The main-track square where this colour's tokens come out of the base.
  int get startSquare => index * 13;

  /// The colour in the opposite corner (the teammate in 2 vs 2).
  LudoColor get opposite => LudoColor.values[(index + 2) % 4];
}

/// Shared main-track square (0..51) for a token of [color] at [progress], or null when the
/// token is in its base, its home column or home.
int? trackSquare(LudoColor color, int progress) {
  if (progress < 0 || progress > lastTrackProgress) return null;
  return (color.startSquare + progress) % trackLength;
}

/// Start squares and star squares: tokens there can never be cut.
const Set<int> safeSquares = {0, 8, 13, 21, 26, 34, 39, 47};

bool isSafeSquare(int square) => safeSquares.contains(square);

/// Grid cell (column, row) on the 15x15 board, with (0,0) the top-left corner.
typedef Cell = ({int col, int row});

/// The 52 main-track cells in order, starting at red's start square and going clockwise.
final List<Cell> trackCells = _buildTrack();

List<Cell> _buildTrack() {
  final cells = <Cell>[];
  void add(int col, int row) => cells.add((col: col, row: row));
  for (var c = 1; c <= 5; c++) {
    add(c, 6);
  } // red arm, heading right
  for (var r = 5; r >= 0; r--) {
    add(6, r);
  } // up the left side of the top arm
  add(7, 0);
  for (var r = 0; r <= 5; r++) {
    add(8, r);
  } // down the right side of the top arm
  for (var c = 9; c <= 14; c++) {
    add(c, 6);
  } // right arm, top row
  add(14, 7);
  for (var c = 14; c >= 9; c--) {
    add(c, 8);
  } // right arm, bottom row
  for (var r = 9; r <= 14; r++) {
    add(8, r);
  } // bottom arm, right side
  add(7, 14);
  for (var r = 14; r >= 9; r--) {
    add(6, r);
  } // bottom arm, left side
  for (var c = 5; c >= 0; c--) {
    add(c, 8);
  } // left arm, bottom row
  add(0, 7);
  add(0, 6);
  assert(cells.length == trackLength);
  return List.unmodifiable(cells);
}

/// The five home-column cells for [color], from the track towards the centre.
List<Cell> homeColumnCells(LudoColor color) {
  switch (color) {
    case LudoColor.red:
      return [for (var c = 1; c <= 5; c++) (col: c, row: 7)];
    case LudoColor.green:
      return [for (var r = 1; r <= 5; r++) (col: 7, row: r)];
    case LudoColor.yellow:
      return [for (var c = 13; c >= 9; c--) (col: c, row: 7)];
    case LudoColor.blue:
      return [for (var r = 13; r >= 9; r--) (col: 7, row: r)];
  }
}

/// The four base slots (where unopened tokens wait) for [color].
List<Cell> baseCells(LudoColor color) {
  final (c0, r0) = switch (color) {
    LudoColor.red => (0, 0),
    LudoColor.green => (9, 0),
    LudoColor.yellow => (9, 9),
    LudoColor.blue => (0, 9),
  };
  // The 6x6 base has its four slots in a 2x2 square around its centre (cell centres at 1.5 and 4.5).
  return [
    (col: c0 + 1, row: r0 + 1),
    (col: c0 + 4, row: r0 + 1),
    (col: c0 + 1, row: r0 + 4),
    (col: c0 + 4, row: r0 + 4),
  ];
}

/// The cell to draw a token on. Tokens at home are drawn in the centre triangle of their colour.
Cell cellFor(LudoColor color, int progress, int tokenIndex) {
  if (progress == baseProgress) return baseCells(color)[tokenIndex % 4];
  if (progress <= lastTrackProgress) return trackCells[trackSquare(color, progress)!];
  if (progress < homeProgress) return homeColumnCells(color)[progress - homeColumnStart];
  return switch (color) {
    LudoColor.red => (col: 6, row: 7),
    LudoColor.green => (col: 7, row: 6),
    LudoColor.yellow => (col: 8, row: 7),
    LudoColor.blue => (col: 7, row: 8),
  };
}
