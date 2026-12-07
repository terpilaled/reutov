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
  let savingProfile = false;
  const profile = user => user && ({
    name: user.displayName || user.providerData.find(provider => provider.displayName)?.displayName,
    email: user.email || user.providerData.find(provider => provider.email)?.email,
  });
  return {
    async observe(callback) {
      render = callback;
      await auth.authStateReady();
      callback(profile(auth.currentUser));
      sdk.onAuthStateChanged(auth, user => {
        if (!savingProfile) callback(profile(user));
      });
    },
    async register({ name, email, password }) {
      savingProfile = true;
      try {
        const { user } = await sdk.createUserWithEmailAndPassword(auth, email, password);
        try {
          await sdk.updateProfile(user, { displayName: name });
        } catch {
          return "Аккаунт создан. Сохранить имя в профиле не удалось.";
        }
        return "Аккаунт создан.";
      } finally {
        savingProfile = false;
        render(profile(auth.currentUser));
      }
    },
    async login(email, password) {
      await sdk.signInWithEmailAndPassword(auth, email, password);
      return "Вход выполнен.";
    },
    async oauth(provider) {
      await sdk.signInWithPopup(auth, providers[provider]);
      return "Вход выполнен.";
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
