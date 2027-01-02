import 'dart:math' as math;

import 'package:flame/game.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ludo_core/ludo_core.dart';

import '../app.dart';
import '../game/board_game.dart';
import '../game/board_theme.dart';
import '../game/controller.dart';
import '../game/dice.dart';
import '../l10n/app_localizations.dart';
import '../widgets/names.dart';

class GameScreen extends StatefulWidget {
  final MatchSetup setup;

  /// Tests pass scripted dice; the app always uses secure dice.
  final DiceSource? dice;

  const GameScreen({super.key, required this.setup, this.dice});

  @override
  State<GameScreen> createState() => GameScreenState();
}

class GameScreenState extends State<GameScreen> implements GameAnimator {
  late final GameController c;

  @visibleForTesting
  GameController get controller => c;
  late final LudoBoardGame board;
  final _diceKey = GlobalKey<Dice3DState>();
  late final AppLifecycleListener _life;
  int _diceValue = 6;
  bool _started = false;

  @override
  void initState() {
    super.initState();
    c = GameController(widget.setup, dice: widget.dice)..animator = this;
    c.addListener(_changed);
    _life = AppLifecycleListener(onHide: c.pause);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final s = SettingsScope.of(context);
    c.autoMoveSingle = s.autoMoveSingle;
    if (!_started) {
      _started = true;
      board = LudoBoardGame(controller: c, theme: BoardTheme.byId(s.theme), shapes: s.shapes, vibration: s.vibration);
      WidgetsBinding.instance.addPostFrameCallback((_) => c.start());
    } else {
      board
        ..setTheme(BoardTheme.byId(s.theme), shapes: s.shapes)
        ..vibration = s.vibration;
    }
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _life.dispose();
    c.removeListener(_changed);
    c.dispose();
    super.dispose();
  }

  // GameAnimator: the controller waits for these.
  @override
  Future<void> rollDice(LudoColor color, int value) async {
    _diceValue = value;
    if (mounted) setState(() {});
    await (_diceKey.currentState?.roll(value) ?? Future<void>.value());
  }

  @override
  Future<void> moveToken(Move move) => board.moveToken(move);

  @override
  Future<void> sendToBase(LudoColor color, int token, int fromProgress) => board.sendToBase(color, token, fromProgress);

  String _nameOf(LudoColor col) => c.playerOf(col).name;

  Future<void> _menu() async {
    final t = L10n.of(context);
    c.pause();
    final choice = await showDialog<String>(
      context: context,
      builder: (ctx) => SimpleDialog(
        title: Text(t.pause),
        children: [
          SimpleDialogOption(
            onPressed: () => Navigator.pop(ctx, 'resume'),
            child: ListTile(leading: const Icon(Icons.play_arrow), title: Text(t.resume)),
          ),
          SimpleDialogOption(
            onPressed: () => Navigator.pop(ctx, 'restart'),
            child: ListTile(leading: const Icon(Icons.refresh), title: Text(t.restart)),
          ),
          SimpleDialogOption(
            onPressed: () => Navigator.pop(ctx, 'quit'),
            child: ListTile(leading: const Icon(Icons.home), title: Text(t.quit)),
          ),
        ],
      ),
    );
    if (!mounted) return;
    switch (choice) {
      case 'restart':
        _rematch();
      case 'quit':
        Navigator.of(context).pop();
      default:
        c.resume();
    }
  }

  void _rematch() =>
      Navigator.of(context).pushReplacement(MaterialPageRoute<void>(builder: (_) => GameScreen(setup: widget.setup)));

  @override
  Widget build(BuildContext context) {
    final t = L10n.of(context);
    final s = SettingsScope.of(context);
    final theme = BoardTheme.byId(s.theme);
    final g = c.game;
    Widget panel(LudoColor col, {required bool top, required bool left}) {
      if (!g.seats.any((x) => x.color == col)) return const Expanded(child: SizedBox());
      return Expanded(
        child: _PlayerPanel(
          controller: c,
          color: col,
          theme: theme,
          alignRight: !left,
          dice: g.currentColor == col && !g.isOver
              ? Dice3D(
                  key: _diceKey,
                  size: 64,
                  value: _diceValue,
                  accent: theme.of(col),
                  enabled: c.canRoll,
                  onTap: c.tapDice,
                )
              : null,
        ),
      );
    }

    final hint = g.isOver
        ? null
        : c.canRoll
        ? (widget.setup.passAndPlay ? '${t.turnOf(_nameOf(g.currentColor))} · ${t.tapToRoll}' : t.tapToRoll)
        : c.canMove
        ? t.pickToken
        : t.turnOf(_nameOf(g.currentColor));

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) g.isOver ? Navigator.of(context).pop() : _menu();
      },
      child: Scaffold(
        backgroundColor: s.darkMode ? const Color(0xFF14122B) : const Color(0xFFEDE7F6),
        body: SafeArea(
          child: Stack(
            children: [
              Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    child: Row(
                      children: [
                        IconButton(
                          onPressed: g.isOver ? null : _menu,
                          icon: const Icon(Icons.pause_circle_filled),
                          iconSize: 32,
                          tooltip: t.pause,
                        ),
                        const Spacer(),
                        if (c.timeLeftSeconds != null)
                          Chip(
                            avatar: const Icon(Icons.timer, size: 18),
                            label: Text(t.timeLeft(_mmss(c.timeLeftSeconds!))),
                          ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: LayoutBuilder(
                      builder: (context, box) {
                        // Size the board from the space left after the two panel rows, so the
                        // panels sit right above and below it on tall and short phones.
                        const panelHeight = 92.0;
                        final side = math.max(0.0, math.min(box.maxWidth - 16, box.maxHeight - 2 * panelHeight - 16));
                        Widget row(LudoColor a, LudoColor b) => SizedBox(
                          height: panelHeight,
                          child: Row(children: [panel(a, top: true, left: true), panel(b, top: true, left: false)]),
                        );
                        return Center(
                          child: SizedBox(
                            width: math.max(side + 16, math.min(box.maxWidth, 520)),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                row(LudoColor.red, LudoColor.green),
                                Padding(
                                  padding: const EdgeInsets.all(8),
                                  child: SizedBox.square(
                                    dimension: side,
                                    child: DecoratedBox(
                                      decoration: BoxDecoration(
                                        borderRadius: BorderRadius.circular(16),
                                        boxShadow: const [
                                          BoxShadow(color: Color(0x55000000), blurRadius: 18, offset: Offset(0, 6)),
                                        ],
                                      ),
                                      child: GameWidget(game: board),
                                    ),
                                  ),
                                ),
                                row(LudoColor.blue, LudoColor.yellow),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                  SizedBox(
                    height: 40,
                    child: Center(
                      child: Text(hint ?? '', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
                    ),
                  ),
                ],
              ),
              if (c.message != null)
                Positioned.fill(
                  child: IgnorePointer(
                    child: Center(child: _Banner(text: _messageText(t, c.message!))),
                  ),
                ),
              if (g.isOver)
                Positioned.fill(
                  child: _Result(controller: c, theme: theme, onRematch: _rematch),
                ),
            ],
          ),
        ),
      ),
    );
  }

  String _messageText(L10n t, GameMessage m) => switch (m) {
    NoMovesMessage() => t.noMoves,
    ThreeSixesMessage() => t.threeSixesLost,
    CutMessage(:final by, :final victim) => t.cutMessage(_nameOf(by), _nameOf(victim)),
    HomeMessage() => t.homeMessage,
  };
}

String _mmss(int secs) => '${secs ~/ 60}:${(secs % 60).toString().padLeft(2, '0')}';

class _Banner extends StatelessWidget {
  final String text;
  const _Banner({required this.text});

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
    tween: Tween(begin: 0.6, end: 1),
    duration: const Duration(milliseconds: 260),
    curve: Curves.easeOutBack,
    builder: (context, k, child) => Transform.scale(scale: k, child: child),
    child: Container(
      padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
      decoration: BoxDecoration(color: const Color(0xE6222033), borderRadius: BorderRadius.circular(30)),
      child: Text(
        text,
        style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w800),
      ),
    ),
  );
}

class _PlayerPanel extends StatelessWidget {
  final GameController controller;
  final LudoColor color;
  final BoardTheme theme;
  final bool alignRight;
  final Widget? dice;

  const _PlayerPanel({
    required this.controller,
    required this.color,
    required this.theme,
    required this.alignRight,
    this.dice,
  });

  @override
  Widget build(BuildContext context) {
    final t = L10n.of(context);
    final g = controller.game;
    final seat = g.seatOf(color);
    final player = controller.playerOf(color);
    final active = g.currentColor == color && !g.isOver;
    final col = theme.of(color);
    final place = g.finished.indexOf(color);
    final timed = active && controller.humanTurn && g.rules.turnSeconds > 0;

    final avatar = SizedBox.square(
      dimension: 48,
      child: Stack(
        alignment: Alignment.center,
        children: [
          if (timed)
            SizedBox.square(
              dimension: 48,
              child: CircularProgressIndicator(
                value: controller.turnSecondsLeft / g.rules.turnSeconds,
                strokeWidth: 4,
                color: controller.turnSecondsLeft <= 5 ? Colors.redAccent : Colors.white,
              ),
            ),
          CircleAvatar(
            radius: 19,
            backgroundColor: col,
            child: Icon(player.kind == PlayerKind.bot ? Icons.smart_toy : Icons.person, color: Colors.white, size: 22),
          ),
        ],
      ),
    );

    final info = Column(
      crossAxisAlignment: alignRight ? CrossAxisAlignment.end : CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          player.name,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
        Wrap(
          spacing: 4,
          children: [
            if (player.kind == PlayerKind.bot) Text(levelName(t, player.level), style: const TextStyle(fontSize: 12)),
            if (g.rules.timeLimit != null) Text(t.points(g.points[color]!), style: const TextStyle(fontSize: 12)),
            if (place >= 0) Text(t.place(place + 1), style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
            if (seat.status != SeatStatus.active)
              Text(t.auto, style: const TextStyle(fontSize: 12, color: Colors.orange)),
          ],
        ),
        if (seat.status == SeatStatus.auto && player.kind == PlayerKind.human)
          TextButton(onPressed: () => controller.takeBackControl(color), child: Text(t.resume)),
      ],
    );

    final diceBox = SizedBox.square(dimension: 72, child: Center(child: dice));
    final children = [
      avatar,
      const SizedBox(width: 8),
      Expanded(
        // Large system text sizes would overflow the fixed-height panel: shrink to fit instead.
        child: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: alignRight ? Alignment.centerRight : Alignment.centerLeft,
          child: info,
        ),
      ),
      diceBox,
    ];
    return AnimatedContainer(
      duration: const Duration(milliseconds: 250),
      margin: const EdgeInsets.all(6),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: active ? col.withValues(alpha: 0.28) : Theme.of(context).colorScheme.surface.withValues(alpha: 0.5),
        border: Border.all(color: active ? col : Colors.transparent, width: 2),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(children: alignRight ? children.reversed.toList() : children),
    );
  }
}

class _Result extends StatelessWidget {
  final GameController controller;
  final BoardTheme theme;
  final VoidCallback onRematch;

  const _Result({required this.controller, required this.theme, required this.onRematch});

  @override
  Widget build(BuildContext context) {
    final t = L10n.of(context);
    final g = controller.game;
    final ranking = g.ranking ?? const <LudoColor>[];
    final title = g.winningTeam != null
        ? t.teamWins(teamName(t, g.winningTeam!))
        : ranking.isEmpty
        ? t.gameOver
        : t.winner(controller.playerOf(ranking.first).name);
    return ColoredBox(
      color: const Color(0xAA000000),
      child: Center(
        child: Card(
          margin: const EdgeInsets.all(24),
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.emoji_events, size: 56, color: Color(0xFFFFB300)),
                Text(
                  title,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w900),
                ),
                const SizedBox(height: 12),
                for (var i = 0; i < ranking.length; i++)
                  ListTile(
                    dense: true,
                    leading: CircleAvatar(
                      backgroundColor: theme.of(ranking[i]),
                      child: Text('${i + 1}', style: const TextStyle(color: Colors.white)),
                    ),
                    title: Text(controller.playerOf(ranking[i]).name),
                    trailing: g.rules.timeLimit != null ? Text(t.points(g.points[ranking[i]]!)) : null,
                  ),
                const SizedBox(height: 12),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    OutlinedButton.icon(
                      onPressed: () => Navigator.of(context).pop(),
                      icon: const Icon(Icons.home),
                      label: Text(t.menuHome),
                    ),
                    const SizedBox(width: 12),
                    FilledButton.icon(onPressed: onRematch, icon: const Icon(Icons.refresh), label: Text(t.rematch)),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
