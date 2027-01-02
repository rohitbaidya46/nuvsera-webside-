// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class L10nEn extends L10n {
  L10nEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Ludo Yaar';

  @override
  String get tagline => 'Play Ludo with friends. Free, no real money.';

  @override
  String get playOnline => 'Play Online';

  @override
  String get playWithFriends => 'Play with Friends';

  @override
  String get teamMode => '2 vs 2';

  @override
  String get vsComputer => 'vs Computer';

  @override
  String get passAndPlay => 'Pass & Play';

  @override
  String get store => 'Store';

  @override
  String get leaderboard => 'Leaderboard';

  @override
  String get profile => 'Profile';

  @override
  String get settings => 'Settings';

  @override
  String get helpRules => 'Help & Rules';

  @override
  String get comingSoon => 'Coming soon';

  @override
  String get startGame => 'Start game';

  @override
  String get mode => 'Mode';

  @override
  String get mode1v1 => '1 vs 1';

  @override
  String get mode3p => '3 players';

  @override
  String get mode4p => '4 players';

  @override
  String get mode2v2 => '2 vs 2 teams';

  @override
  String get modeQuick => 'Quick Ludo';

  @override
  String get modeTimer => 'Timer (10 min)';

  @override
  String get players => 'Players';

  @override
  String get you => 'You';

  @override
  String get computer => 'Computer';

  @override
  String get person => 'Person';

  @override
  String get easy => 'Easy';

  @override
  String get medium => 'Medium';

  @override
  String get hard => 'Hard';

  @override
  String playerN(int n) {
    return 'Player $n';
  }

  @override
  String get rules => 'Rules';

  @override
  String get openOn16 => 'Open tokens with 1 or 6';

  @override
  String get blockades => 'Blockades (2 tokens block the way)';

  @override
  String get threeSixes => 'Three 6s in a row lose the turn';

  @override
  String get exactHome => 'Exact roll to reach home';

  @override
  String get rollForTeammate =>
      'When your tokens are home, roll for your teammate';

  @override
  String get turnTimer => 'Turn timer';

  @override
  String get off => 'Off';

  @override
  String get on => 'On';

  @override
  String seconds(int n) {
    return '$n s';
  }

  @override
  String get tapToRoll => 'Tap the dice';

  @override
  String get pickToken => 'Tap a token to move';

  @override
  String get yourTurn => 'Your turn';

  @override
  String turnOf(String name) {
    return '$name\'s turn';
  }

  @override
  String get noMoves => 'No moves';

  @override
  String get threeSixesLost => 'Three 6s! Turn lost';

  @override
  String cutMessage(String name, String victim) {
    return '$name cut $victim!';
  }

  @override
  String get homeMessage => 'Token home!';

  @override
  String get auto => 'Auto';

  @override
  String get gameOver => 'Game over';

  @override
  String winner(String name) {
    return '$name wins!';
  }

  @override
  String teamWins(String team) {
    return '$team win!';
  }

  @override
  String get teamRedYellow => 'Red & Yellow';

  @override
  String get teamGreenBlue => 'Green & Blue';

  @override
  String get draw => 'It\'s a draw!';

  @override
  String get rematch => 'Rematch';

  @override
  String get menuHome => 'Home';

  @override
  String get pause => 'Paused';

  @override
  String get resume => 'Resume';

  @override
  String get restart => 'Restart';

  @override
  String get quit => 'Quit';

  @override
  String get sound => 'Sound';

  @override
  String get vibration => 'Vibration';

  @override
  String get darkMode => 'Dark mode';

  @override
  String get colorblindShapes => 'Shapes on tokens (colourblind friendly)';

  @override
  String get autoMoveSingle =>
      'Move automatically when only one move is possible';

  @override
  String get boardTheme => 'Board theme';

  @override
  String get language => 'Language';

  @override
  String get themeClassic => 'Classic';

  @override
  String get themeRoyalGold => 'Royal Gold';

  @override
  String get themeNeonNight => 'Neon Night';

  @override
  String get themeWooden => 'Wooden';

  @override
  String get themeRangoli => 'Indian Rangoli';

  @override
  String get red => 'Red';

  @override
  String get green => 'Green';

  @override
  String get yellow => 'Yellow';

  @override
  String get blue => 'Blue';

  @override
  String points(int n) {
    return '$n pts';
  }

  @override
  String timeLeft(String time) {
    return 'Time left $time';
  }

  @override
  String place(int n) {
    return '#$n';
  }

  @override
  String get noRealMoney =>
      'No real money, no betting, no cash prizes. Coins are for fun only.';

  @override
  String get help1 =>
      'Roll a 6 to bring a token out of its base. Move your tokens all the way round the board and up your coloured path to home.';

  @override
  String get help2 =>
      'Land on an opponent to send it back to its base. Stars and start squares are safe: nobody can be cut there.';

  @override
  String get help3 =>
      'A 6, a cut or a token reaching home gives you another roll. Three 6s in a row lose the turn.';

  @override
  String get help4 =>
      '2 vs 2: Red and Yellow play against Green and Blue. Teammates cannot cut each other. Your team wins when all 8 tokens are home.';

  @override
  String get help5 =>
      'Every dice roll comes from a secure random generator. Nobody, not even us, can choose the numbers.';
}
