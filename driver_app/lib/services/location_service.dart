import 'dart:async';
import 'package:geolocator/geolocator.dart';
import '../data/load_repo.dart';

/// Sends the phone's position every 60 seconds while sharing is on.
/// Foreground only; background tracking needs extra platform setup.
class LocationService {
  LocationService(this.repo);
  final LoadRepo repo;
  Timer? _timer;
  bool get running => _timer != null;

  /// Returns null when permission is granted, otherwise a message for the driver.
  Future<String?> ensurePermission() async {
    if (!await Geolocator.isLocationServiceEnabled()) return 'Turn on location services to share your position.';
    var p = await Geolocator.checkPermission();
    if (p == LocationPermission.denied) p = await Geolocator.requestPermission();
    if (p == LocationPermission.denied || p == LocationPermission.deniedForever) {
      return 'Location permission is off. Dispatch will not see your truck move.';
    }
    return null;
  }

  Future<void> start() async {
    stop();
    await _send();
    _timer = Timer.periodic(const Duration(seconds: 60), (_) => _send());
  }

  void stop() {
    _timer?.cancel();
    _timer = null;
  }

  Future<void> _send() async {
    try {
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 20)),
      );
      final mph = pos.speed > 0 ? (pos.speed * 2.23694).round() : 0;
      await repo.ping(pos.latitude, pos.longitude, mph);
    } catch (_) {
      // No fix or no signal: try again on the next tick.
    }
  }
}
