import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'app_localizations_bn.dart';
import 'app_localizations_en.dart';
import 'app_localizations_hi.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of L10n
/// returned by `L10n.of(context)`.
///
/// Applications need to include `L10n.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: L10n.localizationsDelegates,
///   supportedLocales: L10n.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the L10n.supportedLocales
/// property.
abstract class L10n {
  L10n(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static L10n of(BuildContext context) {
    return Localizations.of<L10n>(context, L10n)!;
  }

  static const LocalizationsDelegate<L10n> delegate = _L10nDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegates.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        ...GlobalMaterialLocalizations.delegates,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('bn'),
    Locale('en'),
    Locale('hi'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'Ludo Yaar'**
  String get appTitle;

  /// No description provided for @tagline.
  ///
  /// In en, this message translates to:
  /// **'Play Ludo with friends. Free, no real money.'**
  String get tagline;

  /// No description provided for @playOnline.
  ///
  /// In en, this message translates to:
  /// **'Play Online'**
  String get playOnline;

  /// No description provided for @playWithFriends.
  ///
  /// In en, this message translates to:
  /// **'Play with Friends'**
  String get playWithFriends;

  /// No description provided for @teamMode.
  ///
  /// In en, this message translates to:
  /// **'2 vs 2'**
  String get teamMode;

  /// No description provided for @vsComputer.
  ///
  /// In en, this message translates to:
  /// **'vs Computer'**
  String get vsComputer;

  /// No description provided for @passAndPlay.
  ///
  /// In en, this message translates to:
  /// **'Pass & Play'**
  String get passAndPlay;

  /// No description provided for @store.
  ///
  /// In en, this message translates to:
  /// **'Store'**
  String get store;

  /// No description provided for @leaderboard.
  ///
  /// In en, this message translates to:
  /// **'Leaderboard'**
  String get leaderboard;

  /// No description provided for @profile.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get profile;

  /// No description provided for @settings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get settings;

  /// No description provided for @helpRules.
  ///
  /// In en, this message translates to:
  /// **'Help & Rules'**
  String get helpRules;

  /// No description provided for @comingSoon.
  ///
  /// In en, this message translates to:
  /// **'Coming soon'**
  String get comingSoon;

  /// No description provided for @startGame.
  ///
  /// In en, this message translates to:
  /// **'Start game'**
  String get startGame;

  /// No description provided for @mode.
  ///
  /// In en, this message translates to:
  /// **'Mode'**
  String get mode;

  /// No description provided for @mode1v1.
  ///
  /// In en, this message translates to:
  /// **'1 vs 1'**
  String get mode1v1;

  /// No description provided for @mode3p.
  ///
  /// In en, this message translates to:
  /// **'3 players'**
  String get mode3p;

  /// No description provided for @mode4p.
  ///
  /// In en, this message translates to:
  /// **'4 players'**
  String get mode4p;

  /// No description provided for @mode2v2.
  ///
  /// In en, this message translates to:
  /// **'2 vs 2 teams'**
  String get mode2v2;

  /// No description provided for @modeQuick.
  ///
  /// In en, this message translates to:
  /// **'Quick Ludo'**
  String get modeQuick;

  /// No description provided for @modeTimer.
  ///
  /// In en, this message translates to:
  /// **'Timer (10 min)'**
  String get modeTimer;

  /// No description provided for @players.
  ///
  /// In en, this message translates to:
  /// **'Players'**
  String get players;

  /// No description provided for @you.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get you;

  /// No description provided for @computer.
  ///
  /// In en, this message translates to:
  /// **'Computer'**
  String get computer;

  /// No description provided for @person.
  ///
  /// In en, this message translates to:
  /// **'Person'**
  String get person;

  /// No description provided for @easy.
  ///
  /// In en, this message translates to:
  /// **'Easy'**
  String get easy;

  /// No description provided for @medium.
  ///
  /// In en, this message translates to:
  /// **'Medium'**
  String get medium;

  /// No description provided for @hard.
  ///
  /// In en, this message translates to:
  /// **'Hard'**
  String get hard;

  /// No description provided for @playerN.
  ///
  /// In en, this message translates to:
  /// **'Player {n}'**
  String playerN(int n);

  /// No description provided for @rules.
  ///
  /// In en, this message translates to:
  /// **'Rules'**
  String get rules;

  /// No description provided for @openOn16.
  ///
  /// In en, this message translates to:
  /// **'Open tokens with 1 or 6'**
  String get openOn16;

  /// No description provided for @blockades.
  ///
  /// In en, this message translates to:
  /// **'Blockades (2 tokens block the way)'**
  String get blockades;

  /// No description provided for @threeSixes.
  ///
  /// In en, this message translates to:
  /// **'Three 6s in a row lose the turn'**
  String get threeSixes;

  /// No description provided for @exactHome.
  ///
  /// In en, this message translates to:
  /// **'Exact roll to reach home'**
  String get exactHome;

  /// No description provided for @rollForTeammate.
  ///
  /// In en, this message translates to:
  /// **'When your tokens are home, roll for your teammate'**
  String get rollForTeammate;

  /// No description provided for @turnTimer.
  ///
  /// In en, this message translates to:
  /// **'Turn timer'**
  String get turnTimer;

  /// No description provided for @off.
  ///
  /// In en, this message translates to:
  /// **'Off'**
  String get off;

  /// No description provided for @on.
  ///
  /// In en, this message translates to:
  /// **'On'**
  String get on;

  /// No description provided for @seconds.
  ///
  /// In en, this message translates to:
  /// **'{n} s'**
  String seconds(int n);

  /// No description provided for @tapToRoll.
  ///
  /// In en, this message translates to:
  /// **'Tap the dice'**
  String get tapToRoll;

  /// No description provided for @pickToken.
  ///
  /// In en, this message translates to:
  /// **'Tap a token to move'**
  String get pickToken;

  /// No description provided for @yourTurn.
  ///
  /// In en, this message translates to:
  /// **'Your turn'**
  String get yourTurn;

  /// No description provided for @turnOf.
  ///
  /// In en, this message translates to:
  /// **'{name}\'s turn'**
  String turnOf(String name);

  /// No description provided for @noMoves.
  ///
  /// In en, this message translates to:
  /// **'No moves'**
  String get noMoves;

  /// No description provided for @threeSixesLost.
  ///
  /// In en, this message translates to:
  /// **'Three 6s! Turn lost'**
  String get threeSixesLost;

  /// No description provided for @cutMessage.
  ///
  /// In en, this message translates to:
  /// **'{name} cut {victim}!'**
  String cutMessage(String name, String victim);

  /// No description provided for @homeMessage.
  ///
  /// In en, this message translates to:
  /// **'Token home!'**
  String get homeMessage;

  /// No description provided for @auto.
  ///
  /// In en, this message translates to:
  /// **'Auto'**
  String get auto;

  /// No description provided for @gameOver.
  ///
  /// In en, this message translates to:
  /// **'Game over'**
  String get gameOver;

  /// No description provided for @winner.
  ///
  /// In en, this message translates to:
  /// **'{name} wins!'**
  String winner(String name);

  /// No description provided for @teamWins.
  ///
  /// In en, this message translates to:
  /// **'{team} win!'**
  String teamWins(String team);

  /// No description provided for @teamRedYellow.
  ///
  /// In en, this message translates to:
  /// **'Red & Yellow'**
  String get teamRedYellow;

  /// No description provided for @teamGreenBlue.
  ///
  /// In en, this message translates to:
  /// **'Green & Blue'**
  String get teamGreenBlue;

  /// No description provided for @draw.
  ///
  /// In en, this message translates to:
  /// **'It\'s a draw!'**
  String get draw;

  /// No description provided for @rematch.
  ///
  /// In en, this message translates to:
  /// **'Rematch'**
  String get rematch;

  /// No description provided for @menuHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get menuHome;

  /// No description provided for @pause.
  ///
  /// In en, this message translates to:
  /// **'Paused'**
  String get pause;

  /// No description provided for @resume.
  ///
  /// In en, this message translates to:
  /// **'Resume'**
  String get resume;

  /// No description provided for @restart.
  ///
  /// In en, this message translates to:
  /// **'Restart'**
  String get restart;

  /// No description provided for @quit.
  ///
  /// In en, this message translates to:
  /// **'Quit'**
  String get quit;

  /// No description provided for @sound.
  ///
  /// In en, this message translates to:
  /// **'Sound'**
  String get sound;

  /// No description provided for @vibration.
  ///
  /// In en, this message translates to:
  /// **'Vibration'**
  String get vibration;

  /// No description provided for @darkMode.
  ///
  /// In en, this message translates to:
  /// **'Dark mode'**
  String get darkMode;

  /// No description provided for @colorblindShapes.
  ///
  /// In en, this message translates to:
  /// **'Shapes on tokens (colourblind friendly)'**
  String get colorblindShapes;

  /// No description provided for @autoMoveSingle.
  ///
  /// In en, this message translates to:
  /// **'Move automatically when only one move is possible'**
  String get autoMoveSingle;

  /// No description provided for @boardTheme.
  ///
  /// In en, this message translates to:
  /// **'Board theme'**
  String get boardTheme;

  /// No description provided for @language.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get language;

  /// No description provided for @themeClassic.
  ///
  /// In en, this message translates to:
  /// **'Classic'**
  String get themeClassic;

  /// No description provided for @themeRoyalGold.
  ///
  /// In en, this message translates to:
  /// **'Royal Gold'**
  String get themeRoyalGold;

  /// No description provided for @themeNeonNight.
  ///
  /// In en, this message translates to:
  /// **'Neon Night'**
  String get themeNeonNight;

  /// No description provided for @themeWooden.
  ///
  /// In en, this message translates to:
  /// **'Wooden'**
  String get themeWooden;

  /// No description provided for @themeRangoli.
  ///
  /// In en, this message translates to:
  /// **'Indian Rangoli'**
  String get themeRangoli;

  /// No description provided for @red.
  ///
  /// In en, this message translates to:
  /// **'Red'**
  String get red;

  /// No description provided for @green.
  ///
  /// In en, this message translates to:
  /// **'Green'**
  String get green;

  /// No description provided for @yellow.
  ///
  /// In en, this message translates to:
  /// **'Yellow'**
  String get yellow;

  /// No description provided for @blue.
  ///
  /// In en, this message translates to:
  /// **'Blue'**
  String get blue;

  /// No description provided for @points.
  ///
  /// In en, this message translates to:
  /// **'{n} pts'**
  String points(int n);

  /// No description provided for @timeLeft.
  ///
  /// In en, this message translates to:
  /// **'Time left {time}'**
  String timeLeft(String time);

  /// No description provided for @place.
  ///
  /// In en, this message translates to:
  /// **'#{n}'**
  String place(int n);

  /// No description provided for @noRealMoney.
  ///
  /// In en, this message translates to:
  /// **'No real money, no betting, no cash prizes. Coins are for fun only.'**
  String get noRealMoney;

  /// No description provided for @help1.
  ///
  /// In en, this message translates to:
  /// **'Roll a 6 to bring a token out of its base. Move your tokens all the way round the board and up your coloured path to home.'**
  String get help1;

  /// No description provided for @help2.
  ///
  /// In en, this message translates to:
  /// **'Land on an opponent to send it back to its base. Stars and start squares are safe: nobody can be cut there.'**
  String get help2;

  /// No description provided for @help3.
  ///
  /// In en, this message translates to:
  /// **'A 6, a cut or a token reaching home gives you another roll. Three 6s in a row lose the turn.'**
  String get help3;

  /// No description provided for @help4.
  ///
  /// In en, this message translates to:
  /// **'2 vs 2: Red and Yellow play against Green and Blue. Teammates cannot cut each other. Your team wins when all 8 tokens are home.'**
  String get help4;

  /// No description provided for @help5.
  ///
  /// In en, this message translates to:
  /// **'Every dice roll comes from a secure random generator. Nobody, not even us, can choose the numbers.'**
  String get help5;
}

class _L10nDelegate extends LocalizationsDelegate<L10n> {
  const _L10nDelegate();

  @override
  Future<L10n> load(Locale locale) {
    return SynchronousFuture<L10n>(lookupL10n(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['bn', 'en', 'hi'].contains(locale.languageCode);

  @override
  bool shouldReload(_L10nDelegate old) => false;
}

L10n lookupL10n(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'bn':
      return L10nBn();
    case 'en':
      return L10nEn();
    case 'hi':
      return L10nHi();
  }

  throw FlutterError(
    'L10n.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
