# Firebase, Supabase и Flutter

## Кабинет Firebase на Flutter

[Открыть в браузере](https://terpilaled.github.io/reutov/auth-demo/firebase/) · [Скачать APK](https://github.com/terpilaled/reutov/releases/latest/download/app-release.apk) · [Сборки и тесты](https://github.com/terpilaled/reutov/actions/workflows/pages.yml)

1. Зарегистрируйтесь или войдите по почте и паролю. В браузере также доступны Google и GitHub.
2. Откройте **Мои заметки → Realtime Database**, введите текст и нажмите **Сохранить**. Откройте тот же профиль во второй вкладке. Изменения должны появляться без перезагрузки.
3. Перейдите в **Cloud Firestore** и сохраните другой текст. У каждой базы своя заметка. Вернитесь в первую вкладку базы и проверьте, что там остался исходный текст.
4. Нажмите стрелку назад, выйдите из профиля и войдите тем же способом. Заметки загружаются по UID пользователя.

| Что проверить | Где находится |
| --- | --- |
| Ожидание инициализации через `FutureBuilder` | [main.dart](firebase/lib/main.dart) |
| Переход на второй экран и возврат через `Navigator.push` и `Navigator.pop` | [account_page.dart](firebase/lib/account_page.dart) |
| Чтение через `onValue` и `snapshots()`, запись через `set()` | [note_store.dart](firebase/lib/note_store.dart) |
| Интерфейс, обработка ошибок и повтор запроса | [notes_panel.dart](firebase/lib/notes_panel.dart) |
| Ограничение доступа к `demoNotes/{uid}` | [Realtime Database](../database.rules.json) и [Cloud Firestore](../firestore.rules) |
| Сборки при каждом push | [pages.yml](../.github/workflows/pages.yml) |

### Настройка баз в Firebase

Для работы с облаком в проекте `reutov-5b4e6` нужны [Realtime Database](https://console.firebase.google.com/project/reutov-5b4e6/database) в регионе `europe-west1` и [Cloud Firestore](https://console.firebase.google.com/project/reutov-5b4e6/firestore) в режиме Native с базой `(default)`. При создании выберите закрытые правила. Затем опубликуйте правила из таблицы в соответствующих вкладках **Rules**. Для проекта с другими коллекциями сначала объедините правила, сохранив прежние ограничения. Публикация сайта сама по себе не меняет правила Firebase.

Для Android используется пакет `ru.reutov.reutov_firebase`. Параметры подключения заданы в [firebase_options.dart](firebase/lib/firebase_options.dart). Для другого экземпляра Realtime Database передайте `--dart-define=FIREBASE_DATABASE_URL=...` при запуске или сборке. Идентификатор приложения Android можно задать через `--dart-define=FIREBASE_ANDROID_APP_ID=...`.

### Проверки и сборка

Из корня репозитория запустите проверки с Node.js 22 и JDK 21. Тесты баз создают временных пользователей в эмуляторах, проверяют запись, повторное чтение и запрет чужого доступа.

```sh
node --no-warnings --experimental-vm-modules tests/check-auth.cjs
npx --yes firebase-tools@14.27.0 emulators:exec --project demo-reutov --only auth,database,firestore "node tests/database.mjs"
cd auth-demo/firebase
flutter pub get --enforce-lockfile
flutter analyze
flutter test
flutter build web --release --no-web-resources-cdn --pwa-strategy=none --base-href /reutov/auth-demo/firebase/
flutter build apk --release
```

GitHub Actions использует Flutter 3.38.7 и сохраняет артефакты `reutov-web` и `reutov-android`. После успешных проверок ветки `main` APK и файл SHA-256 публикуются в [Releases](https://github.com/terpilaled/reutov/releases), а сайт обновляется на Pages. APK подписан отладочным ключом для учебной установки. При смене ключа между сборками может понадобиться удалить прежнее приложение.

## Другие приложения

В проекте Supabase `reutov-auth` регистрация по почте и паролю сразу открывает кабинет. В настройках **Authentication → Sign In / Providers → User Signups** выключен **Confirm email**. [Открыть страницу Supabase](https://terpilaled.github.io/reutov/auth-demo/supabase/).

[Открыть стандартный счётчик Flutter](https://terpilaled.github.io/reutov/auth-demo/flutter/). Кнопка **+** увеличивает значение на один. После перезагрузки счётчик начинается с нуля. Для запуска из исходников откройте каталог `auth-demo/flutter` и выполните `flutter run -d chrome`.

Две русскоязычные версии страницы регистрации и входа для репозитория `terpilaled/reutov`. Пользователь выбирает сервис, регистрируется по имени, почте и паролю или входит через подключённого провайдера. После входа видны имя, почта и кнопка выхода. Сессия восстанавливается после обновления страницы. У каждого сервиса свои аккаунты.

## Что нужно от владельца

| Сервис | Что сделать в консоли | Что скопировать в проект |
| --- | --- | --- |
| [Firebase Console](https://console.firebase.google.com/) | Создайте проект, добавьте веб-приложение кнопкой **Web** (`</>`). Откройте **Authentication → Get started → Sign-in method** и включите **Email/Password**. | В **Project settings → General → Your apps → SDK setup and configuration → Config** перенесите публичные параметры веб-приложения в [firebase_options.dart](./firebase/lib/firebase_options.dart). |
| [Supabase Dashboard](https://supabase.com/dashboard) | Создайте проект через **New project**. Укажите пароль базы в консоли. В **Authentication → Sign In / Providers → Email** проверьте, что вход по почте и регистрация пользователей разрешены. | В окне **Connect** скопируйте **Project URL** и **Publishable key** (`sb_publishable_…`) в [supabase/config.js](./supabase/config.js). Публичный ключ также доступен в **Settings → API Keys**. |

Если настройку файлов выполняет другой человек, передайте ему только эти публичные значения. Пароль базы, ключи `sb_secret_…` и `service_role`, JSON сервисного аккаунта, OAuth Client Secret и ключ Apple `.p8` храните в соответствующих консолях.

## Запуск на Mac

Если открыта папка репозитория и в ней лежит каталог `auth-demo`, выполните в терминале:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Откройте [страницу выбора](http://localhost:8000/) или [Supabase](http://localhost:8000/auth-demo/supabase/). Для запуска кабинета Firebase откройте каталог `auth-demo/firebase` и выполните `flutter run -d chrome`. Для загрузки SDK браузеру нужен интернет. Команда останавливается сочетанием Ctrl+C.

## Адреса для входа

| Где указать | Для запуска из корня репозитория на Mac | Для стандартного адреса GitHub Pages этого репозитория |
| --- | --- | --- |
| Firebase → Authentication → Settings → Authorized domains | Добавьте `localhost` для локального теста OAuth. | Добавьте `terpilaled.github.io`. |
| Supabase → Authentication → URL Configuration → Redirect URLs | `http://localhost:8000/auth-demo/supabase/` | `https://terpilaled.github.io/reutov/auth-demo/supabase/` |

В поле **Site URL** Supabase задайте адрес страницы Supabase из таблицы для основного места запуска. Полный адрес с завершающим слешем нужен для возврата после OAuth и подтверждения почты. При включённом **Confirm email** регистрация завершается переходом по ссылке из письма. Стандартная почтовая служба Supabase отправляет письма только на адреса участников организации. Для проверки используйте такой адрес, а для писем другим пользователям подключите собственный SMTP.

## Google, GitHub и Apple

Регистрация по почте работает независимо от этих трёх способов. В каждом `config.js` массив `enabledProviders` задаёт видимые кнопки. Оставьте только настроенные провайдеры, например `["google"]`. Для одной почты укажите `[]`.

| Провайдер | Firebase → Authentication → Sign-in method | Supabase → Authentication → Sign In / Providers |
| --- | --- | --- |
| Google | Включите **Google**, выберите email поддержки и сохраните. | Создайте в Google Cloud OAuth-клиент типа **Web application**, добавьте адрес возврата Supabase в **Authorized redirect URIs** и укажите Client ID и Client Secret в настройках Google в Supabase. В тестовом режиме добавьте свой адрес в Test users, если этого требует выбранная аудитория. |
| GitHub | В GitHub → Settings → Developer settings → OAuth Apps создайте приложение с адресом возврата Firebase. Укажите Client ID и Client Secret в настройках GitHub в Firebase. | Создайте второе GitHub OAuth App с адресом возврата Supabase. Введите его Client ID и Client Secret в настройках GitHub в Supabase. |
| Apple | В Apple Developer Program настройте App ID с Sign in with Apple, Services ID для веба и ключ. Зарегистрируйте домен и адрес возврата Firebase. Включите Apple в Firebase, укажите Services ID, Team ID, Key ID и закрытый ключ в консоли. | Зарегистрируйте домен и адрес возврата Supabase в настройках веб-входа Apple. Введите Services ID и созданный для него OAuth secret в Supabase. У секрета Apple ограниченный срок действия, его нужно обновлять. |

У GitHub подключение репозитория и вход посетителей через GitHub OAuth настраиваются отдельно.

**Адрес возврата у провайдера** берите из консоли конкретного проекта. Для стандартного домена Firebase он имеет вид `https://<project-id>.firebaseapp.com/__/auth/handler`, для Supabase — `https://<project-ref>.supabase.co/auth/v1/callback`. Страницу приложения из предыдущей таблицы указывайте в настройках возврата Supabase.

Инструкции для FlutterFire: [почта и пароль](https://firebase.google.com/docs/auth/flutter/password-auth), [вход через провайдеров](https://firebase.google.com/docs/auth/flutter/federated-auth).

Инструкции для Supabase: [почта](https://supabase.com/docs/guides/auth/passwords), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [адреса возврата](https://supabase.com/docs/guides/auth/redirect-urls), [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [GitHub](https://supabase.com/docs/guides/auth/social-sign-in/auth-github), [Apple](https://supabase.com/docs/guides/auth/social-sign-in/auth-apple).

## Репозиторий и публикация сайта

Чтобы разместить код через браузер, откройте репозиторий, выберите **Add file → Upload files**, перетащите распакованную папку `auth-demo` целиком и нажмите **Commit changes**. В GitHub должны появиться пути `auth-demo/firebase/lib/main.dart` и `auth-demo/supabase/index.html`.

GitHub Actions проверяет формы входа и счётчик, собирает оба приложения Flutter для браузера и публикует сайт при обновлении ветки `main`. [Открыть главную страницу](https://terpilaled.github.io/reutov/).

## Как проверить подключение

1. Откройте одну из версий. После заполнения её настроек станут доступны поля ввода.
2. Создайте аккаунт по почте. Для Supabase перейдите по ссылке из письма, если включено подтверждение.
3. Проверьте имя и почту, обновите страницу, нажмите **Выйти** и снова войдите с тем же паролем.
4. Повторите проверку во второй версии с отдельной регистрацией. Пользователь появится в **Authentication → Users** соответствующей консоли.
5. Для каждого включённого социального провайдера нажмите его кнопку и завершите вход. Supabase возвращает на свою страницу. Firebase открывает вход во всплывающем окне.
