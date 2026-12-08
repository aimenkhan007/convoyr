import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../config.dart';
import '../../data/models.dart';
import '../../data/providers.dart';
import '../../services/location_service.dart';
import '../../theme.dart';
import 'hos_rings.dart';

final _time = DateFormat('h:mm a');

class TodayScreen extends ConsumerWidget {
  const TodayScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final row = ref.watch(currentLoadRowProvider);
    final me = ref.watch(meProvider).value;
    final r = row.value;
    final detail = r == null ? null : ref.watch(loadDetailProvider((r['id'] as String, r['status'] as String)));
    final load = detail?.value;

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(currentLoadRowProvider);
        ref.invalidate(meProvider);
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 32),
        children: [
          _Header(me: me, load: load),
          const SizedBox(height: 20),
          if (row.isLoading || (r != null && detail!.isLoading && load == null))
            const Padding(padding: EdgeInsets.all(48), child: Center(child: CircularProgressIndicator()))
          else if (row.hasError)
            _Message('Could not load your day', '${row.error}')
          else if (load == null)
            const _Message('No active load', 'When dispatch assigns you a load it shows up here right away.')
          else ...[
            _CurrentLoad(load: load, me: me),
            const SizedBox(height: 16),
            _NextStop(load: load),
            const SizedBox(height: 16),
            if (me != null) HosRings(driver: me),
            const SizedBox(height: 16),
            _StatusButton(load: load),
            const SizedBox(height: 16),
            _LocationToggle(load: load),
          ],
          if (load == null && me != null) ...[const SizedBox(height: 16), HosRings(driver: me)],
          const SizedBox(height: 24),
          Center(
            child: TextButton(
              onPressed: () => Supabase.instance.client.auth.signOut(),
              child: const Text('Sign out', style: TextStyle(color: AppColors.muted)),
            ),
          ),
        ],
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.me, required this.load});
  final DriverInfo? me;
  final LoadDetail? load;
  @override
  Widget build(BuildContext context) {
    final day = DateFormat('EEEE').format(DateTime.now());
    final driving = load?.status == 'in_transit';
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('$day${me?.unit != null ? ' · ${me!.unit}' : ''}', style: const TextStyle(color: AppColors.muted, fontSize: 16)),
          const SizedBox(height: 2),
          Text('Hi, ${me?.firstName ?? 'driver'}', style: display(32)),
        ]),
      ),
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: load == null ? AppColors.card : (driving ? AppColors.green : AppColors.amber),
          borderRadius: BorderRadius.circular(99),
        ),
        child: Text(load?.statusLabel ?? 'Off duty',
            style: TextStyle(color: load == null ? AppColors.muted : AppColors.navy, fontWeight: FontWeight.w700)),
      ),
    ]);
  }
}

class _CurrentLoad extends StatelessWidget {
  const _CurrentLoad({required this.load, required this.me});
  final LoadDetail load;
  final DriverInfo? me;
  @override
  Widget build(BuildContext context) {
    final d = load.delivery;
    int toGo = load.miles;
    if (load.status == 'in_transit' && me?.lat != null && d?.lat != null) {
      toGo = (milesBetween(me!.lat!, me!.lng!, d!.lat!, d.lng!) * 1.15).round().clamp(0, load.miles);
    } else if (load.status == 'at_delivery') {
      toGo = 0;
    }
    final progress = load.miles == 0 ? 0.0 : 1 - toGo / load.miles;
    return AppCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Eyebrow('Current load · ${load.ref}')),
          Text('${NumberFormat.decimalPattern().format(load.miles)} mi', style: const TextStyle(color: AppColors.muted, fontWeight: FontWeight.w600)),
        ]),
        const SizedBox(height: 10),
        Text(load.lane, style: display(28)),
        const SizedBox(height: 18),
        ClipRRect(
          borderRadius: BorderRadius.circular(99),
          child: LinearProgressIndicator(
            value: progress, minHeight: 9, color: AppColors.amber, backgroundColor: const Color(0xFF243049)),
        ),
        const SizedBox(height: 12),
        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Text(toGo == 0 ? 'Arrived' : '$toGo mi to go', style: const TextStyle(fontSize: 17)),
          if (load.eta != null) Text('ETA ${_time.format(load.eta!)}', style: const TextStyle(fontSize: 17)),
        ]),
      ]),
    );
  }
}

class _NextStop extends StatelessWidget {
  const _NextStop({required this.load});
  final LoadDetail load;
  @override
  Widget build(BuildContext context) {
    final s = load.nextStop;
    if (s == null) return const SizedBox.shrink();
    final window = s.windowStart == null
        ? null
        : 'Appointment ${_time.format(s.windowStart!)}${s.windowEnd != null ? '–${_time.format(s.windowEnd!)}' : ''}';
    return AppCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Eyebrow('Next stop · ${s.kind}'),
        const SizedBox(height: 10),
        Text(s.name, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
        const SizedBox(height: 6),
        Text([s.address ?? s.city ?? '', ?window].join('\n'), style: const TextStyle(fontSize: 16, height: 1.45)),
        const SizedBox(height: 18),
        Row(children: [
          Expanded(
            child: FilledButton(
              onPressed: s.lat == null
                  ? null
                  : () => launchUrl(
                      Uri.parse('https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}'),
                      mode: LaunchMode.externalApplication),
              child: const Text('Navigate'),
            ),
          ),
          const SizedBox(width: 12),
          SizedBox(
            width: 64,
            child: OutlinedButton(
              style: OutlinedButton.styleFrom(padding: EdgeInsets.zero),
              onPressed: () => launchUrl(Uri.parse('tel:${Config.dispatchPhone}')),
              child: const Icon(Icons.phone_outlined),
            ),
          ),
        ]),
      ]),
    );
  }
}

class _StatusButton extends ConsumerStatefulWidget {
  const _StatusButton({required this.load});
  final LoadDetail load;
  @override
  ConsumerState<_StatusButton> createState() => _StatusButtonState();
}

class _StatusButtonState extends ConsumerState<_StatusButton> {
  bool _busy = false;

  Future<void> _go() async {
    final load = widget.load;
    if (load.status == 'at_delivery') {
      context.push('/pod/${load.id}');
      return;
    }
    final next = load.nextStatus;
    if (next == null) return;
    setState(() => _busy = true);
    try {
      await ref.read(repoProvider).setStatus(load.id, next);
      ref.invalidate(currentLoadRowProvider);
    } on PostgrestException catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('No connection. Try again.')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => SizedBox(
        height: 64,
        child: FilledButton(
          style: FilledButton.styleFrom(backgroundColor: const Color(0xFFF1F5F9), foregroundColor: AppColors.navy),
          onPressed: _busy ? null : _go,
          child: _busy
              ? const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2.5))
              : Text(widget.load.actionLabel),
        ),
      );
}

class _LocationToggle extends ConsumerStatefulWidget {
  const _LocationToggle({required this.load});
  final LoadDetail load;
  @override
  ConsumerState<_LocationToggle> createState() => _LocationToggleState();
}

class _LocationToggleState extends ConsumerState<_LocationToggle> {
  late final LocationService _svc = LocationService(ref.read(repoProvider));
  bool _on = false;

  @override
  void dispose() {
    _svc.stop();
    super.dispose();
  }

  Future<void> _toggle(bool v) async {
    if (!v) {
      _svc.stop();
      setState(() => _on = false);
      return;
    }
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Share your location?'),
        content: const Text(
            'Dispatch sees your truck on the live map and customers get an accurate ETA. '
            'Convoyr sends your position once a minute while this switch is on, and never when it is off.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Not now')),
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Share location')),
        ],
      ),
    );
    if (ok != true) return;
    final problem = await _svc.ensurePermission();
    if (problem != null) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(problem)));
      return;
    }
    await _svc.start();
    if (mounted) setState(() => _on = true);
  }

  @override
  Widget build(BuildContext context) => AppCard(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
        child: SwitchListTile(
          contentPadding: EdgeInsets.zero,
          value: _on,
          onChanged: _toggle,
          activeThumbColor: AppColors.amber,
          title: const Text('Share live location', style: TextStyle(fontWeight: FontWeight.w600)),
          subtitle: const Text('Off in the demo: a simulator moves the truck along its route.',
              style: TextStyle(color: AppColors.muted)),
        ),
      );
}

class _Message extends StatelessWidget {
  const _Message(this.title, this.body);
  final String title, body;
  @override
  Widget build(BuildContext context) => AppCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title, style: display(22)),
          const SizedBox(height: 8),
          Text(body, style: const TextStyle(color: AppColors.muted, fontSize: 16)),
        ]),
      );
}
