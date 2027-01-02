import 'dart:async';
import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

/// A real 3D dice: a cube drawn with perspective, lit from the top left, that tumbles and
/// lands on the value it is given. The value always comes from outside (secure dice in
/// offline games, the server online); this widget only shows it.
class Dice3D extends StatefulWidget {
  final double size;
  final int value;
  final Color accent;
  final bool enabled;
  final VoidCallback? onTap;

  const Dice3D({
    super.key,
    required this.size,
    required this.value,
    required this.accent,
    this.enabled = false,
    this.onTap,
  });

  @override
  State<Dice3D> createState() => Dice3DState();
}

class Dice3DState extends State<Dice3D> with SingleTickerProviderStateMixin {
  late final AnimationController _anim = AnimationController(vsync: this, duration: const Duration(milliseconds: 720));
  late int _shown = widget.value;
  int _spinsX = 0, _spinsY = 0;
  Completer<void>? _done;

  /// Tumbles and lands on [value]. Completes when the dice has stopped.
  Future<void> roll(int value) {
    _done?.complete();
    final r = math.Random();
    _shown = value;
    _spinsX = 1 + r.nextInt(2);
    _spinsY = 1 + r.nextInt(2);
    _done = Completer<void>();
    _anim.forward(from: 0).whenCompleteOrCancel(() {
      _done?.complete();
      _done = null;
    });
    return _done!.future;
  }

  @override
  void dispose() {
    _done?.complete();
    _anim.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: widget.enabled,
      label: 'Dice ${widget.enabled ? '' : _shown}',
      child: GestureDetector(
        onTap: widget.enabled ? widget.onTap : null,
        behavior: HitTestBehavior.opaque,
        child: AnimatedBuilder(
          animation: _anim,
          builder: (context, _) {
            final t = Curves.easeOutCubic.transform(_anim.value);
            final (bx, by) = _targetAngles(_shown);
            final rx = bx + (1 - t) * _spinsX * 2 * math.pi;
            final ry = by + (1 - t) * _spinsY * 2 * math.pi;
            // A small bounce while it lands.
            final lift = math.sin(_anim.value * math.pi) * widget.size * 0.18;
            return Transform.translate(
              offset: Offset(0, -lift),
              child: SizedBox.square(
                dimension: widget.size,
                child: CustomPaint(
                  painter: _DicePainter(rx: rx, ry: ry, accent: widget.accent, glow: widget.enabled),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

/// Base rotation that turns the face showing [v] towards the viewer.
(double, double) _targetAngles(int v) => switch (v) {
  1 => (0.0, 0.0),
  6 => (0.0, math.pi),
  3 => (0.0, -math.pi / 2),
  4 => (0.0, math.pi / 2),
  2 => (math.pi / 2, 0.0),
  _ => (-math.pi / 2, 0.0), // 5
};

class _V {
  final double x, y, z;
  const _V(this.x, this.y, this.z);
  _V operator +(_V o) => _V(x + o.x, y + o.y, z + o.z);
  _V operator *(double k) => _V(x * k, y * k, z * k);
  _V rotX(double a) => _V(x, y * math.cos(a) - z * math.sin(a), y * math.sin(a) + z * math.cos(a));
  _V rotY(double a) => _V(x * math.cos(a) + z * math.sin(a), y, -x * math.sin(a) + z * math.cos(a));
}

class _Face {
  final int value;
  final _V centre, u, v;
  const _Face(this.value, this.centre, this.u, this.v);
}

// Opposite faces add up to 7, as on a real dice.
const _faces = [
  _Face(1, _V(0, 0, 1), _V(1, 0, 0), _V(0, 1, 0)),
  _Face(6, _V(0, 0, -1), _V(-1, 0, 0), _V(0, 1, 0)),
  _Face(3, _V(1, 0, 0), _V(0, 0, -1), _V(0, 1, 0)),
  _Face(4, _V(-1, 0, 0), _V(0, 0, 1), _V(0, 1, 0)),
  _Face(2, _V(0, 1, 0), _V(1, 0, 0), _V(0, 0, -1)),
  _Face(5, _V(0, -1, 0), _V(1, 0, 0), _V(0, 0, 1)),
];

const _pips = <int, List<(double, double)>>{
  1: [(0, 0)],
  2: [(-0.5, -0.5), (0.5, 0.5)],
  3: [(-0.5, -0.5), (0, 0), (0.5, 0.5)],
  4: [(-0.5, -0.5), (0.5, -0.5), (-0.5, 0.5), (0.5, 0.5)],
  5: [(-0.5, -0.5), (0.5, -0.5), (0, 0), (-0.5, 0.5), (0.5, 0.5)],
  6: [(-0.5, -0.55), (0.5, -0.55), (-0.5, 0), (0.5, 0), (-0.5, 0.55), (0.5, 0.55)],
};

class _DicePainter extends CustomPainter {
  final double rx, ry;
  final Color accent;
  final bool glow;

  _DicePainter({required this.rx, required this.ry, required this.accent, required this.glow});

  @override
  void paint(Canvas canvas, Size size) {
    final half = size.width * 0.3;
    final centre = size.center(Offset.zero);
    // A fixed tilt so three faces show, then the rolling rotation.
    _V tf(_V p) => p.rotY(ry).rotX(rx).rotY(0.42).rotX(-0.38);
    Offset project(_V p) {
      const d = 5.0; // viewer distance in cube half-sizes
      final k = d / (d - p.z);
      return centre + Offset(p.x * k * half, p.y * k * half);
    }

    if (glow) {
      canvas.drawCircle(
        centre,
        half * 1.55,
        Paint()
          ..color = accent.withValues(alpha: 0.45)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 10),
      );
    }
    canvas.drawOval(
      Rect.fromCenter(center: centre + Offset(0, half * 1.35), width: half * 2.2, height: half * 0.5),
      Paint()..color = const Color(0x44000000),
    );

    final visible = <(_Face, _V, _V, _V, double)>[];
    for (final f in _faces) {
      final n = tf(f.centre);
      if (n.z <= 0.02) continue; // facing away
      visible.add((f, n, tf(f.u), tf(f.v), n.z));
    }
    visible.sort((a, b) => a.$5.compareTo(b.$5));
    const light = _V(-0.45, -0.6, 0.66);
    for (final (f, n, u, v, _) in visible) {
      final corners = [n + u * -1 + v * -1, n + u + v * -1, n + u + v, n + u * -1 + v];
      final path = Path()..addPolygon([for (final c in corners) project(c)], true);
      final lit = (0.72 + 0.28 * (n.x * light.x + n.y * light.y + n.z * light.z)).clamp(0.55, 1.0);
      final base = Color.lerp(const Color(0xFF9E9E9E), const Color(0xFFFFFDF7), lit)!;
      canvas.drawPath(path, Paint()..color = base);
      canvas.drawPath(
        path,
        Paint()
          ..color = accent.withValues(alpha: 0.9)
          ..style = PaintingStyle.stroke
          ..strokeWidth = size.width * 0.03
          ..strokeJoin = StrokeJoin.round,
      );
      final pipPaint = Paint()..color = f.value == 1 ? const Color(0xFFD32F2F) : const Color(0xFF263238);
      final pr = f.value == 1 ? 0.27 : 0.17;
      for (final (a, b) in _pips[f.value]!) {
        final pip = Path();
        for (var i = 0; i <= 16; i++) {
          final th = i / 16 * 2 * math.pi;
          final p = project(n + u * (a + pr * math.cos(th)) + v * (b + pr * math.sin(th)));
          i == 0 ? pip.moveTo(p.dx, p.dy) : pip.lineTo(p.dx, p.dy);
        }
        canvas.drawPath(pip, pipPaint);
      }
    }
  }

  @override
  bool shouldRepaint(_DicePainter old) => old.rx != rx || old.ry != ry || old.accent != accent || old.glow != glow;
}
