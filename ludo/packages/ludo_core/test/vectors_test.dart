import 'dart:convert';
import 'dart:io';

import 'package:ludo_core/ludo_core.dart';
import 'package:test/test.dart';

/// Replays vectors/games.json.gz (written by tool/export_vectors.dart). The TypeScript server
/// runs the same replay; if the rules change, regenerate the file and update both sides.
void main() {
  final file = File('vectors/games.json.gz');
  final data = jsonDecode(utf8.decode(gzip.decode(file.readAsBytesSync()))) as Map<String, dynamic>;
  for (final c in (data['cases'] as List).cast<Map<String, dynamic>>()) {
    test('replays ${c['name']}', () {
      final g = LudoGame.fromJson((c['start'] as Map).cast<String, Object?>());
      for (final a in (c['actions'] as List).cast<Map<String, dynamic>>()) {
        g.roll(a['roll'] as int);
        if (a.containsKey('move')) {
          expect([for (final m in g.legalMoves) m.token], a['legal']);
          g.move(a['move'] as int);
        }
        final j = g.toJson();
        expect(jsonEncode({for (final k in (a['after'] as Map).keys) k: j[k]}), jsonEncode(a['after']));
      }
      if (!g.isOver) g.endByTime();
      expect(jsonEncode(g.toJson()), jsonEncode(c['final']));
    });
  }
}
