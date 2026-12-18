import 'dart:async';
import 'package:flutter/material.dart';
import 'note_store.dart';

class NotesPanel extends StatefulWidget {
  const NotesPanel({super.key, required this.store});
  final NoteStore store;

  @override
  State<NotesPanel> createState() => _NotesPanelState();
}

class _NotesPanelState extends State<NotesPanel> {
  NoteSource source = NoteSource.realtime;
  final drafts = {
    for (final item in NoteSource.values) item: TextEditingController(),
  };
  StreamSubscription<String>? subscription;
  Timer? timer;
  String? note;
  String? readError;
  String? saveError;
  bool saving = false;
  bool saved = false;
  int generation = 0;

  @override
  void initState() {
    super.initState();
    listen();
  }

  @override
  void dispose() {
    timer?.cancel();
    subscription?.cancel();
    for (final controller in drafts.values) {
      controller.dispose();
    }
    super.dispose();
  }

  void listen() {
    final request = ++generation;
    timer?.cancel();
    subscription?.cancel();
    note = readError = saveError = null;
    saved = false;
    timer = Timer(const Duration(seconds: 12), () {
      if (mounted && generation == request) {
        setState(() => readError = 'База не ответила. Проверьте подключение.');
      }
    });
    subscription = widget.store
        .watch(source)
        .listen(
          (value) {
            if (!mounted || generation != request) return;
            timer?.cancel();
            setState(() {
              note = value;
              readError = null;
              saved = false;
            });
          },
          onError: (Object error) {
            if (!mounted || generation != request) return;
            timer?.cancel();
            setState(
              () => readError =
                  'Нет доступа к базе. Проверьте подключение и права.',
            );
          },
        );
  }

  Future<void> save() async {
    final controller = drafts[source]!;
    final text = controller.text.trim();
    if (saving || text.isEmpty || text.length > 500) return;
    setState(() {
      saving = true;
      saved = false;
      saveError = null;
    });
    try {
      await widget.store
          .save(source, text)
          .timeout(const Duration(seconds: 15));
      if (!mounted) return;
      controller.clear();
      saved = true;
    } on TimeoutException {
      saveError =
          'Нет подтверждения от сервера. Проверьте заметку после восстановления связи.';
    } catch (_) {
      saveError = 'Не удалось сохранить. Черновик остался в поле ввода.';
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  Widget reader(BuildContext context) {
    if (readError != null) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            readError!,
            style: TextStyle(color: Theme.of(context).colorScheme.error),
          ),
          TextButton(
            onPressed: saving ? null : () => setState(listen),
            child: const Text('Повторить'),
          ),
        ],
      );
    }
    if (note == null) {
      return const LinearProgressIndicator(semanticsLabel: 'Чтение заметки');
    }
    return note!.isEmpty
        ? const Text('Здесь пока нет заметки.')
        : Semantics(
            container: true,
            label: note,
            excludeSemantics: true,
            child: SelectableText(note!),
          );
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final draft = drafts[source]!;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Мои заметки', style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 6),
        const Text(
          'В каждой базе хранится одна заметка. Новая запись заменяет предыдущую.',
        ),
        const SizedBox(height: 14),
        SegmentedButton<NoteSource>(
          showSelectedIcon: false,
          segments: [
            for (final item in NoteSource.values)
              ButtonSegment(
                value: item,
                label: Text(item.label, textAlign: TextAlign.center),
              ),
          ],
          selected: {source},
          onSelectionChanged: saving
              ? null
              : (values) => setState(() {
                  source = values.single;
                  listen();
                }),
        ),
        const SizedBox(height: 16),
        DecoratedBox(
          decoration: BoxDecoration(
            color: const Color(0xffeff5ee),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Заметка · ${source.label}',
                  style: TextStyle(
                    color: colors.primary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 8),
                Semantics(liveRegion: true, child: reader(context)),
              ],
            ),
          ),
        ),
        const SizedBox(height: 20),
        TextField(
          key: ValueKey(source),
          controller: draft,
          minLines: 2,
          maxLines: 5,
          maxLength: 500,
          enabled: !saving,
          decoration: const InputDecoration(
            labelText: 'Новый текст',
            alignLabelWithHint: true,
          ),
          onChanged: (_) => setState(() {
            saved = false;
            saveError = null;
          }),
        ),
        FilledButton.icon(
          onPressed:
              saving ||
                  draft.text.trim().isEmpty ||
                  draft.text.trim().length > 500 ||
                  readError != null ||
                  note == null
              ? null
              : save,
          icon: const Icon(Icons.save_outlined),
          label: Text(saving ? 'Сохраняем…' : 'Сохранить'),
        ),
        if (saveError != null || saved)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Semantics(
              liveRegion: true,
              child: Text(
                saveError ?? 'Сохранено в ${source.label}',
                style: TextStyle(color: saved ? colors.primary : colors.error),
              ),
            ),
          ),
      ],
    );
  }
}
