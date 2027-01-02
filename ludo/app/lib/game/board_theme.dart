import 'dart:ui';

import 'package:ludo_core/ludo_core.dart';

enum BoardThemeId { classic, royalGold, neonNight, wooden, rangoli }

/// Colours for one board theme. Token colours stay recognisable in every theme, and every
/// colour also has its own shape on the token (see [tokenShape]) for colourblind players.
class BoardTheme {
  final BoardThemeId id;
  final Color background;
  final Color cell;
  final Color line;
  final Color baseInner;
  final Color star;
  final Map<LudoColor, Color> colors;
  final bool glow;

  const BoardTheme({
    required this.id,
    required this.background,
    required this.cell,
    required this.line,
    required this.baseInner,
    required this.star,
    required this.colors,
    this.glow = false,
  });

  Color of(LudoColor c) => colors[c]!;

  static BoardTheme byId(BoardThemeId id) => all.firstWhere((t) => t.id == id);

  static const all = [
    BoardTheme(
      id: BoardThemeId.classic,
      background: Color(0xFFFFFFFF),
      cell: Color(0xFFFFFFFF),
      line: Color(0xFFB0BEC5),
      baseInner: Color(0xFFFFFFFF),
      star: Color(0xFF90A4AE),
      colors: {
        LudoColor.red: Color(0xFFE53935),
        LudoColor.green: Color(0xFF2E9E48),
        LudoColor.yellow: Color(0xFFF9C80E),
        LudoColor.blue: Color(0xFF1E7BE0),
      },
    ),
    BoardTheme(
      id: BoardThemeId.royalGold,
      background: Color(0xFF1B1410),
      cell: Color(0xFF2A2018),
      line: Color(0xFFC9A24A),
      baseInner: Color(0xFF3A2C20),
      star: Color(0xFFE8C66A),
      colors: {
        LudoColor.red: Color(0xFFC62828),
        LudoColor.green: Color(0xFF2E8B57),
        LudoColor.yellow: Color(0xFFE8B923),
        LudoColor.blue: Color(0xFF2F5FB3),
      },
    ),
    BoardTheme(
      id: BoardThemeId.neonNight,
      background: Color(0xFF0B0B1E),
      cell: Color(0xFF15153A),
      line: Color(0xFF3B3B7A),
      baseInner: Color(0xFF101030),
      star: Color(0xFF9A8CFF),
      glow: true,
      colors: {
        LudoColor.red: Color(0xFFFF3D6E),
        LudoColor.green: Color(0xFF2EF2A0),
        LudoColor.yellow: Color(0xFFFFE14D),
        LudoColor.blue: Color(0xFF38B6FF),
      },
    ),
    BoardTheme(
      id: BoardThemeId.wooden,
      background: Color(0xFFB9854F),
      cell: Color(0xFFE9C894),
      line: Color(0xFF8A5A2B),
      baseInner: Color(0xFFF3DDB6),
      star: Color(0xFF8A5A2B),
      colors: {
        LudoColor.red: Color(0xFFB23A2E),
        LudoColor.green: Color(0xFF4E8A3A),
        LudoColor.yellow: Color(0xFFE0A93A),
        LudoColor.blue: Color(0xFF3B6A9A),
      },
    ),
    BoardTheme(
      id: BoardThemeId.rangoli,
      background: Color(0xFFFFF1DC),
      cell: Color(0xFFFFFAF1),
      line: Color(0xFFE0A96D),
      baseInner: Color(0xFFFFF6E8),
      star: Color(0xFFD0487C),
      colors: {
        LudoColor.red: Color(0xFFD7263D),
        LudoColor.green: Color(0xFF1B998B),
        LudoColor.yellow: Color(0xFFF4A300),
        LudoColor.blue: Color(0xFF2E4BC6),
      },
    ),
  ];
}

enum TokenShape { circle, triangle, square, diamond }

/// The shape printed on each colour's tokens, so colour is never the only difference.
TokenShape tokenShape(LudoColor c) => switch (c) {
  LudoColor.red => TokenShape.circle,
  LudoColor.green => TokenShape.triangle,
  LudoColor.yellow => TokenShape.square,
  LudoColor.blue => TokenShape.diamond,
};
