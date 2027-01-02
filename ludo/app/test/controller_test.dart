import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo_app/game/controller.dart';
import 'package:ludo_core/ludo_core.dart';

class _SeededDice implements DiceSource {
  final Random r;
  _SeededDice(this.r);
  @override
  int roll() => r.nextInt(6) + 1;
}

MatchSetup _bots(LudoRules rules, List<LudoColor> colors, {bool teams = false}) => MatchSetup(
  rules: rules,
  players: [
    for (final c in colors)
      PlayerSetup(color: c, name: c.name, kind: PlayerKind.bot, level: BotLevel.hard, team: teams ? c.index % 2 : null),
  ],
);

void main() {
  testWidgets('bots play whole games to the end in every mode', (tester) async {
    final setups = [
      _bots(LudoRules.oneVsOne, [LudoColor.red, LudoColor.yellow]),
      _bots(LudoRules.classic, LudoColor.values),
      _bots(LudoRules.quick, [LudoColor.red, LudoColor.yellow]),
      _bots(LudoRules.teams, LudoColor.values, teams: true),
    ];
    for (final (i, s) in setups.indexed) {
      final c = GameController(s, dice: _SeededDice(Random(i)), botDelay: const Duration(milliseconds: 10));
      c.start();
      var ticks = 0;
      while (!c.game.isOver && ticks++ < 200000) {
        await tester.pump(const Duration(milliseconds: 50));
      }
      expect(c.game.isOver, isTrue, reason: 'setup $i');
      expect(c.game.ranking, isNotNull);
      c.dispose();
      await tester.pump(const Duration(seconds: 3)); // let message timers finish
    }
  });

  testWidgets('a person who keeps missing turns is put on Auto', (tester) async {
    final c = GameController(
      MatchSetup(
        rules: LudoRules.oneVsOne.copyWith(turnSeconds: 10),
        players: const [
          PlayerSetup(color: LudoColor.red, name: 'me', kind: PlayerKind.human),
          PlayerSetup(color: LudoColor.yellow, name: 'bot', kind: PlayerKind.bot),
        ],
      ),
      dice: ScriptedDice(List.filled(40, 2)), // never a 6: every turn passes
      botDelay: const Duration(milliseconds: 10),
    );
    c.start();
    expect(c.canRoll, isTrue);
    for (var turn = 0; turn < 3; turn++) {
      await tester.pump(const Duration(seconds: 11)); // red times out
      await tester.pump(const Duration(seconds: 2)); // the roll and yellow's turn
    }
    expect(c.game.seatOf(LudoColor.red).status, SeatStatus.auto);
    c.takeBackControl(LudoColor.red);
    expect(c.game.seatOf(LudoColor.red).status, SeatStatus.active);
    c.dispose();
    await tester.pump(const Duration(seconds: 3)); // let message timers finish
  });

  testWidgets('Timer mode ends when the clock runs out', (tester) async {
    final c = GameController(
      MatchSetup(
        rules: LudoRules.timer.copyWith(timeLimit: const Duration(seconds: 30)),
        players: const [
          PlayerSetup(color: LudoColor.red, name: 'a', kind: PlayerKind.bot),
          PlayerSetup(color: LudoColor.yellow, name: 'b', kind: PlayerKind.bot),
        ],
      ),
      dice: _SeededDice(Random(5)),
      botDelay: const Duration(milliseconds: 500),
    );
    c.start();
    for (var i = 0; i < 40 && !c.game.isOver; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    expect(c.game.isOver, isTrue);
    expect(c.timeLeftSeconds, 0);
    c.dispose();
    await tester.pump(const Duration(seconds: 3)); // let message timers finish
  });
}
