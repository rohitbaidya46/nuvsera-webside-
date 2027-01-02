import 'package:ludo_core/ludo_core.dart';
import 'package:test/test.dart';

import 'helpers.dart';

void main() {
  group('2 vs 2 setup', () {
    test('red+yellow against green+blue', () {
      final g = teams();
      expect(g.isTeamGame, isTrue);
      expect(g.areTeammates(red, yellow), isTrue);
      expect(g.areTeammates(green, blue), isTrue);
      expect(g.areTeammates(red, green), isFalse);
    });

    test('teammates must sit in opposite corners', () {
      expect(
        () => LudoGame.start(
          rules: LudoRules.teams,
          seats: [
            Seat(color: red, name: 'R', team: 0),
            Seat(color: green, name: 'G', team: 0),
            Seat(color: yellow, name: 'Y', team: 1),
            Seat(color: blue, name: 'B', team: 1),
          ],
        ),
        throwsArgumentError,
      );
    });

    test('team games need all four seats', () {
      expect(
        () => LudoGame.start(
          rules: LudoRules.teams,
          seats: [
            Seat(color: red, name: 'R', team: 0),
            Seat(color: yellow, name: 'Y', team: 0),
          ],
        ),
        throwsArgumentError,
      );
    });
  });

  group('teammates', () {
    test('cannot cut each other and share the square', () {
      final g = teams();
      place(g, red, [5, -1, -1, -1]);
      place(g, yellow, [progressOn(yellow, 9), -1, -1, -1]);
      g.roll(4);
      expect(g.legalMoves.single.cuts, isEmpty);
      final e = g.move(0);
      expect(e.has<CutEvent>(), isFalse);
      expect(g.tokens[yellow]![0], progressOn(yellow, 9));
      expect(g.currentColor, green, reason: 'no bonus roll without a cut');
    });

    test('still cut opponents on a square they share with a teammate', () {
      final g = teams();
      place(g, red, [5, -1, -1, -1]);
      place(g, yellow, [progressOn(yellow, 9), -1, -1, -1]);
      place(g, green, [progressOn(green, 9), -1, -1, -1]);
      g.roll(4);
      expect(g.legalMoves.single.cuts, [(color: green, token: 0)]);
    });

    test("a teammate's pair is still a blockade to you when blockades are on", () {
      final g = teams(rules: LudoRules.teams.copyWith(blockades: true));
      place(g, red, [1, -1, -1, -1]);
      final sq = progressOn(yellow, 4);
      place(g, yellow, [sq, sq, -1, -1]);
      g.roll(5);
      expect(g.legalMoves, isEmpty);
    });
  });

  group('roll for your teammate', () {
    test('once your tokens are home you move your teammate\'s tokens', () {
      final g = teams();
      place(g, red, [56, 56, 56, 56]);
      place(g, yellow, [10, -1, -1, -1]);
      turnOf(g, red);
      g.roll(3);
      expect(g.legalMoves.single.color, yellow);
      g.move(0);
      expect(g.tokens[yellow]![0], 13);
    });

    test('with the rule off a finished player is skipped', () {
      final g = teams(rules: LudoRules.teams.copyWith(rollForTeammate: false));
      place(g, red, [56, 56, 56, 56]);
      place(g, blue, [10, -1, -1, -1]);
      turnOf(g, blue);
      g.roll(2);
      g.move(0);
      expect(g.currentColor, green, reason: 'red is done; blue -> red is skipped');
    });

    test('points for a teammate move go to the player who rolled', () {
      final g = teams();
      place(g, red, [56, 56, 56, 56]);
      place(g, yellow, [10, -1, -1, -1]);
      turnOf(g, red);
      g.roll(3);
      g.move(0);
      expect(g.points[red], 3);
      expect(g.points[yellow], 0);
    });
  });

  group('team win', () {
    test('needs all 8 tokens of both teammates home', () {
      final g = teams();
      place(g, red, [56, 56, 56, 55]);
      place(g, yellow, [40, 56, 56, 56]);
      g.roll(1);
      final e = g.move(3);
      expect(e.one<PlayerFinishedEvent>().color, red);
      expect(g.isOver, isFalse, reason: 'yellow still has a token out');
      expect(e.has<ExtraTurnEvent>(), isTrue, reason: 'red keeps rolling, now for yellow');
    });

    test('the team wins when the last token comes home', () {
      final g = teams();
      place(g, red, [56, 56, 56, 56]);
      place(g, yellow, [56, 56, 56, 53]);
      place(g, green, [40, 56, 56, 56]);
      turnOf(g, red);
      g.roll(3);
      final e = g.move(3);
      final over = e.one<GameOverEvent>();
      expect(over.winningTeam, 0);
      expect(over.ranking.take(2).toSet(), {red, yellow});
      expect(over.ranking[2], green, reason: 'the losers are ordered by how far they got');
      expect(g.isOver, isTrue);
    });

    test('a single player finishing first does not win alone', () {
      final g = teams();
      place(g, blue, [56, 56, 56, 55]);
      turnOf(g, blue);
      g.roll(1);
      g.move(3);
      expect(g.isOver, isFalse);
      expect(g.finished, [blue]);
    });

    test('Timer mode adds the teammates\' points together', () {
      final g = teams(rules: LudoRules.teams.copyWith(timeLimit: const Duration(minutes: 10)));
      g.points
        ..[red] = 30
        ..[yellow] = 5
        ..[green] = 20
        ..[blue] = 20;
      final e = g.endByTime();
      expect(e.one<GameOverEvent>().winningTeam, 1);
    });
  });
}
