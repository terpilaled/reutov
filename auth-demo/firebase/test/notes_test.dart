import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:reutov_firebase/account_page.dart';
import 'package:reutov_firebase/note_store.dart';
import 'package:reutov_firebase/notes_panel.dart';
import 'account_test.dart' show TestAuth;

class MemoryStore implements NoteStore {
  final data = <NoteSource, String>{};
  final streams = {
    for (final item in NoteSource.values)
      item: StreamController<String>.broadcast(),
  };
  bool fail = false;
  Completer<void>? delay;

  @override
  Stream<String> watch(NoteSource source) async* {
    yield data[source] ?? '';
    yield* streams[source]!.stream;
  }

  @override
  Future<void> save(NoteSource source, String text) async {
    if (fail) throw StateError('denied');
    await delay?.future;
    data[source] = text;
    streams[source]!.add(text);
  }
}

void main() {
  late MemoryStore store;
  late TestAuth auth;
  setUp(() {
    store = MemoryStore();
    auth = TestAuth();
    auth.signIn();
  });
  tearDown(() async {
    await auth.changes.close();
    for (final stream in store.streams.values) {
      await stream.close();
    }
  });
  Future<void> tap(WidgetTester tester, String label) async {
    await tester.pumpAndSettle();
    final control = find.text(label);
    await tester.ensureVisible(control);
    await tester.tap(control);
    await tester.pumpAndSettle();
  }

  Future<void> open(WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: AccountPage(
          auth: auth,
          showProviders: false,
          notesBuilder: (_) => NotesPanel(store: store),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tap(tester, 'Мои заметки');
  }

  testWidgets('Save independently, receive live updates and navigate back', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(360, 740);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await open(tester);
    expect(find.text('Здесь пока нет заметки.'), findsOneWidget);
    await tester.enterText(find.byType(TextField), '  Заметка 1  ');
    await tap(tester, 'Сохранить');
    expect(store.data[NoteSource.realtime], 'Заметка 1');
    expect(find.text('Заметка 1'), findsOneWidget);
    await tap(tester, 'Cloud Firestore');
    expect(find.text('Заметка 1'), findsNothing);
    await tester.enterText(find.byType(TextField), 'Заметка 2');
    await tap(tester, 'Сохранить');
    expect(store.data[NoteSource.firestore], 'Заметка 2');
    store.streams[NoteSource.firestore]!.add('Вторая вкладка');
    await tester.pumpAndSettle();
    expect(find.text('Вторая вкладка'), findsOneWidget);
    expect(find.bySemanticsLabel('Вторая вкладка'), findsOneWidget);
    await tester.tap(find.byType(BackButton));
    await tester.pumpAndSettle();
    expect(find.text('Выйти'), findsOneWidget);
    await tap(tester, 'Мои заметки');
    expect(find.text('Заметка 1'), findsOneWidget);
    await auth.signOut();
    await tester.pumpAndSettle();
    expect(find.text('Заметка 1'), findsNothing);
    expect(find.text('Войти'), findsOneWidget);
  });

  testWidgets('A rejected or slow write keeps the draft and allows retry', (
    tester,
  ) async {
    await open(tester);
    store.fail = true;
    await tester.enterText(find.byType(TextField), 'Черновик');
    await tap(tester, 'Сохранить');
    expect(find.textContaining('Не удалось сохранить'), findsOneWidget);
    expect(find.text('Черновик'), findsOneWidget);
    store.fail = false;
    store.delay = Completer<void>();
    await tap(tester, 'Сохранить');
    await tester.pump(const Duration(seconds: 16));
    expect(find.textContaining('Нет подтверждения'), findsOneWidget);
    expect(find.text('Черновик'), findsOneWidget);
    store.delay!.complete();
    await tester.pumpAndSettle();
    expect(store.data[NoteSource.realtime], 'Черновик');
  });
}
