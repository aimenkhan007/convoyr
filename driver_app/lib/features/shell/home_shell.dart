import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../data/providers.dart';
import '../../theme.dart';
import '../lists/docs_screen.dart';
import '../lists/loads_screen.dart';
import '../lists/pay_screen.dart';
import '../today/today_screen.dart';

class HomeShell extends ConsumerStatefulWidget {
  const HomeShell({super.key});
  @override
  ConsumerState<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends ConsumerState<HomeShell> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final me = ref.watch(meProvider);
    // Signed in, but not a driver (for example the dispatcher account)
    if (me.hasValue && me.value == null) {
      return Scaffold(
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Text('This app is for drivers', style: display(22)),
              const SizedBox(height: 8),
              const Text('Dispatchers use the Convoyr web app.', style: TextStyle(color: AppColors.muted)),
              const SizedBox(height: 20),
              OutlinedButton(onPressed: () => Supabase.instance.client.auth.signOut(), child: const Text('Sign out')),
            ]),
          ),
        ),
      );
    }

    const pages = [TodayScreen(), LoadsScreen(), DocsScreen(), PayScreen()];
    return Scaffold(
      body: SafeArea(child: IndexedStack(index: _tab, children: pages)),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        backgroundColor: AppColors.navy,
        indicatorColor: AppColors.amber.withValues(alpha: 0.18),
        onDestinationSelected: (i) {
          setState(() => _tab = i);
          if (i == 1) ref.invalidate(myLoadsProvider);
          if (i == 2) ref.invalidate(myDocsProvider);
          if (i == 3) ref.invalidate(myLoadsProvider);
        },
        destinations: const [
          NavigationDestination(icon: Icon(Icons.local_shipping_outlined), selectedIcon: Icon(Icons.local_shipping, color: AppColors.amber), label: 'Today'),
          NavigationDestination(icon: Icon(Icons.list_alt_outlined), selectedIcon: Icon(Icons.list_alt, color: AppColors.amber), label: 'Loads'),
          NavigationDestination(icon: Icon(Icons.description_outlined), selectedIcon: Icon(Icons.description, color: AppColors.amber), label: 'Docs'),
          NavigationDestination(icon: Icon(Icons.payments_outlined), selectedIcon: Icon(Icons.payments, color: AppColors.amber), label: 'Pay'),
        ],
      ),
    );
  }
}
