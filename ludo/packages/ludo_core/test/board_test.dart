import 'package:ludo_core/ludo_core.dart';
import 'package:test/test.dart';

import 'helpers.dart';

void main() {
  test('the main track has 52 different cells, each next to the one before', () {
    expect(trackCells.length, 52);
    expect(trackCells.toSet().length, 52);
    for (var i = 0; i < 52; i++) {
      final a = trackCells[i], b = trackCells[(i + 1) % 52];
      final d = (a.col - b.col).abs() + (a.row - b.row).abs();
      // Neighbours are one step apart, except the corner hop where the track turns.
      expect(d == 1 || d == 2, isTrue, reason: 'cells $i and ${i + 1}: $a $b');
    }
  });

  test('start squares sit at the mouth of each base, clockwise', () {
    expect(trackCells[red.startSquare], (col: 1, row: 6));
    expect(trackCells[green.startSquare], (col: 8, row: 1));
    expect(trackCells[yellow.startSquare], (col: 13, row: 8));
    expect(trackCells[blue.startSquare], (col: 6, row: 13));
  });

  test('every colour enters its home column from the square just before it', () {
    for (final c in LudoColor.values) {
      final last = trackCells[trackSquare(c, lastTrackProgress)!];
      final firstHome = homeColumnCells(c).first;
      expect((last.col - firstHome.col).abs() + (last.row - firstHome.row).abs(), 1, reason: c.name);
      // The home column runs straight into the centre 3x3 square.
      final end = homeColumnCells(c).last;
      expect(end.col >= 5 && end.col <= 9 && end.row >= 5 && end.row <= 9, isTrue);
    }
  });

  test('safe squares are the 4 starts and the 4 stars', () {
    for (final c in LudoColor.values) {
      expect(isSafeSquare(c.startSquare), isTrue);
      expect(isSafeSquare(c.startSquare + 8), isTrue);
    }
    expect(safeSquares.length, 8);
  });

  test('teammates sit in opposite corners', () {
    expect(red.opposite, yellow);
    expect(green.opposite, blue);
  });

  test('cells for every progress value stay on the board and do not collide', () {
    for (final c in LudoColor.values) {
      final seen = <Cell>{};
      for (var p = 0; p < homeProgress; p++) {
        final cell = cellFor(c, p, 0);
        expect(cell.col, inInclusiveRange(0, 14));
        expect(cell.row, inInclusiveRange(0, 14));
        expect(seen.add(cell), isTrue, reason: '${c.name} progress $p repeats $cell');
      }
      expect(baseCells(c).toSet().length, 4);
    }
  });
}
