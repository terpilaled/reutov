import { start } from "../assets/auth.js";
import { enabledProviders, firebaseConfig } from "./config.js";

async function connect() {
  const [{ initializeApp }, sdk] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js"),
  ]);
  const auth = sdk.getAuth(initializeApp(firebaseConfig));
  auth.languageCode = "ru";
  const providers = {
    google: new sdk.GoogleAuthProvider(),
    github: new sdk.GithubAuthProvider(),
    apple: new sdk.OAuthProvider("apple.com"),
  };
  providers.apple.addScope("email");
  providers.apple.addScope("name");

  let render;
  const profile = user => user && ({
    name: user.displayName,
    email: user.email,
    canLinkGithub: enabledProviders.includes("github") &&
      !user.providerData.some(provider => provider.providerId === "github.com"),
  });
  return {
    async observe(callback) {
      render = callback;
      await auth.authStateReady();
      callback(profile(auth.currentUser));
      sdk.onAuthStateChanged(auth, user => callback(profile(user)));
    },
    async register({ name, email, password }) {
      const { user } = await sdk.createUserWithEmailAndPassword(auth, email, password);
      try {
        await sdk.updateProfile(user, { displayName: name });
      } catch {
        return "Аккаунт создан. Сохранить имя в профиле не удалось.";
      }
      render(profile(user));
      return "Аккаунт создан.";
    },
    async login(email, password) {
      await sdk.signInWithEmailAndPassword(auth, email, password);
      return "Вход выполнен.";
    },
    async oauth(provider) {
      try {
        await sdk.signInWithPopup(auth, providers[provider]);
      } catch (error) {
        if (provider === "github" && error.code === "auth/account-exists-with-different-credential") {
          throw new Error("Почта GitHub уже используется в этом кабинете. Войдите как раньше — через Google или по паролю. Затем нажмите «Привязать GitHub» в профиле.");
        }
        throw error;
      }
      return "Вход выполнен.";
    },
    async linkGithub() {
      const user = auth.currentUser;
      if (!user) throw new Error("Войдите в аккаунт и повторите привязку.");
      try {
        await sdk.linkWithPopup(user, providers.github);
      } catch (error) {
        if (error.code !== "auth/provider-already-linked") throw error;
        await sdk.reload(user);
      }
      if (auth.currentUser?.uid !== user.uid) return "";
      render(profile(user));
      return "GitHub привязан. Теперь через него можно входить в этот кабинет.";
    },
    async logout() {
      await sdk.signOut(auth);
      return "Вы вышли из аккаунта.";
    },
  };
}

start({
  configured: ["apiKey", "authDomain", "projectId", "appId"].every(key => firebaseConfig[key]),
  setupHint: "Для подключения заполните firebase/config.js настройками своего веб-приложения Firebase.",
  enabledProviders,
  connect,
});
