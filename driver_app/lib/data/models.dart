import 'dart:math';

double milesBetween(double lat1, double lng1, double lat2, double lng2) {
  double r(double d) => d * pi / 180;
  final h = pow(sin(r(lat2 - lat1) / 2), 2) + cos(r(lat1)) * cos(r(lat2)) * pow(sin(r(lng2 - lng1) / 2), 2);
  return 3958.8 * 2 * asin(sqrt(h));
}

DateTime? _date(dynamic v) => v == null ? null : DateTime.parse(v as String).toLocal();
double? _d(dynamic v) => v == null ? null : (v as num).toDouble();

class Stop {
  Stop(Map<String, dynamic> j)
      : id = j['id'] as String,
        seq = j['seq'] as int,
        kind = j['kind'] as String,
        name = j['name'] as String,
        city = j['city'] as String?,
        address = j['address'] as String?,
        lat = _d(j['lat']),
        lng = _d(j['lng']),
        windowStart = _date(j['window_start']),
        windowEnd = _date(j['window_end']),
        arrivedAt = _date(j['arrived_at']),
        departedAt = _date(j['departed_at']);
  final String id, kind, name;
  final int seq;
  final String? city, address;
  final double? lat, lng;
  final DateTime? windowStart, windowEnd, arrivedAt, departedAt;
}

class LoadDetail {
  LoadDetail(Map<String, dynamic> j)
      : id = j['id'] as String,
        orgId = j['org_id'] as String,
        ref = j['ref'] as String,
        status = j['status'] as String,
        miles = (j['miles'] as int?) ?? 0,
        rateCents = j['rate_cents'] as int,
        eta = _date(j['eta']),
        createdAt = _date(j['created_at'])!,
        customer = (j['customer'] as Map?)?['name'] as String?,
        stops = ((j['stops'] as List?) ?? []).map((s) => Stop(Map<String, dynamic>.from(s as Map))).toList()
          ..sort((a, b) => a.seq.compareTo(b.seq)),
        chargesCents = ((j['charges'] as List?) ?? []).fold<int>(0, (s, c) => s + ((c as Map)['amount_cents'] as int));
  final String id, orgId, ref, status;
  final int miles, rateCents, chargesCents;
  final DateTime? eta;
  final DateTime createdAt;
  final String? customer;
  final List<Stop> stops;

  Stop? get pickup => stops.where((s) => s.kind == 'pickup').firstOrNull;
  Stop? get delivery => stops.where((s) => s.kind == 'delivery').lastOrNull;
  String cityOnly(Stop? s) => (s?.city ?? '?').split(',').first;
  String get lane => '${cityOnly(pickup)} → ${cityOnly(delivery)}';
  int get totalCents => chargesCents > 0 ? chargesCents : rateCents;
  int get driverPayCents => (totalCents * 0.32).round();

  /// The stop the driver is heading to or standing at.
  Stop? get nextStop => const ['assigned', 'at_pickup'].contains(status) ? pickup : delivery;

  static const flow = ['assigned', 'at_pickup', 'in_transit', 'at_delivery', 'delivered'];
  String? get nextStatus {
    final i = flow.indexOf(status);
    return i >= 0 && i < flow.length - 1 ? flow[i + 1] : null;
  }

  String get actionLabel => switch (status) {
        'assigned' => "I've arrived at pickup",
        'at_pickup' => 'Loaded, departing',
        'in_transit' => "I've arrived at delivery",
        'at_delivery' => 'Capture proof of delivery',
        _ => '',
      };

  String get statusLabel => switch (status) {
        'assigned' => 'On duty · Assigned',
        'at_pickup' => 'On duty · At pickup',
        'in_transit' => 'On duty · Driving',
        'at_delivery' => 'On duty · At delivery',
        'delivered' => 'Delivered',
        'invoiced' => 'Invoiced',
        _ => status,
      };
}

class DriverInfo {
  DriverInfo(Map<String, dynamic> j)
      : id = j['id'] as String,
        name = j['full_name'] as String,
        driveLeft = (j['drive_minutes_left'] as int?) ?? 0,
        shiftLeft = (j['shift_minutes_left'] as int?) ?? 0,
        cycleLeft = (j['cycle_minutes_left'] as int?) ?? 0,
        lat = _d(j['last_lat']),
        lng = _d(j['last_lng']),
        lastPing = _date(j['last_ping_at']),
        unit = (j['truck'] as Map?)?['unit_number'] as String?;
  final String id, name;
  final int driveLeft, shiftLeft, cycleLeft;
  final double? lat, lng;
  final DateTime? lastPing;
  final String? unit;

  String get firstName => name.split(' ').first;
}

String hm(int minutes) {
  final h = minutes ~/ 60, m = minutes % 60;
  return h > 0 ? '${h}h ${m.toString().padLeft(2, '0')}m' : '${m}m';
}
