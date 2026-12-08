import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import '../../data/providers.dart';
import '../../theme.dart';

class LoadsScreen extends ConsumerWidget {
  const LoadsScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final loads = ref.watch(myLoadsProvider);
    return RefreshIndicator(
      onRefresh: () => ref.refresh(myLoadsProvider.future),
      child: ListView(padding: const EdgeInsets.all(20), children: [
        Text('My loads', style: display(30)),
        const SizedBox(height: 16),
        ...loads.when(
          loading: () => [const Center(child: CircularProgressIndicator())],
          error: (e, _) => [Text('$e')],
          data: (list) => list.isEmpty
              ? [const Text('No loads yet.', style: TextStyle(color: AppColors.muted))]
              : list.map((l) => Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: AppCard(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(children: [
                          Expanded(child: Eyebrow(l.ref)),
                          Text(l.statusLabel.replaceFirst('On duty · ', ''), style: const TextStyle(color: AppColors.amber, fontWeight: FontWeight.w600)),
                        ]),
                        const SizedBox(height: 6),
                        Text(l.lane, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w700)),
                        const SizedBox(height: 4),
                        Text('${l.customer ?? ''} · ${l.miles} mi · ${DateFormat('MMM d').format(l.pickup?.windowStart ?? l.createdAt)}',
                            style: const TextStyle(color: AppColors.muted)),
                      ]),
                    ),
                  )).toList(),
        ),
      ]),
    );
  }
}
