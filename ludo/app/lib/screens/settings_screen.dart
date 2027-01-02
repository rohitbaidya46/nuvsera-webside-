import 'package:material_ui/material_ui.dart';
import 'package:ludo_core/ludo_core.dart';

import '../app.dart';
import '../config.dart';
import '../game/board_theme.dart';
import '../l10n/app_localizations.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final t = L10n.of(context);
    final s = SettingsScope.of(context);
    String themeName(BoardThemeId id) => switch (id) {
      BoardThemeId.classic => t.themeClassic,
      BoardThemeId.royalGold => t.themeRoyalGold,
      BoardThemeId.neonNight => t.themeNeonNight,
      BoardThemeId.wooden => t.themeWooden,
      BoardThemeId.rangoli => t.themeRangoli,
    };
    return Scaffold(
      appBar: AppBar(title: Text(t.settings)),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: ListView(
            children: [
              ListTile(
                leading: const Icon(Icons.translate),
                title: Text(t.language),
                trailing: DropdownButton<String?>(
                  value: s.language,
                  items: [
                    const DropdownMenuItem<String?>(value: null, child: Text('Auto')),
                    for (final e in AppConfig.languages.entries)
                      DropdownMenuItem<String?>(value: e.key, child: Text(e.value)),
                  ],
                  onChanged: (v) => s.update((x) => x.language = v),
                ),
              ),
              SwitchListTile(
                secondary: const Icon(Icons.dark_mode),
                title: Text(t.darkMode),
                value: s.darkMode,
                onChanged: (v) => s.update((x) => x.darkMode = v),
              ),
              SwitchListTile(
                secondary: const Icon(Icons.category),
                title: Text(t.colorblindShapes),
                value: s.shapes,
                onChanged: (v) => s.update((x) => x.shapes = v),
              ),
              SwitchListTile(
                secondary: const Icon(Icons.vibration),
                title: Text(t.vibration),
                value: s.vibration,
                onChanged: (v) => s.update((x) => x.vibration = v),
              ),
              SwitchListTile(
                secondary: const Icon(Icons.touch_app),
                title: Text(t.autoMoveSingle),
                value: s.autoMoveSingle,
                onChanged: (v) => s.update((x) => x.autoMoveSingle = v),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                child: Text(t.boardTheme, style: Theme.of(context).textTheme.titleMedium),
              ),
              SizedBox(
                height: 132,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  children: [
                    for (final th in BoardTheme.all)
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 4),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(12),
                          onTap: () => s.update((x) => x.theme = th.id),
                          child: Column(
                            children: [
                              Container(
                                width: 88,
                                height: 88,
                                decoration: BoxDecoration(
                                  color: th.background,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(
                                    color: s.theme == th.id
                                        ? Theme.of(context).colorScheme.primary
                                        : Colors.transparent,
                                    width: 3,
                                  ),
                                ),
                                padding: const EdgeInsets.all(8),
                                child: GridView.count(
                                  crossAxisCount: 2,
                                  mainAxisSpacing: 4,
                                  crossAxisSpacing: 4,
                                  physics: const NeverScrollableScrollPhysics(),
                                  children: [
                                    for (final c in [LudoColor.red, LudoColor.green, LudoColor.blue, LudoColor.yellow])
                                      DecoratedBox(
                                        decoration: BoxDecoration(
                                          color: th.of(c),
                                          borderRadius: BorderRadius.circular(6),
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(themeName(th.id), style: const TextStyle(fontSize: 12)),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              const Divider(),
              ListTile(
                title: Text(AppConfig.appName),
                subtitle: Text('${AppConfig.publisher}\n${t.noRealMoney}'),
                isThreeLine: true,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
