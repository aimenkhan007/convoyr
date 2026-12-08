import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import '../../data/providers.dart';
import '../../theme.dart';

const _labels = {
  'rate_con': 'Rate confirmation', 'bol': 'Bill of lading', 'pod': 'Proof of delivery', 'lumper': 'Lumper receipt', 'photo': 'Photo',
};

class DocsScreen extends ConsumerWidget {
  const DocsScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final docs = ref.watch(myDocsProvider);
    return RefreshIndicator(
      onRefresh: () => ref.refresh(myDocsProvider.future),
      child: ListView(padding: const EdgeInsets.all(20), children: [
        Text('Documents', style: display(30)),
        const SizedBox(height: 16),
        ...docs.when(
          loading: () => [const Center(child: CircularProgressIndicator())],
          error: (e, _) => [Text('$e')],
          data: (list) => list.map((d) => Card(
                color: AppColors.card,
                margin: const EdgeInsets.only(bottom: 10),
                child: ListTile(
                  leading: const Icon(Icons.description_outlined, color: AppColors.amber),
                  title: Text(_labels[d['kind']] ?? '${d['kind']}', style: const TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text([
                    (d['load'] as Map?)?['ref'] ?? '',
                    DateFormat('MMM d, h:mm a').format(DateTime.parse(d['created_at'] as String).toLocal()),
                    if (d['signed_by'] != null) 'signed by ${d['signed_by']}',
                  ].join(' · '), style: const TextStyle(color: AppColors.muted)),
                ),
              )).toList(),
        ),
      ]),
    );
  }
}
