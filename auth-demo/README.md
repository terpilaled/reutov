# Firebase, Supabase и Flutter

В Firebase-версии доступны регистрация по почте и вход через Google и GitHub. [Открыть страницу Firebase](https://terpilaled.github.io/reutov/auth-demo/firebase/).

В проекте Supabase `reutov-auth` регистрация по почте и паролю сразу открывает кабинет. В настройках **Authentication → Sign In / Providers → User Signups** выключен **Confirm email**. [Открыть страницу Supabase](https://terpilaled.github.io/reutov/auth-demo/supabase/).

[Открыть стандартный счётчик Flutter](https://terpilaled.github.io/reutov/auth-demo/flutter/). Кнопка **+** увеличивает значение на один. После перезагрузки счётчик начинается с нуля. Для запуска из исходников откройте каталог `auth-demo/flutter` и выполните `flutter run -d chrome`.

Две русскоязычные версии страницы регистрации и входа для репозитория `terpilaled/reutov`. Пользователь выбирает сервис, регистрируется по имени, почте и паролю или входит через подключённого провайдера. После входа видны имя, почта и кнопка выхода. Сессия восстанавливается после обновления страницы. У каждого сервиса свои аккаунты.

## Что нужно от владельца

| Сервис | Что сделать в консоли | Что скопировать в проект |
| --- | --- | --- |
| [Firebase Console](https://console.firebase.google.com/) | Создайте проект, добавьте веб-приложение кнопкой **Web** (`</>`). Откройте **Authentication → Get started → Sign-in method** и включите **Email/Password**. | В **Project settings → General → Your apps → SDK setup and configuration → Config** скопируйте объект `firebaseConfig` в [firebase/config.js](./firebase/config.js). |
| [Supabase Dashboard](https://supabase.com/dashboard) | Создайте проект через **New project**. Укажите пароль базы в консоли. В **Authentication → Sign In / Providers → Email** проверьте, что вход по почте и регистрация пользователей разрешены. | В окне **Connect** скопируйте **Project URL** и **Publishable key** (`sb_publishable_…`) в [supabase/config.js](./supabase/config.js). Публичный ключ также доступен в **Settings → API Keys**. |

Если настройку файлов выполняет другой человек, передайте ему только эти публичные значения. Пароль базы, ключи `sb_secret_…` и `service_role`, JSON сервисного аккаунта, OAuth Client Secret и ключ Apple `.p8` храните в соответствующих консолях.

## Запуск на Mac

Если открыта папка репозитория и в ней лежит каталог `auth-demo`, выполните в терминале:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Откройте [страницу выбора](http://localhost:8000/auth-demo/), [Firebase](http://localhost:8000/auth-demo/firebase/) или [Supabase](http://localhost:8000/auth-demo/supabase/). Для загрузки SDK браузеру нужен интернет. Команда останавливается сочетанием Ctrl+C.

Если запускаете сервер изнутри папки `auth-demo`, откройте [главную](http://localhost:8000/) и используйте для Supabase адрес `http://localhost:8000/supabase/` вместо варианта с `auth-demo/`.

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

Инструкции для Firebase: [почта](https://firebase.google.com/docs/auth/web/password-auth), [Google](https://firebase.google.com/docs/auth/web/google-signin), [GitHub](https://firebase.google.com/docs/auth/web/github-auth), [Apple](https://firebase.google.com/docs/auth/web/apple).

Инструкции для Supabase: [почта](https://supabase.com/docs/guides/auth/passwords), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [адреса возврата](https://supabase.com/docs/guides/auth/redirect-urls), [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [GitHub](https://supabase.com/docs/guides/auth/social-sign-in/auth-github), [Apple](https://supabase.com/docs/guides/auth/social-sign-in/auth-apple).

## Репозиторий и публикация сайта

Чтобы разместить код через браузер, откройте репозиторий, выберите **Add file → Upload files**, перетащите распакованную папку `auth-demo` целиком и нажмите **Commit changes**. В GitHub должны появиться пути `auth-demo/firebase/index.html` и `auth-demo/supabase/index.html`.

GitHub Actions проверяет счётчик, собирает его для браузера и публикует сайт при обновлении ветки `main`. [Открыть страницу выбора сервиса](https://terpilaled.github.io/reutov/auth-demo/).

## Как проверить подключение

1. Откройте одну из версий. После заполнения её настроек станут доступны поля ввода.
2. Создайте аккаунт по почте. Для Supabase перейдите по ссылке из письма, если включено подтверждение.
3. Проверьте имя и почту, обновите страницу, нажмите **Выйти** и снова войдите с тем же паролем.
4. Повторите проверку во второй версии с отдельной регистрацией. Пользователь появится в **Authentication → Users** соответствующей консоли.
5. Для каждого включённого социального провайдера нажмите его кнопку и завершите вход. Supabase возвращает на свою страницу. Firebase открывает вход во всплывающем окне.
