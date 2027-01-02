// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Hindi (`hi`).
class L10nHi extends L10n {
  L10nHi([String locale = 'hi']) : super(locale);

  @override
  String get appTitle => 'लूडो यार';

  @override
  String get tagline =>
      'दोस्तों के साथ लूडो खेलें। मुफ़्त, कोई असली पैसा नहीं।';

  @override
  String get playOnline => 'ऑनलाइन खेलें';

  @override
  String get playWithFriends => 'दोस्तों के साथ खेलें';

  @override
  String get teamMode => '2 बनाम 2';

  @override
  String get vsComputer => 'कंप्यूटर के साथ';

  @override
  String get passAndPlay => 'पास और खेलें';

  @override
  String get store => 'स्टोर';

  @override
  String get leaderboard => 'लीडरबोर्ड';

  @override
  String get profile => 'प्रोफ़ाइल';

  @override
  String get settings => 'सेटिंग्स';

  @override
  String get helpRules => 'सहायता और नियम';

  @override
  String get comingSoon => 'जल्द आ रहा है';

  @override
  String get startGame => 'खेल शुरू करें';

  @override
  String get mode => 'मोड';

  @override
  String get mode1v1 => '1 बनाम 1';

  @override
  String get mode3p => '3 खिलाड़ी';

  @override
  String get mode4p => '4 खिलाड़ी';

  @override
  String get mode2v2 => '2 बनाम 2 टीम';

  @override
  String get modeQuick => 'क्विक लूडो';

  @override
  String get modeTimer => 'टाइमर (10 मिनट)';

  @override
  String get players => 'खिलाड़ी';

  @override
  String get you => 'आप';

  @override
  String get computer => 'कंप्यूटर';

  @override
  String get person => 'व्यक्ति';

  @override
  String get easy => 'आसान';

  @override
  String get medium => 'मध्यम';

  @override
  String get hard => 'कठिन';

  @override
  String playerN(int n) {
    return 'खिलाड़ी $n';
  }

  @override
  String get rules => 'नियम';

  @override
  String get openOn16 => '1 या 6 पर गोटी खोलें';

  @override
  String get blockades => 'ब्लॉकेड (2 गोटियाँ रास्ता रोकती हैं)';

  @override
  String get threeSixes => 'लगातार तीन 6 पर बारी जाती है';

  @override
  String get exactHome => 'घर पहुँचने के लिए सही अंक चाहिए';

  @override
  String get rollForTeammate => 'आपकी गोटियाँ घर पहुँचने पर साथी के लिए खेलें';

  @override
  String get turnTimer => 'बारी का टाइमर';

  @override
  String get off => 'बंद';

  @override
  String get on => 'चालू';

  @override
  String seconds(int n) {
    return '$n से.';
  }

  @override
  String get tapToRoll => 'पासा छुएँ';

  @override
  String get pickToken => 'चलने के लिए गोटी छुएँ';

  @override
  String get yourTurn => 'आपकी बारी';

  @override
  String turnOf(String name) {
    return '$name की बारी';
  }

  @override
  String get noMoves => 'कोई चाल नहीं';

  @override
  String get threeSixesLost => 'तीन 6! बारी गई';

  @override
  String cutMessage(String name, String victim) {
    return '$name ने $victim को काटा!';
  }

  @override
  String get homeMessage => 'गोटी घर पहुँची!';

  @override
  String get auto => 'ऑटो';

  @override
  String get gameOver => 'खेल समाप्त';

  @override
  String winner(String name) {
    return '$name जीता!';
  }

  @override
  String teamWins(String team) {
    return '$team जीते!';
  }

  @override
  String get teamRedYellow => 'लाल और पीला';

  @override
  String get teamGreenBlue => 'हरा और नीला';

  @override
  String get draw => 'बराबरी!';

  @override
  String get rematch => 'फिर से खेलें';

  @override
  String get menuHome => 'होम';

  @override
  String get pause => 'रुका हुआ';

  @override
  String get resume => 'जारी रखें';

  @override
  String get restart => 'फिर से शुरू';

  @override
  String get quit => 'छोड़ें';

  @override
  String get sound => 'ध्वनि';

  @override
  String get vibration => 'कंपन';

  @override
  String get darkMode => 'डार्क मोड';

  @override
  String get colorblindShapes => 'गोटियों पर आकार (रंग-अंधता अनुकूल)';

  @override
  String get autoMoveSingle => 'एक ही चाल हो तो अपने आप चलें';

  @override
  String get boardTheme => 'बोर्ड थीम';

  @override
  String get language => 'भाषा';

  @override
  String get themeClassic => 'क्लासिक';

  @override
  String get themeRoyalGold => 'रॉयल गोल्ड';

  @override
  String get themeNeonNight => 'नियॉन नाइट';

  @override
  String get themeWooden => 'लकड़ी';

  @override
  String get themeRangoli => 'भारतीय रंगोली';

  @override
  String get red => 'लाल';

  @override
  String get green => 'हरा';

  @override
  String get yellow => 'पीला';

  @override
  String get blue => 'नीला';

  @override
  String points(int n) {
    return '$n अंक';
  }

  @override
  String timeLeft(String time) {
    return 'बचा समय $time';
  }

  @override
  String place(int n) {
    return '#$n';
  }

  @override
  String get noRealMoney =>
      'कोई असली पैसा, सट्टा या नकद इनाम नहीं। सिक्के सिर्फ़ मज़े के लिए हैं।';

  @override
  String get help1 =>
      'बेस से गोटी निकालने के लिए 6 लाएँ। अपनी गोटियों को बोर्ड के चारों ओर घुमाकर अपने रंग के रास्ते से घर पहुँचाएँ।';

  @override
  String get help2 =>
      'विरोधी की गोटी पर पहुँचकर उसे वापस बेस भेजें। तारे और शुरुआती खाने सुरक्षित हैं: वहाँ कोई नहीं कटता।';

  @override
  String get help3 =>
      '6, किसी को काटने या गोटी के घर पहुँचने पर एक और बारी मिलती है। लगातार तीन 6 पर बारी चली जाती है।';

  @override
  String get help4 =>
      '2 बनाम 2: लाल और पीला, हरे और नीले के विरुद्ध खेलते हैं। साथी एक-दूसरे को नहीं काट सकते। सभी 8 गोटियाँ घर पहुँचने पर आपकी टीम जीतती है।';

  @override
  String get help5 =>
      'हर पासा एक सुरक्षित रैंडम जनरेटर से आता है। कोई भी, हम भी नहीं, अंक नहीं चुन सकता।';
}
