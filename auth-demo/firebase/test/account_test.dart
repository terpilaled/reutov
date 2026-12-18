import 'dart:async';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:reutov_firebase/account_page.dart';

class TestUser extends Fake implements User {
  @override
  String get uid => 'demo';
  @override
  String email = 'demo@example.org';
  @override
  String? displayName;
  @override
  List<UserInfo> get providerData => [];
  Completer<void>? savingName;

  @override
  Future<void> updateDisplayName(String? value) async {
    if (savingName != null) await savingName!.future;
    displayName = value;
  }
  @override
  Future<void> reload() async {}
}

class TestCredential extends Fake implements UserCredential {
  TestCredential(this.user);
  @override
  final TestUser user;
}

class TestAuth extends Fake implements FirebaseAuth {
  final account = TestUser();
  final changes = StreamController<User?>.broadcast();
  @override
  TestUser? currentUser;
  String? lastProvider;
  String? lastEmail;

  @override
  Stream<User?> userChanges() async* {
    yield currentUser;
    yield* changes.stream;
  }

  UserCredential signIn() {
    currentUser = account;
    changes.add(account);
    return TestCredential(account);
  }

  @override
  Future<UserCredential> createUserWithEmailAndPassword({required String email, required String password}) async {
    lastEmail = email;
    return signIn();
  }
  @override
  Future<UserCredential> signInWithEmailAndPassword({required String email, required String password}) async {
    if (password != 'pass123') throw FirebaseAuthException(code: 'invalid-credential');
    return signIn();
  }
  @override
  Future<UserCredential> signInWithPopup(AuthProvider provider) async {
    lastProvider = provider.providerId;
    return signIn();
  }
  @override
  Future<void> signOut() async {
    currentUser = null;
    changes.add(null);
  }
}

void main() {
  late TestAuth auth;
  setUp(() => auth = TestAuth());
  tearDown(() => auth.changes.close());
  Future<void> open(WidgetTester tester) async {
    await tester.pumpWidget(MaterialApp(home: AccountPage(auth: auth, onBack: () {})));
    await tester.pumpAndSettle();
  }
  Future<void> tap(WidgetTester tester, String label) async {
    final control = find.text(label);
    await tester.ensureVisible(control);
    await tester.tap(control);
    await tester.pump();
  }
  Future<void> field(WidgetTester tester, String key, String value) =>
    tester.enterText(find.byKey(ValueKey(key)), value);

  testWidgets('Registration validates fields and waits for the name before showing the profile', (tester) async {
    await open(tester);
    await tap(tester, 'Регистрация');
    await tap(tester, 'Создать аккаунт');
    expect(find.text('Введите имя.'), findsOneWidget);
    await field(tester, 'name', ' Анна ');
    await field(tester, 'email', ' demo@example.org ');
    await field(tester, 'new-password', '123');
    await tap(tester, 'Создать аккаунт');
    expect(find.text('Минимум 6 символов.'), findsOneWidget);
    await field(tester, 'new-password', 'pass123');
    auth.account.savingName = Completer<void>();
    await tap(tester, 'Создать аккаунт');
    expect(find.text('Выйти'), findsNothing);
    auth.account.savingName!.complete();
    await tester.pumpAndSettle();
    expect(auth.lastEmail, 'demo@example.org');
    expect(find.text('Анна'), findsOneWidget);
    await tap(tester, 'Выйти');
    expect(find.text('Войти'), findsOneWidget);
  });

  testWidgets('Returning users can sign out and retry a failed password login', (tester) async {
    auth.currentUser = auth.account;
    await open(tester);
    expect(find.text('demo@example.org'), findsOneWidget);
    await tap(tester, 'Выйти');
    await field(tester, 'email', 'demo@example.org');
    await field(tester, 'password', 'wrong');
    await tap(tester, 'Войти');
    expect(find.text('Проверьте почту и пароль.'), findsOneWidget);
    await field(tester, 'password', 'pass123');
    await tap(tester, 'Войти');
    expect(find.text('Выйти'), findsOneWidget);
  });

  testWidgets('Google and GitHub buttons log in with the selected provider', (tester) async {
    await open(tester);
    for (final entry in {'Google': 'google.com', 'GitHub': 'github.com'}.entries) {
      await tap(tester, entry.key);
      expect(auth.lastProvider, entry.value);
      expect(find.text('Выйти'), findsOneWidget);
      await tap(tester, 'Выйти');
    }
  });
}
