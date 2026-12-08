import 'dart:typed_data';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:signature/signature.dart';
import '../../data/models.dart';
import '../../data/providers.dart';
import '../../theme.dart';

const _slots = ['Trailer seal', 'Signed BOL', 'Empty trailer'];

class PodScreen extends ConsumerStatefulWidget {
  const PodScreen({super.key, required this.loadId});
  final String loadId;
  @override
  ConsumerState<PodScreen> createState() => _PodScreenState();
}

class _PodScreenState extends ConsumerState<PodScreen> {
  final _photos = <int, Uint8List>{};
  final _receiver = TextEditingController();
  final _damage = TextEditingController();
  final _sig = SignatureController(penStrokeWidth: 3, penColor: AppColors.navy, exportBackgroundColor: Colors.white);
  bool _noIssues = true;
  bool _busy = false;
  String? _step;

  @override
  void initState() {
    super.initState();
    _sig.addListener(() => setState(() {}));
    _receiver.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _sig.dispose();
    _receiver.dispose();
    _damage.dispose();
    super.dispose();
  }

  Future<void> _pick(int i) async {
    final file = await ImagePicker().pickImage(
      source: kIsWeb ? ImageSource.gallery : ImageSource.camera,
      maxWidth: 1600,
      imageQuality: 70,
    );
    if (file == null) return;
    final bytes = await file.readAsBytes();
    setState(() => _photos[i] = bytes);
  }

  bool get _ready => _photos.isNotEmpty && _receiver.text.trim().isNotEmpty && _sig.isNotEmpty && !_busy;

  Future<void> _submit(LoadDetail load) async {
    final repo = ref.read(repoProvider);
    setState(() => _busy = true);
    try {
      var n = 0;
      for (final bytes in _photos.values) {
        setState(() => _step = 'Uploading photo ${++n} of ${_photos.length}…');
        await repo.uploadDocument(load: load, kind: 'photo', bytes: bytes, ext: 'jpg');
      }
      setState(() => _step = 'Saving signature…');
      final png = await _sig.toPngBytes(height: 300);
      if (png == null) throw Exception('Signature is empty');
      await repo.uploadDocument(load: load, kind: 'pod', bytes: png, ext: 'png', signedBy: _receiver.text.trim());
      if (!_noIssues && _damage.text.trim().isNotEmpty) {
        await repo.note(load.id, 'Damage reported at delivery: ${_damage.text.trim()}');
      }
      setState(() => _step = 'Completing delivery…');
      await repo.setStatus(load.id, 'delivered');
      ref.invalidate(currentLoadRowProvider);
      ref.invalidate(myLoadsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('${load.ref} delivered. POD sent to billing and ${load.customer ?? 'the customer'}.')));
      context.go('/');
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Could not send the POD: $e')));
        setState(() {
          _busy = false;
          _step = null;
        });
      }
    }
  }

  Widget _photoSlot(int i) {
    final has = _photos.containsKey(i);
    return Expanded(
      child: GestureDetector(
        onTap: _busy ? null : () => _pick(i),
        child: Container(
          height: 104,
          margin: EdgeInsets.only(right: i < 2 ? 10 : 0),
          decoration: BoxDecoration(
            color: has ? const Color(0xFF1D2740) : Colors.transparent,
            borderRadius: BorderRadius.circular(16),
            border: has ? null : Border.all(color: const Color(0xFF3A4766), width: 1.5),
            image: has ? DecorationImage(image: MemoryImage(_photos[i]!), fit: BoxFit.cover, opacity: 0.35) : null,
          ),
          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
            Icon(has ? Icons.check_rounded : Icons.photo_camera_outlined,
                color: has ? AppColors.green : AppColors.text, size: 28),
            const SizedBox(height: 8),
            Text(_slots[i], style: const TextStyle(fontSize: 14), textAlign: TextAlign.center),
          ]),
        ),
      ),
    );
  }

  Widget _choice(String label, bool selected, VoidCallback onTap) => Expanded(
        child: GestureDetector(
          onTap: onTap,
          child: Container(
            height: 54,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: selected ? const Color(0xFF2D2614) : AppColors.card,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: selected ? AppColors.amber : AppColors.cardBorder, width: selected ? 2 : 1),
            ),
            child: Text(label,
                style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: selected ? const Color(0xFFFDE68A) : AppColors.text)),
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final rowStatus = ref.watch(currentLoadRowProvider).value?['status'] as String? ?? 'at_delivery';
    final detail = ref.watch(loadDetailProvider((widget.loadId, rowStatus)));
    final load = detail.value;
    final where = load == null
        ? ''
        : [
            load.ref,
            if ((load.delivery?.address ?? '').contains('Dock')) load.delivery!.address!.split('·').last.trim(),
            load.delivery?.city ?? '',
          ].join(' · ');

    return Scaffold(
      body: SafeArea(
        child: load == null
            ? Center(child: detail.hasError ? Text('${detail.error}') : const CircularProgressIndicator())
            : ListView(
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
                children: [
                  Row(children: [
                    Material(
                      color: AppColors.card,
                      borderRadius: BorderRadius.circular(14),
                      child: IconButton(onPressed: _busy ? null : () => context.pop(), icon: const Icon(Icons.chevron_left_rounded, size: 30)),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('Proof of delivery', style: display(26)),
                        Text(where, style: const TextStyle(color: AppColors.muted, fontSize: 15)),
                      ]),
                    ),
                  ]),
                  const SizedBox(height: 24),
                  Eyebrow('Photos · ${_photos.length} of 3'),
                  const SizedBox(height: 10),
                  Row(children: [_photoSlot(0), _photoSlot(1), _photoSlot(2)]),
                  const SizedBox(height: 22),
                  const Eyebrow('Received by'),
                  const SizedBox(height: 10),
                  TextField(controller: _receiver, enabled: !_busy, textCapitalization: TextCapitalization.words,
                      style: const TextStyle(fontSize: 18), decoration: const InputDecoration(hintText: 'Receiver name')),
                  const SizedBox(height: 22),
                  Row(children: [
                    const Expanded(child: Eyebrow('Receiver signature')),
                    GestureDetector(
                      onTap: _busy ? null : _sig.clear,
                      child: const Text('Clear', style: TextStyle(color: AppColors.amber, fontWeight: FontWeight.w700, fontSize: 16)),
                    ),
                  ]),
                  const SizedBox(height: 10),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(16),
                    child: Signature(controller: _sig, height: 180, backgroundColor: const Color(0xFFF1F5F9)),
                  ),
                  const SizedBox(height: 22),
                  const Eyebrow('Delivery condition'),
                  const SizedBox(height: 10),
                  Row(children: [
                    _choice('No issues', _noIssues, () => setState(() => _noIssues = true)),
                    const SizedBox(width: 12),
                    _choice('Report damage', !_noIssues, () => setState(() => _noIssues = false)),
                  ]),
                  if (!_noIssues) ...[
                    const SizedBox(height: 12),
                    TextField(controller: _damage, maxLines: 2, decoration: const InputDecoration(hintText: 'What is damaged?')),
                  ],
                  const SizedBox(height: 28),
                  SizedBox(
                    height: 60,
                    child: FilledButton(
                      onPressed: _ready ? () => _submit(load) : null,
                      child: _busy
                          ? const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2.5, color: AppColors.navy))
                          : const Text('Complete delivery'),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(_step ?? (_ready ? 'Sends the POD to billing and the customer' : 'Add a photo, the receiver name and a signature'),
                      textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted)),
                ],
              ),
      ),
    );
  }
}
