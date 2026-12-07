const status = document.querySelector("#status");
const guest = document.querySelector("#guest");
const account = document.querySelector("#account");
const forms = [...document.querySelectorAll("form")];
const modes = [...document.querySelectorAll("[data-mode]")];
const social = document.querySelector("#social");
const providers = [...social.querySelectorAll("[data-provider]")];
const logout = document.querySelector("#logout");
const linkGithub = document.querySelector("#link-github");

function report(message = "", kind = "info") {
  status.textContent = message;
  status.dataset.kind = kind;
}

function showAccount(user) {
  guest.hidden = Boolean(user);
  account.hidden = !user;
  document.querySelector("#account-name").textContent = user?.name || (user ? "Вы вошли" : "");
  document.querySelector("#account-email").textContent = user?.email || "";
  if (linkGithub) linkGithub.hidden = !user?.canLinkGithub;
  if (user) forms.forEach(form => form.reset());
}

function lock(locked) {
  for (const form of forms) form.querySelector("fieldset").disabled = locked;
  for (const button of providers) button.disabled = locked;
  for (const button of modes) button.disabled = locked;
  logout.disabled = locked;
  if (linkGithub) linkGithub.disabled = locked;
}

for (const button of modes) {
  button.addEventListener("click", () => {
    for (const mode of modes) mode.setAttribute("aria-pressed", String(mode === button));
    for (const form of forms) form.hidden = form.id !== button.dataset.mode;
    if (!document.querySelector("fieldset").disabled) report();
  });
}

const messages = {
  "auth/invalid-credential": "Проверьте почту и пароль.",
  invalid_credentials: "Проверьте почту и пароль.",
  "auth/email-already-in-use": "Этот адрес уже зарегистрирован. Попробуйте войти.",
  user_already_exists: "Этот адрес уже зарегистрирован. Попробуйте войти.",
  "auth/unauthorized-domain": "Добавьте домен этой страницы в Authorized domains проекта Firebase.",
  "auth/popup-blocked": "Разрешите всплывающие окна для этой страницы и повторите вход.",
  "auth/popup-closed-by-user": "Окно входа закрыто. Можно попробовать ещё раз.",
  "auth/operation-not-allowed": "Включите этот способ входа в настройках Firebase Authentication.",
  "auth/account-exists-with-different-credential": "У этого адреса уже есть аккаунт. Войдите тем способом, которым пользовались раньше.",
  "auth/credential-already-in-use": "Этот способ входа уже привязан к другому аккаунту.",
  "auth/requires-recent-login": "Войдите в аккаунт заново и повторите привязку.",
  email_not_confirmed: "Подтвердите почту по ссылке из письма и повторите вход.",
  email_address_not_authorized: "Отправка писем на этот адрес недоступна. Владельцу сайта нужно подключить почтовый сервис в Supabase.",
  over_email_send_rate_limit: "Достигнут лимит отправки писем. Проверьте уже полученные письма или попробуйте позже.",
};
export function showError(error) {
  report(messages[error?.code] || error?.message || "Не удалось выполнить запрос. Попробуйте ещё раз.", "error");
}

// connect() загружает SDK только после проверки настроек проекта.
export async function start({ configured, setupHint, enabledProviders, connect }) {
  for (const button of providers) button.hidden = !enabledProviders.includes(button.dataset.provider);
  social.hidden = providers.every(button => button.hidden);
  for (const form of forms) form.addEventListener("submit", event => event.preventDefault());
  if (!configured) {
    report(setupHint);
    return;
  }

  report("Подключаемся…");
  try {
    const auth = await connect();
    let busy = false;
    async function perform(action) {
      if (busy) return;
      busy = true;
      lock(true);
      report("Подождите…");
      try {
        report(await action());
      } catch (error) {
        showError(error);
      } finally {
        busy = false;
        lock(false);
      }
    }

    for (const form of forms) {
      form.addEventListener("submit", () => {
        const fields = new FormData(form);
        const email = fields.get("email").trim();
        const password = fields.get("password");
        if (form.id === "register") {
          const name = fields.get("name").trim();
          if (!name) {
            report("Введите имя.", "error");
            form.elements.name.focus();
            return;
          }
          perform(async () => {
            const result = await auth.register({ name, email, password });
            form.reset();
            return result;
          });
        } else {
          perform(() => auth.login(email, password));
        }
      });
    }
    for (const button of providers) {
      button.addEventListener("click", () => perform(() => auth.oauth(button.dataset.provider)));
    }
    logout.addEventListener("click", () => perform(auth.logout));
    linkGithub?.addEventListener("click", () => perform(auth.linkGithub));
    report();
    await auth.observe(showAccount);
    lock(false);
    if (auth.returnError) showError(auth.returnError);
  } catch (error) {
    showError(error);
  }
}
