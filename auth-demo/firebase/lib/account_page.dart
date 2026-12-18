import 'dart:async';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class AccountPage extends StatefulWidget {
  const AccountPage({
    super.key, required this.auth, this.onBack, this.notesBuilder, this.showProviders = true,
  });
  final FirebaseAuth auth;
  final VoidCallback? onBack;
  final Widget Function(User)? notesBuilder;
  final bool showProviders;

  @override
  State<AccountPage> createState() => _AccountPageState();
}

class _AccountPageState extends State<AccountPage> {
  var form = GlobalKey<FormState>();
  final name = TextEditingController();
  final email = TextEditingController();
  final password = TextEditingController();
  late final StreamSubscription<User?> subscription;
  User? user;
  bool ready = false;
  bool busy = false;
  bool registering = false;
  String message = '';

  @override
  void initState() {
    super.initState();
    subscription = widget.auth.userChanges().listen((current) {
      if (busy) return;
      if (user != null && user?.uid != current?.uid) {
        Navigator.of(context).popUntil((route) => route.isFirst);
      }
      setState(() {
        user = current;
        ready = true;
      });
    }, onError: (Object error) {
      setState(() {
        ready = true;
        message = 'Не удалось восстановить сессию. Проверьте соединение.';
      });
    });
  }

  @override
  void dispose() {
    subscription.cancel();
    name.dispose();
    email.dispose();
    password.dispose();
    super.dispose();
  }

  String errorText(FirebaseAuthException e) => switch (e.code) {
    'invalid-credential' || 'wrong-password' || 'user-not-found' || 'invalid-login-credentials' => 'Проверьте почту и пароль.',
    'email-already-in-use' => 'Этот адрес уже зарегистрирован. Перейдите во вкладку «Вход».',
    'invalid-email' => 'Проверьте адрес электронной почты.',
    'weak-password' => 'Выберите более надёжный пароль.',
    'popup-closed-by-user' || 'cancelled-popup-request' => 'Окно входа закрыто.',
    'popup-blocked' => 'Разрешите всплывающие окна для этой страницы и повторите вход.',
    'network-request-failed' => 'Нет связи с Firebase. Проверьте соединение.',
    'too-many-requests' => 'Слишком много попыток. Попробуйте позже.',
    _ => 'Не удалось выполнить запрос Firebase (${e.code}).',
  };

  Future<void> runAction(Future<void> Function() action) async {
    if (busy) return;
    setState(() { busy = true; message = ''; });
    try {
      await action();
    } on FirebaseAuthException catch (error) {
      message = errorText(error);
    } catch (_) {
      message = 'Не удалось выполнить запрос. Попробуйте снова.';
    } finally {
      if (mounted) {
        setState(() {
          user = widget.auth.currentUser;
          if (user != null) {
            password.clear();
            registering = false;
          }
          busy = false;
        });
      }
    }
  }

  void submit() {
    if (busy || !form.currentState!.validate()) return;
    final address = email.text.trim();
    final secret = password.text;
    final displayName = name.text.trim();
    runAction(() async {
      if (registering) {
        final result = await widget.auth.createUserWithEmailAndPassword(email: address, password: secret);
        try {
          await result.user!.updateDisplayName(displayName);
          await result.user!.reload();
        } on FirebaseAuthException {
          message = 'Аккаунт создан. Не удалось обновить имя профиля.';
        }
      } else {
        await widget.auth.signInWithEmailAndPassword(email: address, password: secret);
      }
      TextInput.finishAutofillContext();
    });
  }

  void switchMode(bool register) {
    setState(() {
      registering = register;
      password.clear();
      message = '';
      form = GlobalKey<FormState>();
    });
  }

  Widget guestForm() => AutofillGroup(
    child: Form(
      key: form,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        SegmentedButton<bool>(
          showSelectedIcon: false,
          segments: const [
            ButtonSegment(value: false, label: Text('Вход')),
            ButtonSegment(value: true, label: Text('Регистрация')),
          ],
          selected: {registering},
          onSelectionChanged: busy ? null : (values) => switchMode(values.single),
        ),
        const SizedBox(height: 22),
        if (registering) ...[
          TextFormField(
            key: const ValueKey('name'), controller: name, enabled: !busy,
            decoration: const InputDecoration(labelText: 'Имя'),
            autofillHints: const [AutofillHints.name], textInputAction: TextInputAction.next,
            validator: (value) => (value ?? '').trim().isEmpty ? 'Введите имя.' : null,
          ),
          const SizedBox(height: 16),
        ],
        TextFormField(
          key: const ValueKey('email'), controller: email, enabled: !busy,
          decoration: const InputDecoration(labelText: 'Электронная почта'),
          keyboardType: TextInputType.emailAddress, autofillHints: const [AutofillHints.email],
          textInputAction: TextInputAction.next, autocorrect: false,
          validator: (value) => RegExp(r'^[^\s@]+@[^\s@]+$').hasMatch((value ?? '').trim()) ? null : 'Введите адрес электронной почты.',
        ),
        const SizedBox(height: 16),
        TextFormField(
          key: ValueKey(registering ? 'new-password' : 'password'), controller: password, enabled: !busy,
          decoration: const InputDecoration(labelText: 'Пароль'),
          obscureText: true, enableSuggestions: false, autocorrect: false,
          autofillHints: [registering ? AutofillHints.newPassword : AutofillHints.password],
          onFieldSubmitted: (_) => submit(),
          validator: (value) {
            if (value == null || value.isEmpty) return 'Введите пароль.';
            if (registering && value.length < 6) return 'Минимум 6 символов.';
            return null;
          },
        ),
        const SizedBox(height: 20),
        FilledButton(onPressed: busy ? null : submit, child: Text(registering ? 'Создать аккаунт' : 'Войти')),
        if (widget.showProviders) const SizedBox(height: 12),
        if (widget.showProviders) Row(children: [
          Expanded(child: OutlinedButton(
            onPressed: busy ? null : () => runAction(() async { await widget.auth.signInWithPopup(GoogleAuthProvider()); }),
            child: const Text('Google'),
          )),
          const SizedBox(width: 8),
          Expanded(child: OutlinedButton(
            onPressed: busy ? null : () => runAction(() async { await widget.auth.signInWithPopup(GithubAuthProvider()); }),
            child: const Text('GitHub'),
          )),
        ]),
      ]),
    ),
  );

  Widget profile(User current) {
    final details = current.providerData;
    final displayName = current.displayName ?? details.map((p) => p.displayName).whereType<String>().firstOrNull;
    final address = current.email ?? details.map((p) => p.email).whereType<String>().firstOrNull;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Text(displayName ?? 'Вы вошли', style: Theme.of(context).textTheme.titleLarge),
      if (address != null) SelectableText(address),
      if (widget.notesBuilder != null) ...[
        const SizedBox(height: 20),
        FilledButton.icon(
          onPressed: busy ? null : () => Navigator.push<void>(context,
            MaterialPageRoute<void>(builder: (context) => Scaffold(
              appBar: AppBar(
                leading: BackButton(onPressed: () => Navigator.pop(context)),
                title: const Text('Личный кабинет'),
              ),
              body: SafeArea(child: SingleChildScrollView(
                padding: const EdgeInsets.all(16),
                child: Center(child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 480),
                  child: Card(margin: EdgeInsets.zero, color: Colors.white,
                    child: Padding(padding: const EdgeInsets.all(20),
                      child: widget.notesBuilder!(current))),
                )),
              )),
            )),
          ),
          icon: const Icon(Icons.edit_note),
          label: const Text('Мои заметки'),
        ),
      ],
      const SizedBox(height: 20),
      OutlinedButton(onPressed: busy ? null : () => runAction(widget.auth.signOut), child: const Text('Выйти')),
    ]);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(child: SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 32),
      child: Center(child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 430),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (widget.onBack != null)
            TextButton.icon(onPressed: widget.onBack, icon: const Icon(Icons.arrow_back), label: const Text('Выбор приложения')),
          Card(color: Colors.white, margin: EdgeInsets.zero, child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text('Firebase', style: TextStyle(color: Theme.of(context).colorScheme.primary, fontWeight: FontWeight.w600)),
              const SizedBox(height: 6),
              Text('Личный кабинет', style: Theme.of(context).textTheme.headlineMedium),
              const SizedBox(height: 24),
              if (!ready) const LinearProgressIndicator() else if (user != null) profile(user!) else guestForm(),
              if (busy) const Padding(padding: EdgeInsets.only(top: 12), child: LinearProgressIndicator(semanticsLabel: 'Выполняем запрос')),
              if (message.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 12), child: Semantics(
                liveRegion: true, child: Text(message, style: TextStyle(color: Theme.of(context).colorScheme.error)),
              )),
            ]),
          )),
        ]),
      )),
    )),
  );
}
