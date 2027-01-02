import 'package:ludo_core/ludo_core.dart';

import '../l10n/app_localizations.dart';

String colorName(L10n t, LudoColor c) => switch (c) {
  LudoColor.red => t.red,
  LudoColor.green => t.green,
  LudoColor.yellow => t.yellow,
  LudoColor.blue => t.blue,
};

String levelName(L10n t, BotLevel l) => switch (l) {
  BotLevel.easy => t.easy,
  BotLevel.medium => t.medium,
  BotLevel.hard => t.hard,
};

String teamName(L10n t, int team) => team == 0 ? t.teamRedYellow : t.teamGreenBlue;
