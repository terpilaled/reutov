const status = document.querySelector("#status");
const guest = document.querySelector("#guest");
const account = document.querySelector("#account");
const forms = [...document.querySelectorAll("form")];
const modes = [...document.querySelectorAll("[data-mode]")];
const social = document.querySelector("#social");
const providers = [...social.querySelectorAll("[data-provider]")];
const logout = document.querySelector("#logout");
const confirmation = document.querySelector("#confirmation");
const resend = document.querySelector("#resend");
const editEmail = document.querySelector("#edit-email");
const signupEmail = document.querySelector("#register-email");

function selectMode(id) {
  for (const mode of modes) mode.setAttribute("aria-pressed", String(mode.dataset.mode === id));
  for (const form of forms) form.hidden = form.id !== id;
  if (confirmation) confirmation.hidden = true;
  social.hidden = providers.every(button => button.hidden);
}

function requestConfirmation(email) {
  selectMode("register");
  document.querySelector("#register").hidden = true;
  document.querySelector("#register-password").value = "";
  document.querySelector("#confirmation-email").textContent = email;
  document.querySelector("#register-email").value = email;
  document.querySelector("#login-email").value = email;
  social.hidden = true;
  confirmation.hidden = false;
  document.querySelector("#confirmation-title").focus();
}

function report(message = "", kind = "info") {
  status.textContent = message;
  status.dataset.kind = kind;
}

function showAccount(user) {
  if (user && !guest.hidden && status.dataset.kind === "error") report();
  guest.hidden = Boolean(user);
  account.hidden = !user;
  document.querySelector("#account-name").textContent = user?.name || (user ? "Вы вошли" : "");
  document.querySelector("#account-email").textContent = user?.email || "";
  if (user) {
    if (confirmation && !confirmation.hidden) {
      selectMode("login");
      report();
    }
    forms.forEach(form => form.reset());
  }
}

function lock(locked) {
  for (const form of forms) form.querySelector("fieldset").disabled = locked;
  for (const button of providers) button.disabled = locked;
  for (const button of modes) button.disabled = locked;
  logout.disabled = locked;
  if (resend) resend.disabled = locked;
  if (editEmail) editEmail.disabled = locked;
}

for (const button of modes) {
  button.addEventListener("click", () => {
    selectMode(button.dataset.mode);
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
  email_not_confirmed: "Подтвердите почту по ссылке из письма и повторите вход.",
  email_address_not_authorized: "Почтовый сервис проекта отклонил этот адрес.",
  over_request_rate_limit: "Слишком много запросов. Подождите немного и попробуйте снова.",
  over_email_send_rate_limit: "Достигнут лимит отправки писем. Проверьте уже полученные письма или попробуйте позже.",
};
export function showError(error) {
  if (error?.code === "email_address_not_authorized" && !document.querySelector("#register").hidden) {
    signupEmail.setAttribute("aria-invalid", "true");
  }
  const networkError = error?.name === "AuthRetryableFetchError" && !error.status;
  report(messages[error?.code] || (networkError && "Нет ответа от Supabase. Проверьте соединение и попробуйте снова.") || error?.message || "Не удалось выполнить запрос. Попробуйте ещё раз.", "error");
}

signupEmail?.addEventListener("input", () => {
  if (signupEmail.getAttribute("aria-invalid") === "true") {
    signupEmail.removeAttribute("aria-invalid");
    report();
  }
});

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
        const result = await action();
        if (result?.confirmationEmail) {
          requestConfirmation(result.confirmationEmail);
          report();
        } else {
          report(result);
        }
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
            if (!result?.confirmationEmail) form.reset();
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
    resend?.addEventListener("click", () => {
      const email = document.querySelector("#confirmation-email").textContent;
      perform(() => auth.resendConfirmation(email));
    });
    editEmail?.addEventListener("click", () => {
      selectMode("register");
      report();
      document.querySelector("#register-email").focus();
    });
    report();
    await auth.observe(showAccount);
    lock(false);
    if (auth.returnError) showError(auth.returnError);
  } catch (error) {
    showError(error);
  }
}
