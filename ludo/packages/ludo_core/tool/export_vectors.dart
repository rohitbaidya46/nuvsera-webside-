// Writes vectors/games.json.gz: complete recorded games (rules, seats, every roll and chosen
// token, and the state after each action). The Phase 2 TypeScript server replays these and
// must end in exactly the same state, so the online rules cannot drift from the offline ones.
//
//   dart run tool/export_vectors.dart
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:ludo_core/ludo_core.dart';

/// The parts of the state that change each action (the full state is checked at the end).
Map<String, Object?> compact(LudoGame g) {
  final j = g.toJson();
  return {
    for (final k in ['tokens', 'points', 'finished', 'currentSeat', 'phase', 'sixesInRow']) k: j[k],
  };
}

void main() {
  final cases = <Map<String, Object?>>[];
  final setups = <(String, LudoRules, List<Seat> Function())>[
    (
      '1v1',
      LudoRules.oneVsOne,
      () => [Seat(color: LudoColor.red, name: 'a'), Seat(color: LudoColor.yellow, name: 'b')],
    ),
    ('4p-classic', LudoRules.classic, () => [for (final c in LudoColor.values) Seat(color: c, name: c.name)]),
    (
      '4p-blockades-open16',
      LudoRules.classic.copyWith(blockades: true, openOn: {1, 6}),
      () => [for (final c in LudoColor.values) Seat(color: c, name: c.name)],
    ),
    ('3p', LudoRules.classic, () => [for (final c in LudoColor.values.take(3)) Seat(color: c, name: c.name)]),
    ('quick', LudoRules.quick, () => [Seat(color: LudoColor.red, name: 'a'), Seat(color: LudoColor.yellow, name: 'b')]),
    ('timer', LudoRules.timer, () => [for (final c in LudoColor.values) Seat(color: c, name: c.name)]),
    ('2v2', LudoRules.teams, () => [for (final c in LudoColor.values) Seat(color: c, name: c.name, team: c.index % 2)]),
    (
      '2v2-no-roll-for-mate',
      LudoRules.teams.copyWith(rollForTeammate: false),
      () => [for (final c in LudoColor.values) Seat(color: c, name: c.name, team: c.index % 2)],
    ),
  ];
  for (final (name, rules, seats) in setups) {
    for (var seed = 1; seed <= 3; seed++) {
      final rng = Random(seed * 1000 + name.length);
      final g = LudoGame.start(rules: rules, seats: seats());
      final start = g.toJson();
      final actions = <Map<String, Object?>>[];
      final bot = LudoBot(BotLevel.medium, random: rng);
      var n = 0;
      while (!g.isOver && n < 3000) {
        final v = rng.nextInt(6) + 1;
        g.roll(v);
        final a = <String, Object?>{'roll': v};
        if (g.phase == Phase.awaitingMove) {
          a['legal'] = [for (final m in g.legalMoves) m.token];
          final m = bot.choose(g);
          g.move(m.token);
          a['move'] = m.token;
        }
        a['after'] = compact(g);
        actions.add(a);
        n++;
      }
      if (name == 'timer' && !g.isOver) g.endByTime();
      cases.add({'name': '$name#$seed', 'start': start, 'actions': actions, 'final': g.toJson()});
    }
  }
  // gzip keeps the repository small; Node reads it with zlib.gunzipSync.
  File('vectors/games.json.gz').writeAsBytesSync(gzip.encode(utf8.encode(jsonEncode({'version': 1, 'cases': cases}))));
  stdout.writeln(
    'Wrote ${cases.length} games, ${cases.fold<int>(0, (s, c) => s + (c['actions'] as List).length)} actions',
  );
}
