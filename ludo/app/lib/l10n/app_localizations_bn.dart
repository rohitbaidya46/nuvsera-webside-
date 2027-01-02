// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Bengali Bangla (`bn`).
class L10nBn extends L10n {
  L10nBn([String locale = 'bn']) : super(locale);

  @override
  String get appTitle => 'লুডো ইয়ার';

  @override
  String get tagline =>
      'বন্ধুদের সাথে লুডো খেলুন। বিনামূল্যে, কোনো আসল টাকা নয়।';

  @override
  String get playOnline => 'অনলাইনে খেলুন';

  @override
  String get playWithFriends => 'বন্ধুদের সাথে খেলুন';

  @override
  String get teamMode => '২ বনাম ২';

  @override
  String get vsComputer => 'কম্পিউটারের সাথে';

  @override
  String get passAndPlay => 'পাস অ্যান্ড প্লে';

  @override
  String get store => 'স্টোর';

  @override
  String get leaderboard => 'লিডারবোর্ড';

  @override
  String get profile => 'প্রোফাইল';

  @override
  String get settings => 'সেটিংস';

  @override
  String get helpRules => 'সাহায্য ও নিয়ম';

  @override
  String get comingSoon => 'শীঘ্রই আসছে';

  @override
  String get startGame => 'খেলা শুরু করুন';

  @override
  String get mode => 'মোড';

  @override
  String get mode1v1 => '১ বনাম ১';

  @override
  String get mode3p => '৩ জন খেলোয়াড়';

  @override
  String get mode4p => '৪ জন খেলোয়াড়';

  @override
  String get mode2v2 => '২ বনাম ২ দল';

  @override
  String get modeQuick => 'কুইক লুডো';

  @override
  String get modeTimer => 'টাইমার (১০ মিনিট)';

  @override
  String get players => 'খেলোয়াড়';

  @override
  String get you => 'আপনি';

  @override
  String get computer => 'কম্পিউটার';

  @override
  String get person => 'ব্যক্তি';

  @override
  String get easy => 'সহজ';

  @override
  String get medium => 'মাঝারি';

  @override
  String get hard => 'কঠিন';

  @override
  String playerN(int n) {
    return 'খেলোয়াড় $n';
  }

  @override
  String get rules => 'নিয়ম';

  @override
  String get openOn16 => '১ বা ৬ পেলে গুটি খুলুন';

  @override
  String get blockades => 'ব্লকেড (২টি গুটি পথ আটকায়)';

  @override
  String get threeSixes => 'পরপর তিনটি ৬ পেলে চাল বাতিল';

  @override
  String get exactHome => 'ঘরে পৌঁছাতে ঠিক সংখ্যা লাগবে';

  @override
  String get rollForTeammate => 'আপনার গুটি ঘরে পৌঁছালে সঙ্গীর হয়ে খেলুন';

  @override
  String get turnTimer => 'চালের টাইমার';

  @override
  String get off => 'বন্ধ';

  @override
  String get on => 'চালু';

  @override
  String seconds(int n) {
    return '$n সে.';
  }

  @override
  String get tapToRoll => 'ছক্কা ছুঁয়ে দিন';

  @override
  String get pickToken => 'চালতে একটি গুটি ছুঁয়ে দিন';

  @override
  String get yourTurn => 'আপনার চাল';

  @override
  String turnOf(String name) {
    return '$name-এর চাল';
  }

  @override
  String get noMoves => 'কোনো চাল নেই';

  @override
  String get threeSixesLost => 'তিনটি ৬! চাল বাতিল';

  @override
  String cutMessage(String name, String victim) {
    return '$name $victim-কে কাটল!';
  }

  @override
  String get homeMessage => 'গুটি ঘরে পৌঁছাল!';

  @override
  String get auto => 'অটো';

  @override
  String get gameOver => 'খেলা শেষ';

  @override
  String winner(String name) {
    return '$name জিতেছে!';
  }

  @override
  String teamWins(String team) {
    return '$team জিতেছে!';
  }

  @override
  String get teamRedYellow => 'লাল ও হলুদ';

  @override
  String get teamGreenBlue => 'সবুজ ও নীল';

  @override
  String get draw => 'ড্র!';

  @override
  String get rematch => 'আবার খেলুন';

  @override
  String get menuHome => 'হোম';

  @override
  String get pause => 'বিরতি';

  @override
  String get resume => 'চালিয়ে যান';

  @override
  String get restart => 'আবার শুরু';

  @override
  String get quit => 'বেরিয়ে যান';

  @override
  String get sound => 'শব্দ';

  @override
  String get vibration => 'কম্পন';

  @override
  String get darkMode => 'ডার্ক মোড';

  @override
  String get colorblindShapes => 'গুটিতে আকার (বর্ণান্ধতা-বান্ধব)';

  @override
  String get autoMoveSingle => 'একটিই চাল থাকলে নিজে থেকে চলুক';

  @override
  String get boardTheme => 'বোর্ড থিম';

  @override
  String get language => 'ভাষা';

  @override
  String get themeClassic => 'ক্লাসিক';

  @override
  String get themeRoyalGold => 'রয়্যাল গোল্ড';

  @override
  String get themeNeonNight => 'নিয়ন নাইট';

  @override
  String get themeWooden => 'কাঠের';

  @override
  String get themeRangoli => 'ভারতীয় রঙ্গোলি';

  @override
  String get red => 'লাল';

  @override
  String get green => 'সবুজ';

  @override
  String get yellow => 'হলুদ';

  @override
  String get blue => 'নীল';

  @override
  String points(int n) {
    return '$n পয়েন্ট';
  }

  @override
  String timeLeft(String time) {
    return 'বাকি সময় $time';
  }

  @override
  String place(int n) {
    return '#$n';
  }

  @override
  String get noRealMoney =>
      'কোনো আসল টাকা, বাজি বা নগদ পুরস্কার নেই। কয়েন শুধু মজার জন্য।';

  @override
  String get help1 =>
      'ঘর থেকে গুটি বের করতে ৬ তুলুন। গুটিগুলো পুরো বোর্ড ঘুরিয়ে নিজের রঙের পথ দিয়ে ঘরে পৌঁছান।';

  @override
  String get help2 =>
      'প্রতিপক্ষের গুটির উপর পড়লে সেটি ঘরে ফিরে যায়। তারা ও শুরুর ঘর নিরাপদ: সেখানে কেউ কাটা পড়ে না।';

  @override
  String get help3 =>
      '৬, কাউকে কাটলে বা গুটি ঘরে পৌঁছালে আরেকটি চাল পাবেন। পরপর তিনটি ৬ পেলে চাল বাতিল।';

  @override
  String get help4 =>
      '২ বনাম ২: লাল ও হলুদ খেলে সবুজ ও নীলের বিরুদ্ধে। সঙ্গীরা একে অপরকে কাটতে পারে না। ৮টি গুটিই ঘরে পৌঁছালে আপনার দল জেতে।';

  @override
  String get help5 =>
      'প্রতিটি ছক্কার দান একটি নিরাপদ র‍্যান্ডম জেনারেটর থেকে আসে। কেউই, এমনকি আমরাও, সংখ্যা বেছে নিতে পারি না।';
}
