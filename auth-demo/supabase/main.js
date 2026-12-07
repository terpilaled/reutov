import { start } from "../assets/auth.js?v=3";
import { enabledProviders, projectUrl, publishableKey } from "./config.js";

const timeoutMs = 15000;
const slowService = "Supabase долго не отвечает. Проверьте соединение и попробуйте снова.";
const slowSignup = "Ответ о регистрации не получен. Попробуйте войти с указанной почтой и паролем: аккаунт уже мог быть создан.";

async function withDeadline(promise, message = slowService) {
  let timer;
  try {
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), timeoutMs);
    });
    return await Promise.race([promise, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

function fetchWithDeadline(input, options = {}) {
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  return fetch(input, { ...options, signal });
}

async function connect() {
  const { createClient } = await withDeadline(import("https://esm.sh/@supabase/supabase-js@2.106.2?bundle"),
    "Не удалось загрузить Supabase. Проверьте соединение и обновите страницу.");
  const url = new URL(location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const returnError = fragment.get("error_description") || url.searchParams.get("error_description");
  const returnCode = fragment.get("error_code") || url.searchParams.get("error_code");
  const redirectTo = new URL("./", location.href).href;
  const { auth } = createClient(projectUrl, publishableKey, { global: { fetch: fetchWithDeadline } });

  return {
    returnError: returnCode === "otp_expired"
      ? new Error("Ссылка истекла или уже использована. Введите почту и пароль во вкладке «Вход». Если адрес ещё не подтверждён, вы сможете запросить новое письмо.")
      : returnError && new Error(returnError),
    async observe(callback) {
      const { error } = await withDeadline(auth.getSession(), "Не удалось восстановить сессию. Проверьте соединение и обновите страницу.");
      if (error) throw error;
      auth.onAuthStateChange((_event, session) => {
        const user = session?.user;
        callback(user && {
          name: user.user_metadata?.name || user.user_metadata?.full_name,
          email: user.email,
        });
      });
    },
    async register({ name, email, password }) {
      const { data, error } = await withDeadline(auth.signUp({
        email, password, options: { data: { name }, emailRedirectTo: redirectTo },
      }), slowSignup);
      if (error?.name === "AuthRetryableFetchError" && !error.status) throw new Error(slowSignup);
      if (error) throw error;
      if (data.session) return "Аккаунт создан.";
      return { confirmationEmail: email };
    },
    async resendConfirmation(email) {
      const { error } = await withDeadline(auth.resend({ type: "signup", email, options: { emailRedirectTo: redirectTo } }));
      if (error) throw error;
      return "Запрос принят. Проверьте входящие и папку «Спам».";
    },
    async login(email, password) {
      const { error } = await withDeadline(auth.signInWithPassword({ email, password }));
      if (error?.code === "email_not_confirmed") return { confirmationEmail: email };
      if (error) throw error;
      return "Вход выполнен.";
    },
    async oauth(provider) {
      const { error } = await withDeadline(auth.signInWithOAuth({ provider, options: { redirectTo } }));
      if (error) throw error;
      return "Переходим к сервису входа…";
    },
    async logout() {
      const { error } = await withDeadline(auth.signOut({ scope: "local" }));
      if (error) throw error;
      return "Вы вышли из аккаунта.";
    },
  };
}

start({
  configured: Boolean(projectUrl && publishableKey.startsWith("sb_publishable_")),
  setupHint: "Для подключения укажите Project URL и Publishable key своего проекта в supabase/config.js.",
  enabledProviders,
  connect,
});
