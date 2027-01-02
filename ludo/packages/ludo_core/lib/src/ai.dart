/// Computer players for offline play, and the "Auto" player that covers for someone who timed
/// out or disconnected online (the server uses the same logic, so the choice is the same).
library;

import 'dart:math';

import 'board.dart';
import 'engine.dart';

enum BotLevel { easy, medium, hard }

class LudoBot {
  final BotLevel level;
  final Random _rng;

  LudoBot(this.level, {Random? random}) : _rng = random ?? Random();

  /// Picks one of [game.legalMoves]. The game must be waiting for a move.
  Move choose(LudoGame game) {
    final moves = game.legalMoves;
    if (moves.isEmpty) throw StateError('No legal moves');
    if (moves.length == 1) return moves.first;
    switch (level) {
      case BotLevel.easy:
        // Mostly random, but never misses an obvious cut or a token going home.
        final obvious = moves.where((m) => m.cuts.isNotEmpty || m.reachesHome).toList();
        if (obvious.isNotEmpty && _rng.nextDouble() < 0.5) return obvious[_rng.nextInt(obvious.length)];
        return moves[_rng.nextInt(moves.length)];
      case BotLevel.medium:
        return _best(game, moves, lookDanger: false);
      case BotLevel.hard:
        return _best(game, moves, lookDanger: true);
    }
  }

  Move _best(LudoGame g, List<Move> moves, {required bool lookDanger}) {
    Move? best;
    var bestScore = double.negativeInfinity;
    for (final m in moves) {
      // Small random noise so the bot is not perfectly predictable.
      final s = score(g, m, lookDanger: lookDanger) + _rng.nextDouble() * (lookDanger ? 0.5 : 3);
      if (s > bestScore) {
        bestScore = s;
        best = m;
      }
    }
    return best!;
  }

  /// How good [m] looks. Public so it can be unit-tested and tuned.
  static double score(LudoGame g, Move m, {required bool lookDanger}) {
    var s = 0.0;
    for (final c in m.cuts) {
      // Cutting a token that had come far hurts the opponent more.
      s += 60 + g.tokens[c.color]![c.token] * 1.2;
    }
    if (m.reachesHome) s += 50;
    if (m.opensToken) s += 35;
    if (m.to >= homeColumnStart && m.from <= lastTrackProgress && m.from >= 0) s += 30; // into the safe home column
    s += (m.to - max(m.from, 0)) * 0.4; // plain progress

    final landing = trackSquare(m.color, m.to);
    if (landing != null && isSafeSquare(landing)) s += 12;

    if (lookDanger) {
      // Leaving a threatened square is good; landing in reach of opponents is bad. The risk
      // grows with how far the token has travelled (more to lose).
      final fromSquare = trackSquare(m.color, m.from);
      if (fromSquare != null && !isSafeSquare(fromSquare)) {
        s += threat(g, m.color, fromSquare) * (10 + m.from * 0.5);
      }
      if (landing != null && !isSafeSquare(landing)) {
        s -= threat(g, m.color, landing) * (14 + m.to * 0.6);
      }
      // In 2 vs 2, prefer moving the token that is furthest behind when nothing else matters,
      // so the team does not leave a straggler.
      if (g.isTeamGame && m.from >= 0) s += (lastTrackProgress - m.from) * 0.05;
    } else {
      if (landing != null && !isSafeSquare(landing) && threat(g, m.color, landing) > 0) s -= 15;
    }
    return s;
  }

  /// Rough chance (0..1) that an opponent of [mover] can land on [square] with their next roll.
  static double threat(LudoGame g, LudoColor mover, int square) {
    var hitters = 0.0;
    for (final e in g.tokens.entries) {
      if (g.areTeammates(e.key, mover)) continue;
      for (final p in e.value) {
        if (p < 0 || p > lastTrackProgress) continue;
        // How many steps this opponent token needs to reach the square along its own path.
        final dist = (square - trackSquare(e.key, p)! + trackLength) % trackLength;
        if (dist >= 1 && dist <= 6 && p + dist <= lastTrackProgress) hitters += 1 / 6;
      }
    }
    return min(1.0, hitters);
  }
}
