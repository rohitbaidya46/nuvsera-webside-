import 'package:material_ui/material_ui.dart';

import '../l10n/app_localizations.dart';

class HelpScreen extends StatelessWidget {
  const HelpScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final t = L10n.of(context);
    final items = [
      (Icons.casino, t.help1),
      (Icons.star, t.help2),
      (Icons.replay, t.help3),
      (Icons.handshake, t.help4),
      (Icons.verified_user, t.help5),
      (Icons.money_off, t.noRealMoney),
    ];
    return Scaffold(
      appBar: AppBar(title: Text(t.helpRules)),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: ListView(
            padding: const EdgeInsets.all(12),
            children: [
              for (final (icon, text) in items)
                Card(
                  child: ListTile(
                    leading: Icon(icon),
                    title: Text(text, style: const TextStyle(height: 1.4)),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
