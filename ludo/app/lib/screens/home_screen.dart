import 'package:material_ui/material_ui.dart';

import '../l10n/app_localizations.dart';
import 'help_screen.dart';
import 'settings_screen.dart';
import 'setup_screen.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final t = L10n.of(context);
    final cs = Theme.of(context).colorScheme;
    void open(Widget w) => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => w));
    void soon() => ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(t.comingSoon)));

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 460),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(24, 32, 24, 24),
              children: [
                const _Logo(),
                const SizedBox(height: 12),
                Text(
                  t.appTitle,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.displaySmall?.copyWith(fontWeight: FontWeight.w900),
                ),
                const SizedBox(height: 6),
                Text(
                  t.tagline,
                  textAlign: TextAlign.center,
                  style: TextStyle(color: cs.onSurfaceVariant),
                ),
                const SizedBox(height: 28),
                // Online play arrives with the Phase 2 server; the buttons are shown so the layout is final.
                _MenuButton(icon: Icons.public, label: t.playOnline, badge: t.comingSoon, onTap: soon),
                _MenuButton(icon: Icons.group_add, label: t.playWithFriends, badge: t.comingSoon, onTap: soon),
                _MenuButton(
                  icon: Icons.handshake,
                  label: t.teamMode,
                  primary: true,
                  onTap: () => open(const SetupScreen(start: SetupStart.teams)),
                ),
                _MenuButton(
                  icon: Icons.smart_toy,
                  label: t.vsComputer,
                  primary: true,
                  onTap: () => open(const SetupScreen(start: SetupStart.computer)),
                ),
                _MenuButton(
                  icon: Icons.phone_android,
                  label: t.passAndPlay,
                  onTap: () => open(const SetupScreen(start: SetupStart.passAndPlay)),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => open(const SettingsScreen()),
                        icon: const Icon(Icons.settings),
                        label: Text(t.settings),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => open(const HelpScreen()),
                        icon: const Icon(Icons.menu_book),
                        label: Text(t.helpRules),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 24),
                Text(
                  t.noRealMoney,
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _MenuButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final String? badge;
  final bool primary;
  final VoidCallback onTap;

  const _MenuButton({required this.icon, required this.label, required this.onTap, this.badge, this.primary = false});

  @override
  Widget build(BuildContext context) {
    final child = Row(
      children: [
        Icon(icon),
        const SizedBox(width: 14),
        Expanded(child: Text(label)),
        if (badge != null)
          // Longer translations shrink instead of being cut off.
          Flexible(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: Chip(
                label: Text(badge!, style: const TextStyle(fontSize: 11)),
                visualDensity: VisualDensity.compact,
              ),
            ),
          ),
      ],
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: primary
          ? FilledButton(onPressed: onTap, child: child)
          : FilledButton.tonal(onPressed: onTap, child: child),
    );
  }
}

/// Four tokens in a square: the app's own mark (no other app's logo or art).
class _Logo extends StatelessWidget {
  const _Logo();

  @override
  Widget build(BuildContext context) {
    const colors = [Color(0xFFE53935), Color(0xFF2E9E48), Color(0xFF1E7BE0), Color(0xFFF9C80E)];
    return Center(
      child: SizedBox.square(
        dimension: 96,
        child: GridView.count(
          crossAxisCount: 2,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 8,
          crossAxisSpacing: 8,
          children: [
            for (final c in colors)
              DecoratedBox(
                decoration: BoxDecoration(
                  color: c,
                  borderRadius: BorderRadius.circular(14),
                  boxShadow: [BoxShadow(color: c.withValues(alpha: 0.4), blurRadius: 8, offset: const Offset(0, 3))],
                ),
                child: const Center(child: CircleAvatar(radius: 11, backgroundColor: Colors.white)),
              ),
          ],
        ),
      ),
    );
  }
}
