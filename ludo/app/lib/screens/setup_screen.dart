import 'package:material_ui/material_ui.dart';
import 'package:ludo_core/ludo_core.dart';

import '../game/controller.dart';
import '../l10n/app_localizations.dart';
import '../widgets/names.dart';
import 'game_screen.dart';

enum SetupStart { computer, passAndPlay, teams }

enum GameMode { classic, quick, timer, teams }

/// Choose the mode, who plays each colour, and the house rules.
class SetupScreen extends StatefulWidget {
  final SetupStart start;
  const SetupScreen({super.key, required this.start});

  @override
  State<SetupScreen> createState() => _SetupScreenState();
}

class _Choice {
  PlayerKind kind;
  BotLevel level;
  _Choice(this.kind) : level = BotLevel.medium;
}

class _SetupScreenState extends State<SetupScreen> {
  late GameMode mode = widget.start == SetupStart.teams ? GameMode.teams : GameMode.classic;
  late int count = widget.start == SetupStart.computer ? 2 : 4;
  late final List<_Choice> choices = [
    for (var i = 0; i < 4; i++)
      _Choice(widget.start == SetupStart.passAndPlay || i == 0 ? PlayerKind.human : PlayerKind.bot),
  ];

  bool open16 = false;
  bool blockades = false;
  bool threeSixes = true;
  bool exactHome = true;
  bool rollForMate = true;
  int turnSeconds = 0; // offline default: no turn timer

  int get seats => mode == GameMode.teams ? 4 : count;

  List<LudoColor> get colors => switch (seats) {
    2 => [LudoColor.red, LudoColor.yellow], // opposite corners, like a real table
    3 => [LudoColor.red, LudoColor.green, LudoColor.yellow],
    _ => LudoColor.values,
  };

  LudoRules _rules() {
    final base = switch (mode) {
      GameMode.classic => seats == 2 ? LudoRules.oneVsOne : LudoRules.classic,
      GameMode.quick => LudoRules.quick,
      GameMode.timer => LudoRules.timer,
      GameMode.teams => LudoRules.teams,
    };
    return base.copyWith(
      openOn: open16 ? {1, 6} : {6},
      blockades: blockades,
      threeSixesLoseTurn: threeSixes,
      exactRollHome: exactHome,
      rollForTeammate: mode == GameMode.teams && rollForMate,
      turnSeconds: turnSeconds,
    );
  }

  MatchSetup _setup(L10n t) {
    final humans = [
      for (var i = 0; i < seats; i++)
        if (choices[i].kind == PlayerKind.human) i,
    ];
    return MatchSetup(
      rules: _rules(),
      players: [
        for (var i = 0; i < seats; i++)
          PlayerSetup(
            color: colors[i],
            kind: choices[i].kind,
            level: choices[i].level,
            team: mode == GameMode.teams ? colors[i].index % 2 : null,
            name: choices[i].kind == PlayerKind.bot
                ? colorName(t, colors[i])
                : humans.length == 1
                ? t.you
                : t.playerN(humans.indexOf(i) + 1),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = L10n.of(context);
    final th = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(t.startGame)),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Text(t.mode, style: th.textTheme.titleMedium),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final (m, label) in [
                    (GameMode.classic, t.themeClassic),
                    (GameMode.teams, t.mode2v2),
                    (GameMode.quick, t.modeQuick),
                    (GameMode.timer, t.modeTimer),
                  ])
                    ChoiceChip(
                      label: Text(label),
                      selected: mode == m,
                      onSelected: (_) => setState(() {
                        mode = m;
                        if (m == GameMode.timer) open16 = true;
                      }),
                    ),
                ],
              ),
              if (mode != GameMode.teams) ...[
                const SizedBox(height: 16),
                Text(t.players, style: th.textTheme.titleMedium),
                const SizedBox(height: 8),
                SegmentedButton<int>(
                  segments: [
                    ButtonSegment(value: 2, label: Text(t.mode1v1)),
                    ButtonSegment(value: 3, label: Text(t.mode3p)),
                    ButtonSegment(value: 4, label: Text(t.mode4p)),
                  ],
                  selected: {count},
                  onSelectionChanged: (s) => setState(() => count = s.first),
                ),
              ],
              const SizedBox(height: 16),
              for (var i = 0; i < seats; i++) _seatRow(t, i),
              const SizedBox(height: 8),
              ExpansionTile(
                title: Text(t.rules, style: th.textTheme.titleMedium),
                tilePadding: EdgeInsets.zero,
                children: [
                  if (mode != GameMode.quick)
                    SwitchListTile(
                      title: Text(t.openOn16),
                      value: open16,
                      onChanged: (v) => setState(() => open16 = v),
                    ),
                  SwitchListTile(
                    title: Text(t.blockades),
                    value: blockades,
                    onChanged: (v) => setState(() => blockades = v),
                  ),
                  SwitchListTile(
                    title: Text(t.threeSixes),
                    value: threeSixes,
                    onChanged: (v) => setState(() => threeSixes = v),
                  ),
                  SwitchListTile(
                    title: Text(t.exactHome),
                    value: exactHome,
                    onChanged: (v) => setState(() => exactHome = v),
                  ),
                  if (mode == GameMode.teams)
                    SwitchListTile(
                      title: Text(t.rollForTeammate),
                      value: rollForMate,
                      onChanged: (v) => setState(() => rollForMate = v),
                    ),
                  ListTile(
                    title: Text(t.turnTimer),
                    trailing: DropdownButton<int>(
                      value: turnSeconds,
                      items: [
                        DropdownMenuItem(value: 0, child: Text(t.off)),
                        for (final s in const [10, 15, 30]) DropdownMenuItem(value: s, child: Text(t.seconds(s))),
                      ],
                      onChanged: (v) => setState(() => turnSeconds = v ?? 0),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              FilledButton.icon(
                icon: const Icon(Icons.play_arrow),
                label: Text(t.startGame),
                onPressed: () =>
                    Navigator.of(context)
                        .pushReplacement(MaterialPageRoute<void>(builder: (_) => GameScreen(setup: _setup(t)))),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _seatRow(L10n t, int i) {
    final c = colors[i];
    final ch = choices[i];
    const swatch = {
      LudoColor.red: Color(0xFFE53935),
      LudoColor.green: Color(0xFF2E9E48),
      LudoColor.yellow: Color(0xFFF9C80E),
      LudoColor.blue: Color(0xFF1E7BE0),
    };
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        child: Row(
          children: [
            CircleAvatar(backgroundColor: swatch[c], radius: 14),
            const SizedBox(width: 10),
            SizedBox(
              width: 72,
              child: Text(
                mode == GameMode.teams ? '${colorName(t, c)} · ${c.index % 2 + 1}' : colorName(t, c),
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
            Expanded(
              child: Wrap(
                spacing: 6,
                runSpacing: 6,
                alignment: WrapAlignment.end,
                children: [
                  SegmentedButton<PlayerKind>(
                    showSelectedIcon: false,
                    segments: [
                      ButtonSegment(value: PlayerKind.human, icon: const Icon(Icons.person), label: Text(t.person)),
                      ButtonSegment(value: PlayerKind.bot, icon: const Icon(Icons.smart_toy), label: Text(t.computer)),
                    ],
                    selected: {ch.kind},
                    onSelectionChanged: (s) => setState(() => ch.kind = s.first),
                  ),
                  if (ch.kind == PlayerKind.bot)
                    DropdownButton<BotLevel>(
                      value: ch.level,
                      items: [
                        for (final l in BotLevel.values) DropdownMenuItem(value: l, child: Text(levelName(t, l))),
                      ],
                      onChanged: (v) => setState(() => ch.level = v ?? ch.level),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
