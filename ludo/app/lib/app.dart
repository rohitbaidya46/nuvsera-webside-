import 'package:material_ui/material_ui.dart';

import 'config.dart';
import 'l10n/app_localizations.dart';
import 'screens/home_screen.dart';
import 'settings.dart';

/// Gives every screen the settings without a state-management package.
class SettingsScope extends InheritedNotifier<Settings> {
  const SettingsScope({super.key, required Settings settings, required super.child}) : super(notifier: settings);

  static Settings of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<SettingsScope>()!.notifier!;
}

class LudoApp extends StatelessWidget {
  final Settings settings;
  const LudoApp({super.key, required this.settings});

  static ThemeData _theme(Brightness b) => ThemeData(
    useMaterial3: true,
    // Our bundled fonts: Latin first, then Hindi and Bengali script.
    fontFamily: 'NotoSans',
    fontFamilyFallback: const ['NotoSansDevanagari', 'NotoSansBengali'],
    colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF6C3CE0), brightness: b),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(64, 56),
        textStyle: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    return SettingsScope(
      settings: settings,
      child: ListenableBuilder(
        listenable: settings,
        builder: (context, _) => MaterialApp(
          title: AppConfig.appName,
          debugShowCheckedModeBanner: false,
          theme: _theme(Brightness.light),
          darkTheme: _theme(Brightness.dark),
          themeMode: settings.darkMode ? ThemeMode.dark : ThemeMode.light,
          locale: settings.language == null ? null : Locale(settings.language!),
          supportedLocales: L10n.supportedLocales,
          // Material, Cupertino and widget texts (e.g. "Back") in every supported language.
          localizationsDelegates: const [L10n.delegate, ...GlobalMaterialLocalizations.delegates],
          home: const HomeScreen(),
        ),
      ),
    );
  }
}
