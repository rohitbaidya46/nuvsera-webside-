/// App-wide constants. The name is a working title: it must pass a trademark search
/// (India: IP India public search, classes 9 and 41; plus Play Store and App Store searches)
/// before release. Change it here and in android/app/src/main/AndroidManifest.xml,
/// ios/Runner/Info.plist and web/manifest.json.
class AppConfig {
  static const appName = 'Ludo Yaar';
  static const publisher = 'Nuvsera Technology Pvt Ltd';
  static const bundleId = 'com.nuvsera.ludo';

  /// Languages with finished translations. The other six launch languages (Tamil, Telugu,
  /// Marathi, Gujarati, Kannada, Malayalam, Punjabi) fall back to English until professional
  /// translations are added as lib/l10n/app_<code>.arb.
  static const languages = {'en': 'English', 'hi': 'हिन्दी', 'bn': 'বাংলা'};
}
