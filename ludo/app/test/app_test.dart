import 'package:flame/game.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo_app/app.dart';
import 'package:ludo_app/game/controller.dart';
import 'package:ludo_app/l10n/app_localizations.dart';
import 'package:ludo_app/screens/game_screen.dart';
import 'package:ludo_app/settings.dart';
import 'package:ludo_core/ludo_core.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<Settings> _settings({String? lang}) async {
  SharedPreferences.setMockInitialValues({});
  final s = Settings();
  await s.load();
  s.language = lang;
  return s;
}

void main() {
  for (final (lang, title, button) in [
    ('en', 'Ludo Yaar', 'vs Computer'),
    ('hi', 'लूडो यार', 'कंप्यूटर के साथ'),
    ('bn', 'লুডো ইয়ার', 'কম্পিউটারের সাথে'),
  ]) {
    testWidgets('home screen in $lang', (tester) async {
      await tester.pumpWidget(LudoApp(settings: await _settings(lang: lang)));
      await tester.pumpAndSettle();
      expect(find.text(title), findsOneWidget);
      expect(find.text(button), findsOneWidget);
    });
  }

  testWidgets('vs Computer opens the setup and starts a game', (tester) async {
    tester.view.physicalSize = const Size(1080, 2340);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(LudoApp(settings: await _settings(lang: 'en')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('vs Computer'));
    await tester.pumpAndSettle();
    expect(find.text('Computer'), findsWidgets);
    final start = find.byIcon(Icons.play_arrow);
    // The list builds lazily, so scroll until the button exists.
    await tester.scrollUntilVisible(start, 300, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    await tester.tap(start);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.byType(GameScreen), findsOneWidget);
    expect(find.text('Tap the dice'), findsOneWidget);
    // Leave the game so its timers stop.
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 2));
  });

  testWidgets('roll a 6, tap the token, it opens', (tester) async {
    tester.view.physicalSize = const Size(1080, 2340);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final settings = await _settings(lang: 'en');
    settings.autoMoveSingle = false;
    const setup = MatchSetup(
      rules: LudoRules.oneVsOne,
      players: [
        PlayerSetup(color: LudoColor.red, name: 'You', kind: PlayerKind.human),
        PlayerSetup(color: LudoColor.yellow, name: 'Yellow', kind: PlayerKind.bot),
      ],
    );
    await tester.pumpWidget(
      SettingsScope(
        settings: settings,
        child: MaterialApp(
          localizationsDelegates: L10n.localizationsDelegates,
          supportedLocales: L10n.supportedLocales,
          home: GameScreen(setup: setup, dice: ScriptedDice([6, 3, 1, 1, 1, 1, 1, 1])),
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 200));
    final c = tester.state<GameScreenState>(find.byType(GameScreen)).controller;
    expect(c.canRoll, isTrue);
    // Not awaited: the roll waits for the dice animation, which only runs while we pump.
    c.tapDice();
    for (var i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(c.canMove, isTrue);
    expect(c.movable.length, 4);
    // Tap red's first base slot on the board.
    final board = tester.getRect(find.byWidgetPredicate((w) => w is GameWidget));
    final cell = board.width / 15;
    await tester.tapAt(board.topLeft + Offset(1.5 * cell, 1.5 * cell));
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(c.game.tokens[LudoColor.red]![0], 0, reason: 'token 0 is on its start square');
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 2));
  });
}
