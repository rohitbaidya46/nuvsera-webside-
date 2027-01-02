import 'dart:math';

import 'package:ludo_core/ludo_core.dart';
import 'package:test/test.dart';

import 'helpers.dart';

/// Plays a whole game with bots and returns it. Fails if it does not finish.
LudoGame playOut(LudoGame g, DiceSource dice, Map<LudoColor, LudoBot> bots, {int maxRolls = 5000}) {
  var rolls = 0;
  while (!g.isOver) {
    if (++rolls > maxRolls) fail('game did not finish: ${g.toJson()}');
    g.roll(dice.roll());
    if (g.phase == Phase.awaitingMove) {
      final m = bots[g.currentColor]!.choose(g);
      expect(g.legalMoves.any((l) => l.token == m.token && l.color == m.color), isTrue);
      g.move(m.token);
    }
  }
  return g;
}

void main() {
  group('dice', () {
    test('secure dice roll 1..6 with a fair spread', () {
      final d = SecureDice();
      final counts = List.filled(7, 0);
      for (var i = 0; i < 60000; i++) {
        counts[d.roll()]++;
      }
      expect(counts[0], 0);
      for (var f = 1; f <= 6; f++) {
        expect(counts[f], inInclusiveRange(9400, 10600), reason: 'face $f');
      }
    });

    test('provably fair dice verify, and any change is caught', () {
      final d = ProvablyFairDice.fresh('room-123|alice|bob');
      final commitment = d.commitment;
      final rolls = [for (var i = 0; i < 200; i++) d.roll()];
      expect(rolls.every((r) => r >= 1 && r <= 6), isTrue);
      expect(
        ProvablyFairDice.verify(
          commitment: commitment,
          serverSeedHex: d.serverSeedHex,
          clientSeed: 'room-123|alice|bob',
          rolls: rolls,
        ),
        isTrue,
      );
      final tampered = [...rolls]..[57] = rolls[57] % 6 + 1;
      expect(
        ProvablyFairDice.verify(
          commitment: commitment,
          serverSeedHex: d.serverSeedHex,
          clientSeed: 'room-123|alice|bob',
          rolls: tampered,
        ),
        isFalse,
      );
      expect(
        ProvablyFairDice.verify(
          commitment: commitment,
          serverSeedHex: d.serverSeedHex,
          clientSeed: 'other',
          rolls: rolls,
        ),
        isFalse,
      );
      final otherSeed = ProvablyFairDice.fresh('x').serverSeedHex;
      expect(
        ProvablyFairDice.verify(
          commitment: commitment,
          serverSeedHex: otherSeed,
          clientSeed: 'room-123|alice|bob',
          rolls: rolls,
        ),
        isFalse,
      );
    });

    test('provably fair rolls are fixed for a given seed (shared with the server)', () {
      // Known answer: the TypeScript server must produce exactly these rolls.
      final d = ProvablyFairDice(serverSeed: List.generate(32, (i) => i), clientSeed: 'nuvsera');
      expect(d.commitment, '630dcd2966c4336691125448bbb25b4ff412a49c732db2c8abc1b8581bd710dd');
      expect([for (var i = 0; i < 12; i++) d.roll()], _knownRolls);
    });

    test('provably fair rolls are evenly spread', () {
      final d = ProvablyFairDice.fresh('spread');
      final counts = List.filled(7, 0);
      for (var i = 0; i < 30000; i++) {
        counts[d.roll()]++;
      }
      for (var f = 1; f <= 6; f++) {
        expect(counts[f], inInclusiveRange(4600, 5400), reason: 'face $f');
      }
    });
  });

  group('bots', () {
    test('always pick a legal move, and take an obvious cut', () {
      final g = ffa([red, yellow]);
      place(g, red, [5, 20, -1, -1]);
      place(g, yellow, [progressOn(yellow, 9), -1, -1, -1]);
      g.roll(4);
      for (final level in [BotLevel.medium, BotLevel.hard]) {
        expect(LudoBot(level, random: Random(1)).choose(g).token, 0, reason: level.name);
      }
    });

    test('hard bot steps away from danger', () {
      final g = ffa([red, yellow]);
      // Red token 0 sits 2 squares in front of a yellow token; token 1 is far from anyone.
      place(g, red, [20, 40, -1, -1]);
      place(g, yellow, [progressOn(yellow, 18), -1, -1, -1]);
      g.roll(5);
      expect(LudoBot(BotLevel.hard, random: Random(3)).choose(g).token, 0);
    });

    for (final (name, colors, rules) in [
      ('1 vs 1', [red, yellow], LudoRules.oneVsOne),
      ('3 players', [red, green, yellow], LudoRules.classic),
      ('4 players', [red, green, yellow, blue], LudoRules.classic),
      (
        '4 players with blockades and 1-or-6',
        [red, green, yellow, blue],
        LudoRules.classic.copyWith(blockades: true, openOn: {1, 6}),
      ),
      ('Quick Ludo', [red, yellow], LudoRules.quick),
      ('loose home', [red, yellow], LudoRules.oneVsOne.copyWith(exactRollHome: false)),
    ]) {
      test('$name: 300 bot games all finish with a full ranking', () {
        final rng = Random(42);
        for (var i = 0; i < 300; i++) {
          final g = ffa(colors, rules: rules);
          final bots = {for (final c in colors) c: LudoBot(BotLevel.values[rng.nextInt(3)], random: rng)};
          playOut(g, _SeededDice(rng), bots);
          expect(g.ranking!.toSet(), colors.toSet());
        }
      });
    }

    test('2 vs 2: 300 bot games end with a whole team home', () {
      final rng = Random(7);
      for (final rollForMate in [true, false]) {
        for (var i = 0; i < 150; i++) {
          final g = teams(rules: LudoRules.teams.copyWith(rollForTeammate: rollForMate));
          final bots = {for (final c in LudoColor.values) c: LudoBot(BotLevel.values[rng.nextInt(3)], random: rng)};
          playOut(g, _SeededDice(rng), bots);
          final w = g.winningTeam!;
          for (final s in g.seats.where((s) => s.team == w)) {
            expect(g.allHome(s.color), isTrue);
          }
        }
      }
    });

    test('hard beats easy most of the time', () {
      final rng = Random(2024);
      var hardWins = 0;
      const games = 400;
      for (var i = 0; i < games; i++) {
        final hardIsRed = i.isEven;
        final g = ffa([red, yellow], rules: LudoRules.oneVsOne);
        final bots = {
          red: LudoBot(hardIsRed ? BotLevel.hard : BotLevel.easy, random: rng),
          yellow: LudoBot(hardIsRed ? BotLevel.easy : BotLevel.hard, random: rng),
        };
        playOut(g, _SeededDice(rng), bots);
        if ((g.ranking!.first == red) == hardIsRed) hardWins++;
      }
      expect(hardWins / games, greaterThan(0.6), reason: 'hard won $hardWins of $games');
    });
  });
}

class _SeededDice implements DiceSource {
  final Random rng;
  _SeededDice(this.rng);
  @override
  int roll() => rng.nextInt(6) + 1;
}

// Computed independently with Python's hmac/hashlib (see ludo/README.md), not by this code.
const _knownRolls = <int>[1, 3, 5, 4, 5, 2, 6, 4, 1, 6, 3, 2];
