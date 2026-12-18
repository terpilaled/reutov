import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter/foundation.dart';

import 'account_page.dart';
import 'chooser.dart';
import 'firebase_options.dart';
import 'note_store.dart';
import 'notes_panel.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const AccountApp());
}

class AccountApp extends StatefulWidget {
  const AccountApp({super.key});

  @override
  State<AccountApp> createState() => _AccountAppState();
}

class _AccountAppState extends State<AccountApp> {
  late Future<FirebaseAuth> connection = connect();

  Future<FirebaseAuth> connect() async {
    await Firebase.initializeApp(options: firebaseOptions).timeout(const Duration(seconds: 25));
    final auth = FirebaseAuth.instance;
    await auth.setLanguageCode('ru');
    return auth;
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Личный кабинет · Firebase',
    debugShowCheckedModeBanner: false,
    locale: const Locale('ru'),
    supportedLocales: const [Locale('ru')],
    localizationsDelegates: GlobalMaterialLocalizations.delegates,
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xff20543d)),
      scaffoldBackgroundColor: const Color(0xfff3f5ef),
      inputDecorationTheme: const InputDecorationTheme(border: OutlineInputBorder()),
    ),
    home: FutureBuilder<FirebaseAuth>(
      future: connection,
      builder: (context, snapshot) {
        if (snapshot.hasData) {
          return AccountPage(
            auth: snapshot.requireData,
            onBack: backToChooser,
            showProviders: kIsWeb,
            notesBuilder: (user) => NotesPanel(
              key: ValueKey(user.uid),
              store: FirebaseNoteStore(user.uid),
            ),
          );
        }
        return Scaffold(body: Center(
          child: snapshot.hasError
            ? Column(mainAxisSize: MainAxisSize.min, children: [
                const Text('Не удалось подключиться к Firebase.'),
                TextButton(onPressed: () => setState(() => connection = connect()), child: const Text('Повторить')),
              ])
            : const CircularProgressIndicator(semanticsLabel: 'Подключение к Firebase'),
        ));
      },
    ),
  );
}
