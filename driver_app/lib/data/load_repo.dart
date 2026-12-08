import 'dart:typed_data';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'models.dart';

/// Every Supabase call the driver app makes. RLS limits rows to the signed-in driver,
/// and status changes go through driver_set_status(), which only allows the next step.
class LoadRepo {
  LoadRepo(this.db);
  final SupabaseClient db;

  static const activeStatuses = ['assigned', 'at_pickup', 'in_transit', 'at_delivery'];
  static const _detail = '*, customer:customers(name), stops(*), charges(amount_cents)';

  /// Live: the current load row. An assignment from the web board shows up here instantly.
  Stream<List<Map<String, dynamic>>> watchCurrentLoad() => db
      .from('loads')
      .stream(primaryKey: ['id'])
      .inFilter('status', activeStatuses)
      .order('eta', ascending: true)
      .limit(1);

  /// Live: this driver's own row (hours of service, last position).
  Stream<List<Map<String, dynamic>>> watchMe() => db.from('drivers').stream(primaryKey: ['id']).limit(1);

  Future<LoadDetail?> loadDetail(String id) async {
    final row = await db.from('loads').select(_detail).eq('id', id).maybeSingle();
    return row == null ? null : LoadDetail(row);
  }

  Future<DriverInfo?> me() async {
    final row = await db.from('drivers').select('*, truck:trucks(unit_number)').maybeSingle();
    return row == null ? null : DriverInfo(row);
  }

  Future<List<LoadDetail>> myLoads() async {
    final rows = await db.from('loads').select(_detail).order('created_at', ascending: false).limit(50);
    return rows.map(LoadDetail.new).toList();
  }

  Future<List<Map<String, dynamic>>> myDocuments() =>
      db.from('documents').select('id, kind, signed_by, created_at, load:loads(ref)').order('created_at', ascending: false).limit(60);

  Future<void> setStatus(String loadId, String status) =>
      db.rpc('driver_set_status', params: {'p_load': loadId, 'p_status': status});

  Future<void> ping(double lat, double lng, int? speedMph) =>
      db.rpc('driver_ping', params: {'p_lat': lat, 'p_lng': lng, 'p_speed': speedMph});

  Future<void> note(String loadId, String message) =>
      db.rpc('driver_note', params: {'p_load': loadId, 'p_message': message});

  /// Upload a file to {org_id}/{load_id}/{kind}-{timestamp}.{ext} and record it.
  Future<void> uploadDocument({
    required LoadDetail load,
    required String kind,
    required Uint8List bytes,
    required String ext,
    String? signedBy,
  }) async {
    final path = '${load.orgId}/${load.id}/$kind-${DateTime.now().millisecondsSinceEpoch}.$ext';
    await db.storage.from('documents').uploadBinary(
          path,
          bytes,
          fileOptions: FileOptions(contentType: ext == 'png' ? 'image/png' : 'image/jpeg'),
        );
    await db.from('documents').insert({
      'load_id': load.id,
      'org_id': load.orgId,
      'kind': kind,
      'storage_path': path,
      'signed_by': signedBy,
      'uploaded_by': db.auth.currentUser?.id,
    });
  }
}
