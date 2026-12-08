import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import '../../data/providers.dart';
import '../../theme.dart';

final _money = NumberFormat.simpleCurrency(name: 'USD');

class PayScreen extends ConsumerWidget {
  const PayScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final loads = ref.watch(myLoadsProvider);
    return RefreshIndicator(
      onRefresh: () => ref.refresh(myLoadsProvider.future),
      child: ListView(padding: const EdgeInsets.all(20), children: [
        Text('Pay', style: display(30)),
        const SizedBox(height: 16),
        ...loads.when(
          loading: () => [const Center(child: CircularProgressIndicator())],
          error: (e, _) => [Text('$e')],
          data: (all) {
            final done = all.where((l) => l.status == 'delivered' || l.status == 'invoiced').toList();
            final total = done.fold<int>(0, (s, l) => s + l.driverPayCents);
            return [
              AppCard(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Eyebrow('Settlement · 32% of linehaul and surcharges'),
                  const SizedBox(height: 8),
                  Text(_money.format(total / 100), style: display(36)),
                  Text('${done.length} delivered loads', style: const TextStyle(color: AppColors.muted)),
                ]),
              ),
              const SizedBox(height: 12),
              ...done.map((l) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text('${l.ref} · ${l.lane}', style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text('${l.miles} mi · load total ${_money.format(l.totalCents / 100)}',
                        style: const TextStyle(color: AppColors.muted)),
                    trailing: Text(_money.format(l.driverPayCents / 100),
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                  )),
            ];
          },
        ),
      ]),
    );
  }
}
