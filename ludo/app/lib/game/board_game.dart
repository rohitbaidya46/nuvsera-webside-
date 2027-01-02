import 'dart:async';
import 'dart:math' as math;
import 'dart:ui';

import 'package:flame/components.dart';
import 'package:flame/events.dart';
import 'package:flame/game.dart';
import 'package:flutter/services.dart';
import 'package:ludo_core/ludo_core.dart';

import 'board_theme.dart';
import 'controller.dart';

/// The Flame game that draws the 15x15 board and the tokens. It owns no rules: it shows
/// [GameController.game] and forwards taps to the controller. Token moves are animated here;
/// the dice live in Flutter (see dice.dart).
class LudoBoardGame extends FlameGame {
  final GameController controller;
  BoardTheme theme;
  bool shapes;
  bool vibration;

  late final _BoardComponent _board;
  final Map<(LudoColor, int), TokenComponent> _tokens = {};

  LudoBoardGame({required this.controller, required this.theme, this.shapes = true, this.vibration = true});

  /// Side of one board square in logical pixels.
  double get cell => size.x / 15;

  @override
  Color backgroundColor() => const Color(0x00000000);

  @override
  Future<void> onLoad() async {
    _board = _BoardComponent(this);
    add(_board);
    for (final seat in controller.game.seats) {
      for (var i = 0; i < controller.game.rules.tokensPerPlayer; i++) {
        final t = TokenComponent(this, seat.color, i);
        _tokens[(seat.color, i)] = t;
        add(t);
      }
    }
    controller.addListener(_onChange);
    _layout(snap: true);
  }

  @override
  void onRemove() {
    controller.removeListener(_onChange);
    for (final t in _tokens.values) {
      t.cancel();
    }
    super.onRemove();
  }

  @override
  void onGameResize(Vector2 size) {
    super.onGameResize(size);
    if (isLoaded) {
      _board.size = size;
      _board.redraw();
      _layout(snap: true);
    }
  }

  void setTheme(BoardTheme t, {required bool shapes}) {
    theme = t;
    this.shapes = shapes;
    if (isLoaded) _board.redraw();
  }

  void _onChange() => _layout();

  /// Puts every token that is not animating on its square. Tokens sharing a square are drawn
  /// smaller and side by side, so each one can still be seen and tapped.
  void _layout({bool snap = false}) {
    if (!isLoaded) return;
    final game = controller.game;
    final groups = <Cell, List<TokenComponent>>{};
    for (final t in _tokens.values) {
      final p = t.frozenProgress ?? game.tokens[t.color]![t.index];
      groups.putIfAbsent(cellFor(t.color, p, t.index), () => []).add(t);
    }
    final movable = controller.movable;
    for (final MapEntry(key: c, value: list) in groups.entries) {
      final n = list.length;
      for (var k = 0; k < n; k++) {
        final t = list[k];
        t.movable = movable.contains((t.color, t.index));
        t.scaleInCell = n == 1 ? 1 : (n == 2 ? 0.72 : 0.58);
        final off = _stackOffset(k, n);
        final target = Vector2((c.col + 0.5 + off.dx) * cell, (c.row + 0.5 + off.dy) * cell);
        if (!t.animating) {
          if (snap) {
            t.position = target;
          } else {
            t.slideTo(target);
          }
        }
        t.priority = t.movable ? 20 : 10;
      }
    }
  }

  Offset _stackOffset(int k, int n) {
    if (n == 1) return Offset.zero;
    if (n == 2) return Offset(k == 0 ? -0.2 : 0.2, 0);
    const spots = [Offset(-0.22, -0.22), Offset(0.22, -0.22), Offset(-0.22, 0.22), Offset(0.22, 0.22)];
    return spots[k % 4];
  }

  Vector2 _centreOf(LudoColor c, int progress, int index) {
    final cl = cellFor(c, progress, index);
    return Vector2((cl.col + 0.5) * cell, (cl.row + 0.5) * cell);
  }

  /// Hops the token square by square along the move's path.
  Future<void> moveToken(Move m) {
    final t = _tokens[(m.color, m.token)];
    if (t == null || !isMounted) return Future.value();
    // Cut tokens are already back in base in the game state; keep them on the landing square
    // until sendToBase shows them going home.
    final landing = trackSquare(m.color, m.to);
    if (landing != null) {
      for (final v in m.cuts) {
        _tokens[(v.color, v.token)]?.frozenProgress = (landing - v.color.startSquare + trackLength) % trackLength;
      }
    }
    final points = [for (final p in m.path) _centreOf(m.color, p, m.token)];
    if (vibration) HapticFeedback.selectionClick();
    return t.hopAlong(points, stepSeconds: 0.13, hopHeight: cell * 0.45).then((_) {
      _layout();
    });
  }

  /// Sends a cut token back to its base: a quick slide back along the track.
  Future<void> sendToBase(LudoColor color, int token, int fromProgress) {
    final t = _tokens[(color, token)];
    if (t == null || !isMounted) return Future.value();
    if (vibration) HapticFeedback.mediumImpact();
    final points = <Vector2>[
      for (var p = fromProgress - 1; p >= 0; p -= math.max(1, fromProgress ~/ 10)) _centreOf(color, p, token),
      _centreOf(color, baseProgress, token),
    ];
    t.frozenProgress = null;
    return t.hopAlong(points, stepSeconds: 0.035, hopHeight: 0).then((_) => _layout());
  }

  TokenComponent? tokenAt(LudoColor c, int i) => _tokens[(c, i)];
}

/// Draws the board once into a picture; redrawn only when the size or theme changes.
class _BoardComponent extends PositionComponent {
  final LudoBoardGame g;
  Picture? _picture;

  _BoardComponent(this.g) : super(priority: 0);

  @override
  Future<void> onLoad() async {
    size = g.size;
    redraw();
  }

  void redraw() {
    final rec = PictureRecorder();
    _paintBoard(Canvas(rec), g.cell, g.theme);
    _picture?.dispose();
    _picture = rec.endRecording();
  }

  @override
  void render(Canvas canvas) {
    if (_picture != null) canvas.drawPicture(_picture!);
  }

  @override
  void onRemove() {
    _picture?.dispose();
    _picture = null;
    super.onRemove();
  }
}

void _paintBoard(Canvas canvas, double s, BoardTheme th) {
  final full = Rect.fromLTWH(0, 0, s * 15, s * 15);
  canvas.drawRRect(RRect.fromRectAndRadius(full, Radius.circular(s * 0.4)), Paint()..color = th.background);
  Rect cellRect(int c, int r) => Rect.fromLTWH(c * s, r * s, s, s);
  final line = Paint()
    ..color = th.line
    ..style = PaintingStyle.stroke
    ..strokeWidth = math.max(1, s * 0.04);

  // Bases.
  for (final c in LudoColor.values) {
    final (c0, r0) = switch (c) {
      LudoColor.red => (0, 0),
      LudoColor.green => (9, 0),
      LudoColor.yellow => (9, 9),
      LudoColor.blue => (0, 9),
    };
    final outer = Rect.fromLTWH(c0 * s, r0 * s, 6 * s, 6 * s);
    canvas.drawRRect(
      RRect.fromRectAndRadius(outer.deflate(s * 0.08), Radius.circular(s * 0.5)),
      Paint()..color = th.of(c),
    );
    final inner = outer.deflate(s * 0.75);
    canvas.drawRRect(RRect.fromRectAndRadius(inner, Radius.circular(s * 0.45)), Paint()..color = th.baseInner);
    for (final slot in baseCells(c)) {
      final centre = cellRect(slot.col, slot.row).center;
      canvas.drawCircle(centre, s * 0.42, Paint()..color = th.of(c).withValues(alpha: 0.28));
      canvas.drawCircle(centre, s * 0.42, line);
    }
  }

  // Track squares.
  for (var i = 0; i < trackCells.length; i++) {
    final cl = trackCells[i];
    final r = cellRect(cl.col, cl.row);
    final startOf = LudoColor.values.where((c) => c.startSquare == i).firstOrNull;
    canvas.drawRect(r, Paint()..color = startOf == null ? th.cell : th.of(startOf));
    canvas.drawRect(r, line);
    if (isSafeSquare(i)) {
      _drawStar(canvas, r.center, s * 0.32, Paint()..color = startOf == null ? th.star : const Color(0xCCFFFFFF));
    }
  }

  // Home columns.
  for (final c in LudoColor.values) {
    for (final cl in homeColumnCells(c)) {
      final r = cellRect(cl.col, cl.row);
      canvas.drawRect(r, Paint()..color = th.of(c));
      canvas.drawRect(r, line);
    }
  }

  // Centre: four triangles pointing to the middle, each in the colour whose path ends there.
  final centre = Offset(7.5 * s, 7.5 * s);
  final a = Offset(6 * s, 6 * s), b = Offset(9 * s, 6 * s), cc = Offset(9 * s, 9 * s), d = Offset(6 * s, 9 * s);
  void tri(Offset p, Offset q, LudoColor col) {
    final path = Path()
      ..moveTo(p.dx, p.dy)
      ..lineTo(q.dx, q.dy)
      ..lineTo(centre.dx, centre.dy)
      ..close();
    canvas.drawPath(path, Paint()..color = th.of(col));
    canvas.drawPath(path, line);
  }

  tri(a, d, LudoColor.red);
  tri(a, b, LudoColor.green);
  tri(b, cc, LudoColor.yellow);
  tri(d, cc, LudoColor.blue);
}

void _drawStar(Canvas canvas, Offset c, double r, Paint paint) {
  final path = Path();
  for (var i = 0; i < 10; i++) {
    final rad = i.isEven ? r : r * 0.45;
    final ang = -math.pi / 2 + i * math.pi / 5;
    final p = Offset(c.dx + rad * math.cos(ang), c.dy + rad * math.sin(ang));
    i == 0 ? path.moveTo(p.dx, p.dy) : path.lineTo(p.dx, p.dy);
  }
  canvas.drawPath(path..close(), paint);
}

/// One token. Tap it to move it (when it pulses).
class TokenComponent extends PositionComponent with TapCallbacks {
  final LudoBoardGame g;
  final LudoColor color;
  final int index;

  bool movable = false;
  double scaleInCell = 1;
  double _shownScale = 1;

  /// While set, layout keeps the token at this progress (used while a cut is being shown).
  int? frozenProgress;

  // Path animation.
  final List<Vector2> _queue = [];
  Vector2 _from = Vector2.zero();
  double _t = 0, _step = 0.12, _hop = 0;
  Completer<void>? _done;
  double _pulse = 0;

  // Short slide when layout changes (e.g. tokens regroup).
  Vector2? _slideTarget;

  TokenComponent(this.g, this.color, this.index) : super(anchor: Anchor.center);

  bool get animating => _done != null;

  Future<void> hopAlong(List<Vector2> points, {required double stepSeconds, required double hopHeight}) {
    cancel();
    if (points.isEmpty) return Future.value();
    _queue.addAll(points);
    _from = position.clone();
    _t = 0;
    _step = stepSeconds;
    _hop = hopHeight;
    _slideTarget = null;
    priority = 30;
    _done = Completer<void>();
    return _done!.future;
  }

  void slideTo(Vector2 target) {
    if ((target - position).length < 0.5) {
      position = target;
      return;
    }
    _slideTarget = target;
  }

  /// Finishes any running animation at once (used when the board goes away).
  void cancel() {
    if (_queue.isNotEmpty) position = _queue.last.clone();
    _queue.clear();
    final d = _done;
    _done = null;
    d?.complete();
  }

  @override
  void update(double dt) {
    _pulse = (_pulse + dt * 3.2) % (math.pi * 2);
    _shownScale += (scaleInCell - _shownScale) * math.min(1, dt * 12);
    size = Vector2.all(g.cell * 1.0);
    if (_queue.isNotEmpty) {
      _t += dt / _step;
      final to = _queue.first;
      final k = math.min(1.0, _t);
      position = _from + (to - _from) * k;
      // A hop: up and down over each square.
      position.y -= math.sin(k * math.pi) * _hop;
      if (_t >= 1) {
        position = to.clone();
        _from = to.clone();
        _queue.removeAt(0);
        _t = 0;
        if (_queue.isEmpty) {
          final d = _done;
          _done = null;
          d?.complete();
        }
      }
    } else if (_slideTarget != null) {
      final diff = _slideTarget! - position;
      if (diff.length < 0.5) {
        position = _slideTarget!;
        _slideTarget = null;
      } else {
        position += diff * math.min(1, dt * 14);
      }
    }
  }

  @override
  void render(Canvas canvas) {
    final s = g.cell;
    final c = Offset(size.x / 2, size.y / 2);
    final r = s * 0.36 * _shownScale;
    final col = g.theme.of(color);
    if (movable) {
      // A pulsing ring shows which tokens can move.
      final pr = r * (1.35 + 0.12 * math.sin(_pulse));
      canvas.drawCircle(c, pr, Paint()..color = const Color(0xFFFFFFFF).withValues(alpha: 0.85));
      canvas.drawCircle(
        c,
        pr,
        Paint()
          ..color = col
          ..style = PaintingStyle.stroke
          ..strokeWidth = s * 0.08,
      );
    }
    // Shadow, rim, body and a highlight give a small 3D look.
    canvas.drawOval(
      Rect.fromCenter(center: c + Offset(0, r * 0.55), width: r * 2.0, height: r * 0.9),
      Paint()..color = const Color(0x55000000),
    );
    canvas.drawCircle(c, r, Paint()..color = const Color(0xFFFFFFFF));
    canvas.drawCircle(c, r * 0.82, Paint()..color = col);
    if (g.theme.glow) {
      canvas.drawCircle(
        c,
        r * 1.1,
        Paint()
          ..color = col.withValues(alpha: 0.5)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6),
      );
    }
    canvas.drawCircle(c - Offset(r * 0.3, r * 0.3), r * 0.22, Paint()..color = const Color(0x66FFFFFF));
    if (g.shapes) _drawShape(canvas, c, r * 0.42, tokenShape(color));
  }

  void _drawShape(Canvas canvas, Offset c, double r, TokenShape shape) {
    final p = Paint()..color = const Color(0xF2FFFFFF);
    switch (shape) {
      case TokenShape.circle:
        canvas.drawCircle(c, r * 0.8, p);
      case TokenShape.square:
        canvas.drawRect(Rect.fromCenter(center: c, width: r * 1.5, height: r * 1.5), p);
      case TokenShape.triangle:
        canvas.drawPath(
          Path()
            ..moveTo(c.dx, c.dy - r)
            ..lineTo(c.dx + r * 0.95, c.dy + r * 0.7)
            ..lineTo(c.dx - r * 0.95, c.dy + r * 0.7)
            ..close(),
          p,
        );
      case TokenShape.diamond:
        canvas.drawPath(
          Path()
            ..moveTo(c.dx, c.dy - r)
            ..lineTo(c.dx + r * 0.8, c.dy)
            ..lineTo(c.dx, c.dy + r)
            ..lineTo(c.dx - r * 0.8, c.dy)
            ..close(),
          p,
        );
    }
  }

  @override
  bool containsLocalPoint(Vector2 point) {
    // A generous tap area: the whole square, at least 48 logical pixels.
    final half = math.max(g.cell, 48) / 2;
    final c = size / 2;
    return (point.x - c.x).abs() <= half && (point.y - c.y).abs() <= half;
  }

  @override
  void onTapDown(TapDownEvent event) {
    if (movable) g.controller.tapToken(color, index);
  }
}
