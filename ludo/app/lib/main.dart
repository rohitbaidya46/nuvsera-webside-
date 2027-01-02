import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import 'app.dart';
import 'settings.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Portrait only: the board is square and the player panels sit above and below it.
  await SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  final settings = Settings();
  await settings.load();
  runApp(LudoApp(settings: settings));
}
