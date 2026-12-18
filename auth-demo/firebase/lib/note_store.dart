import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_database/firebase_database.dart';

enum NoteSource {
  realtime('Realtime Database'),
  firestore('Cloud Firestore');

  const NoteSource(this.label);
  final String label;
}

abstract interface class NoteStore {
  Stream<String> watch(NoteSource source);
  Future<void> save(NoteSource source, String text);
}

class FirebaseNoteStore implements NoteStore {
  FirebaseNoteStore(String uid) : path = 'demoNotes/$uid';
  final String path;

  DatabaseReference get realtime => FirebaseDatabase.instance.ref(path);
  DocumentReference<Map<String, dynamic>> get firestore =>
      FirebaseFirestore.instance.doc(path);

  @override
  Stream<String> watch(NoteSource source) => switch (source) {
    NoteSource.realtime => realtime.onValue.map(
      (event) => event.snapshot.child('text').value as String? ?? '',
    ),
    NoteSource.firestore => firestore.snapshots().map(
      (doc) => doc.data()?['text'] as String? ?? '',
    ),
  };

  @override
  Future<void> save(NoteSource source, String text) => switch (source) {
    NoteSource.realtime => realtime.set({'text': text}),
    NoteSource.firestore => firestore.set({'text': text}),
  };
}
