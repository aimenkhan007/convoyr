import 'dart:math';
import 'package:material_ui/material_ui.dart';
import '../../data/models.dart';
import '../../theme.dart';

class _Ring extends CustomPainter {
  _Ring(this.value, this.color);
  final double value;
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final track = Paint()
      ..color = const Color(0xFF243049)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 9;
    final arc = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 9;
    canvas.drawArc(rect.deflate(5), 0, 2 * pi, false, track);
    canvas.drawArc(rect.deflate(5), -pi / 2, 2 * pi * value.clamp(0, 1), false, arc);
  }

  @override
  bool shouldRepaint(_Ring old) => old.value != value || old.color != color;
}

class HosRings extends StatelessWidget {
  const HosRings({super.key, required this.driver});
  final DriverInfo driver;

  Widget _ring(String label, int minutes, int max, Color color, {bool hoursOnly = false}) => Expanded(
        child: Column(children: [
          SizedBox(width: 76, height: 76, child: CustomPaint(painter: _Ring(minutes / max, color))),
          const SizedBox(height: 12),
          Text(hoursOnly ? '${minutes ~/ 60}h' : hm(minutes), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
          Text(label, style: const TextStyle(color: AppColors.muted)),
        ]),
      );

  @override
  Widget build(BuildContext context) => AppCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Eyebrow('Hours of service'),
          const SizedBox(height: 18),
          Row(children: [
            _ring('Drive', driver.driveLeft, 660, AppColors.amber),
            _ring('Shift', driver.shiftLeft, 840, AppColors.blue),
            _ring('Cycle', driver.cycleLeft, 4200, AppColors.green, hoursOnly: true),
          ]),
        ]),
      );
}
