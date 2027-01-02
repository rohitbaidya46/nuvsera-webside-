import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'game/board_theme.dart';

/// Player preferences, saved on the device only.
class Settings extends ChangeNotifier {
  static const _prefix = 'settings.';
  SharedPreferences? _prefs;

  bool sound = true;
  bool vibration = true;
  bool darkMode = true;
  bool shapes = true;
  bool autoMoveSingle = true;
  String? language; // null = follow the phone
  BoardThemeId theme = BoardThemeId.classic;

  Future<void> load() async {
    _prefs = await SharedPreferences.getInstance();
    final p = _prefs!;
    sound = p.getBool('${_prefix}sound') ?? sound;
    vibration = p.getBool('${_prefix}vibration') ?? vibration;
    darkMode = p.getBool('${_prefix}darkMode') ?? darkMode;
    shapes = p.getBool('${_prefix}shapes') ?? shapes;
    autoMoveSingle = p.getBool('${_prefix}autoMoveSingle') ?? autoMoveSingle;
    language = p.getString('${_prefix}language');
    final t = p.getString('${_prefix}theme');
    theme = BoardThemeId.values.where((v) => v.name == t).firstOrNull ?? theme;
    notifyListeners();
  }

  void update(void Function(Settings s) change) {
    change(this);
    final p = _prefs;
    if (p != null) {
      p.setBool('${_prefix}sound', sound);
      p.setBool('${_prefix}vibration', vibration);
      p.setBool('${_prefix}darkMode', darkMode);
      p.setBool('${_prefix}shapes', shapes);
      p.setBool('${_prefix}autoMoveSingle', autoMoveSingle);
      if (language == null) {
        p.remove('${_prefix}language');
      } else {
        p.setString('${_prefix}language', language!);
      }
      p.setString('${_prefix}theme', theme.name);
    }
    notifyListeners();
  }
}
