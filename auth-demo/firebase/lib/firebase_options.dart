import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

const firebaseOptions = FirebaseOptions(
  apiKey: 'AIzaSyApVaMmWuYaQCYE3rLa0ywnpYlXkEeCT7E',
  appId: kIsWeb
      ? '1:807528424732:web:7e47a256de27c00e2bc6d9'
      : String.fromEnvironment(
          'FIREBASE_ANDROID_APP_ID',
          defaultValue: '1:807528424732:android:acb5f3ef2b4342a32bc6d9',
        ),
  messagingSenderId: '807528424732',
  projectId: 'reutov-5b4e6',
  authDomain: 'reutov-5b4e6.firebaseapp.com',
  databaseURL: String.fromEnvironment(
    'FIREBASE_DATABASE_URL',
    defaultValue:
        'https://reutov-5b4e6-default-rtdb.europe-west1.firebasedatabase.app',
  ),
);
