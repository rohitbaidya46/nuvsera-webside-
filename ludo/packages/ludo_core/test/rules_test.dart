import 'package:ludo_core/ludo_core.dart';
import 'package:test/test.dart';

import 'helpers.dart';

void main() {
  group('opening tokens', () {
    test('a 6 opens a token onto its start square', () {
      final g = ffa([red, yellow]);
      final e = g.roll(6);
      expect(g.legalMoves.map((m) => m.token), [0, 1, 2, 3]);
      expect(e.one<RolledEvent>().value, 6);
      g.move(2);
      expect(g.tokens[red], [-1, -1, 0, -1]);
    });

    test('anything else with every token in base passes the turn', () {
      final g = ffa([red, yellow]);
      final e = g.roll(5);
      expect(e.has<NoMovesEvent>(), isTrue);
      expect(g.currentColor, yellow);
      expect(g.phase, Phase.awaitingRoll);
    });

    test('with "open on 1 or 6" a 1 also opens', () {
      final g = ffa([red, yellow], rules: LudoRules.classic.copyWith(openOn: {1, 6}));
      g.roll(1);
      expect(g.legalMoves.length, 4);
      g.move(0);
      expect(g.tokens[red]![0], 0);
      expect(g.currentColor, yellow, reason: 'a 1 is not a bonus roll');
    });
  });

  group('extra turns', () {
    test('a 6 gives another roll', () {
      final g = ffa([red, yellow]);
      g.roll(6);
      final e = g.move(0);
      expect(e.has<ExtraTurnEvent>(), isTrue);
      expect(g.currentColor, red);
    });

    test('no bonus for a 6 when the rule is off', () {
      final g = ffa([red, yellow], rules: LudoRules.classic.copyWith(extraTurnOnSix: false));
      g.roll(6);
      g.move(0);
      expect(g.currentColor, yellow);
    });

    test('three 6s in a row lose the turn, and the third 6 is not played', () {
      final g = ffa([red, yellow]);
      g.roll(6);
      g.move(0); // opens
      g.roll(6);
      g.move(0); // 0 -> 6
      final e = g.roll(6);
      expect(e.has<ThreeSixesEvent>(), isTrue);
      expect(g.tokens[red]![0], 6);
      expect(g.currentColor, yellow);
    });

    test('three 6s are fine when the rule is off', () {
      final g = ffa([red, yellow], rules: LudoRules.classic.copyWith(threeSixesLoseTurn: false));
      g.roll(6);
      g.move(0);
      g.roll(6);
      g.move(0);
      g.roll(6);
      expect(g.phase, Phase.awaitingMove);
    });

    test('a bonus from cutting resets the six count', () {
      final g = ffa([red, yellow]);
      place(g, red, [0, -1, -1, -1]);
      place(g, yellow, [progressOn(yellow, 3), -1, -1, -1]);
      g.sixesInRow = 2;
      g.roll(3);
      g.move(0);
      expect(g.currentColor, red);
      expect(g.sixesInRow, 0);
    });
  });

  group('cutting', () {
    test('landing on an opponent sends it back to base and gives a bonus roll', () {
      final g = ffa([red, yellow]);
      place(g, red, [5, -1, -1, -1]);
      place(g, yellow, [progressOn(yellow, 9), -1, -1, -1]);
      g.roll(4);
      expect(g.legalMoves.single.cuts, [(color: yellow, token: 0)]);
      final e = g.move(0);
      expect(g.tokens[yellow]![0], baseProgress);
      expect(e.one<CutEvent>().victim, yellow);
      expect(g.currentColor, red);
    });

    test('no bonus roll for cutting when the rule is off', () {
      final g = ffa([red, yellow], rules: LudoRules.classic.copyWith(extraTurnOnCut: false));
      place(g, red, [5, -1, -1, -1]);
      place(g, yellow, [progressOn(yellow, 9), -1, -1, -1]);
      g.roll(4);
      g.move(0);
      expect(g.currentColor, yellow);
    });

    test('tokens on star squares and start squares are safe', () {
      final g = ffa([red, yellow]);
      place(g, red, [4, 10, -1, -1]);
      place(g, yellow, [progressOn(yellow, 8), progressOn(yellow, 13), -1, -1]);
      g.roll(4); // red 4 -> 8 (a star) and red 10 -> 14 (not where yellow is)
      expect(g.legalMoves.firstWhere((m) => m.token == 0).cuts, isEmpty);
      g.move(0);
      expect(g.tokens[yellow]![0], progressOn(yellow, 8), reason: 'both tokens share the star');
      turnOf(g, red);
      g.roll(3); // red 10 -> 13, green's start square
      expect(g.legalMoves.firstWhere((m) => m.token == 1).cuts, isEmpty);
    });

    test('landing on two opponent tokens cuts both (blockades off)', () {
      final g = ffa([red, green, yellow]);
      place(g, red, [2, -1, -1, -1]);
      final sq = progressOn(green, 5);
      place(g, green, [sq, sq, -1, -1]);
      g.roll(3);
      expect(g.legalMoves.single.cuts.length, 2);
      g.move(0);
      expect(g.tokens[green], [-1, -1, -1, -1]);
    });

    test('tokens in the home column can never be cut', () {
      final g = ffa([red, yellow]);
      place(g, red, [52, -1, -1, -1]);
      expect(trackSquare(red, 52), isNull);
    });
  });

  group('blockades', () {
    final rules = LudoRules.classic.copyWith(blockades: true);

    test('two tokens of one colour block passing and landing', () {
      final g = ffa([red, yellow], rules: rules);
      place(g, red, [1, -1, -1, -1]);
      final sq = progressOn(yellow, 4);
      place(g, yellow, [sq, sq, -1, -1]);
      g.roll(5); // would pass square 4
      expect(g.legalMoves, isEmpty);
      expect(g.currentColor, yellow);
      turnOf(g, red);
      g.roll(3); // would land on square 4
      expect(g.legalMoves, isEmpty);
      turnOf(g, red);
      g.roll(2); // stops before it
      expect(g.legalMoves.single.to, 3);
    });

    test('your own blockade does not block you', () {
      final g = ffa([red, yellow], rules: rules);
      place(g, red, [1, 4, 4, -1]);
      g.roll(5);
      expect(g.legalMoves.map((m) => m.token), contains(0));
    });

    test('without the rule tokens pass freely', () {
      final g = ffa([red, yellow]);
      place(g, red, [1, -1, -1, -1]);
      final sq = progressOn(yellow, 4);
      place(g, yellow, [sq, sq, -1, -1]);
      g.roll(5);
      expect(g.legalMoves.single.to, 6);
    });

    test('two tokens on a safe square are not a blockade', () {
      final g = ffa([red, yellow], rules: rules);
      place(g, red, [5, -1, -1, -1]);
      final star = progressOn(yellow, 8);
      place(g, yellow, [star, star, -1, -1]);
      g.roll(5);
      expect(g.legalMoves.single.to, 10);
    });
  });

  group('reaching home', () {
    test('needs the exact number by default', () {
      final g = ffa([red, yellow]);
      place(g, red, [54, -1, -1, -1]);
      g.roll(3);
      expect(g.legalMoves, isEmpty);
      turnOf(g, red);
      g.roll(2);
      final e = g.move(0);
      expect(e.has<TokenHomeEvent>(), isTrue);
      expect(g.currentColor, red, reason: 'bonus roll for reaching home');
    });

    test('without "exact roll" a bigger number still goes home', () {
      final g = ffa([red, yellow], rules: LudoRules.classic.copyWith(exactRollHome: false));
      place(g, red, [54, -1, -1, -1]);
      g.roll(5);
      expect(g.legalMoves.single.to, homeProgress);
    });

    test('tokens at home cannot move', () {
      final g = ffa([red, yellow]);
      place(g, red, [56, 56, 56, 10]);
      g.roll(1);
      expect(g.legalMoves.single.token, 3);
    });
  });

  group('winning (free-for-all)', () {
    test('1 vs 1 ends when the first player is home', () {
      final g = ffa([red, yellow], rules: LudoRules.oneVsOne);
      place(g, red, [56, 56, 56, 55]);
      g.roll(1);
      final e = g.move(3);
      expect(g.isOver, isTrue);
      expect(e.one<GameOverEvent>().ranking, [red, yellow]);
    });

    test('4 players play on until every place is decided', () {
      final g = ffa([red, green, yellow, blue]);
      place(g, red, [56, 56, 56, 55]);
      g.roll(1);
      final e = g.move(3);
      expect(e.one<PlayerFinishedEvent>().place, 1);
      expect(g.isOver, isFalse);
      expect(g.currentColor, green, reason: 'a finished player is skipped');
      place(g, green, [56, 56, 56, 55]);
      g.roll(1);
      g.move(3);
      place(g, yellow, [56, 56, 56, 54]);
      place(g, blue, [30, 20, -1, -1]);
      g.roll(2);
      final end = g.move(3);
      expect(end.one<GameOverEvent>().ranking, [red, green, yellow, blue]);
    });

    test('game over rejects further actions', () {
      final g = ffa([red, yellow], rules: LudoRules.oneVsOne);
      place(g, red, [56, 56, 56, 55]);
      g.roll(1);
      g.move(3);
      expect(() => g.roll(3), throwsA(isA<IllegalActionException>()));
    });
  });

  group('validation', () {
    test('illegal moves and out-of-turn actions are refused', () {
      final g = ffa([red, yellow]);
      expect(() => g.move(0), throwsA(isA<IllegalActionException>()));
      g.roll(6);
      expect(() => g.roll(6), throwsA(isA<IllegalActionException>()));
      expect(() => g.move(7), throwsA(isA<IllegalActionException>()));
      expect(() => ffa([red, yellow]).roll(7), throwsA(isA<IllegalActionException>()));
      expect(() => ffa([red, yellow]).roll(0), throwsA(isA<IllegalActionException>()));
    });

    test('a token that cannot use this roll is refused', () {
      final g = ffa([red, yellow]);
      place(g, red, [10, -1, -1, -1]);
      g.roll(3);
      expect(() => g.move(1), throwsA(isA<IllegalActionException>()));
    });

    test('bad tables are refused', () {
      expect(() => ffa([red]), throwsArgumentError);
      expect(() => ffa([red, red]), throwsArgumentError);
    });
  });

  group('turn order', () {
    test('goes clockwise whatever order the seats were given in', () {
      final g = ffa([blue, red, yellow]);
      expect(g.seats.map((s) => s.color), [red, yellow, blue]);
      expect(g.currentColor, red);
      g.roll(2);
      expect(g.currentColor, yellow);
      g.roll(2);
      expect(g.currentColor, blue);
      g.roll(2);
      expect(g.currentColor, red);
    });

    test('1 vs 1 uses opposite corners', () {
      final g = ffa([red, yellow], rules: LudoRules.oneVsOne);
      expect(g.seats.map((s) => s.color), [red, yellow]);
    });
  });

  group('Quick Ludo', () {
    test('2 tokens each that start on the board', () {
      final g = ffa([red, yellow], rules: LudoRules.quick);
      expect(g.tokens[red], [0, 0]);
      g.roll(3);
      expect(g.legalMoves.length, 2);
    });
  });

  group('Timer mode points', () {
    test('steps, cuts and home are scored; the most points wins at the end', () {
      final g = ffa([red, yellow], rules: LudoRules.timer);
      place(g, red, [5, -1, -1, -1]);
      place(g, yellow, [progressOn(yellow, 9), -1, -1, -1]); // yellow had moved 35 squares
      g.points[yellow] = progressOn(yellow, 9);
      g.roll(4);
      g.move(0);
      expect(g.points[red], 4 + 20);
      expect(g.points[yellow], 0);
      final e = g.endByTime();
      expect(e.one<GameOverEvent>().ranking, [red, yellow]);
    });
  });

  group('missed turns', () {
    test('auto after 3, removed after 5, back to active when the player acts', () {
      final g = ffa([red, yellow]);
      expect(g.recordMissedTurn(), isEmpty);
      g.recordMissedTurn();
      expect(g.recordMissedTurn().one<SeatStatusEvent>().status, SeatStatus.auto);
      g.markActive(red);
      expect(g.current.status, SeatStatus.active);
      expect(g.current.missedTurns, 0);
      for (var i = 0; i < 5; i++) {
        g.recordMissedTurn();
      }
      expect(g.current.status, SeatStatus.left);
      g.markActive(red);
      expect(g.current.status, SeatStatus.left, reason: 'a removed player does not come back');
    });
  });

  group('saving', () {
    test('a game saved mid-move loads with the same legal moves', () {
      final g = ffa([red, green, yellow], rules: LudoRules.classic.copyWith(blockades: true));
      place(g, red, [5, 12, -1, -1]);
      place(g, green, [3, -1, -1, -1]);
      g.roll(6);
      final copy = LudoGame.fromJson(g.toJson());
      expect(copy.toJson(), g.toJson());
      expect(copy.legalMoves.map((m) => m.toJson()), g.legalMoves.map((m) => m.toJson()));
      copy.move(0);
      g.move(0);
      expect(copy.toJson(), g.toJson());
    });
  });
}
