import 'package:flutter_test/flutter_test.dart';
import 'package:reutov_counter/main.dart';

void main() {
  testWidgets('The counter starts at zero and increases on each tap', (tester) async {
    await tester.pumpWidget(const CounterApp());
    expect(find.text('0'), findsOneWidget);

    for (final expected in ['1', '2']) {
      await tester.tap(find.byTooltip('Increment'));
      await tester.pump();
      expect(find.text(expected), findsOneWidget);
    }
  });
}
