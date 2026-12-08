import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'load_repo.dart';
import 'models.dart';

final repoProvider = Provider((ref) => LoadRepo(Supabase.instance.client));

/// The driver's current load row, live over Realtime. RLS already limits rows to this driver.
final currentLoadRowProvider = StreamProvider<Map<String, dynamic>?>((ref) {
  return ref.watch(repoProvider).watchCurrentLoad().map((rows) => rows.isEmpty ? null : rows.first);
});

/// Full detail (stops, customer, charges). Keyed by id and status so it refetches after every step.
final loadDetailProvider = FutureProvider.family<LoadDetail?, (String, String)>((ref, key) {
  return ref.watch(repoProvider).loadDetail(key.$1);
});

final driverStreamProvider = StreamProvider<Map<String, dynamic>?>((ref) {
  return ref.watch(repoProvider).watchMe().map((rows) => rows.isEmpty ? null : rows.first);
});

/// Driver row with truck unit, refreshed whenever the live driver row changes.
final meProvider = FutureProvider<DriverInfo?>((ref) {
  ref.watch(driverStreamProvider);
  return ref.watch(repoProvider).me();
});

final myLoadsProvider = FutureProvider<List<LoadDetail>>((ref) => ref.watch(repoProvider).myLoads());
final myDocsProvider = FutureProvider<List<Map<String, dynamic>>>((ref) => ref.watch(repoProvider).myDocuments());
