const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const tick = () => new Promise(resolve => setImmediate(resolve));
const root = path.resolve("auth-demo");

class Element {
  constructor() {
    this.events = {};
    this.dataset = {};
    this.hidden = false;
    this.fields = {};
    this.elements = { name: { focus() {} } };
  }
  addEventListener(type, cb) { (this.events[type] ??= []).push(cb); }
  setAttribute(name, value) { this[name] = value; }
  getAttribute(name) { return this[name]; }
  removeAttribute(name) { delete this[name]; }
  focus() { this.focused = true; }
  querySelector() { return this.fieldset; }
  reset() { this.fields = {}; }
  async fire(type) {
    for (const fn of this.events[type]) await fn({ preventDefault() {} });
    await tick();
  }
}

async function test(service, configured) {
  const keys = ["guest", "account", "account-name", "account-email", "login", "register", "register-email", "login-email", "register-password", "logout", "social", "status"];
  if (service === "supabase") keys.push("confirmation", "confirmation-email", "confirmation-title", "resend", "edit-email");
  const ids = Object.fromEntries(keys.map(k => [k, new Element()]));
  if (ids.confirmation) ids.confirmation.hidden = true;
  const forms = ["login", "register"].map(k => Object.assign(ids[k], {id:k, fieldset: Object.assign(new Element(), {disabled:true})}));
  const modes = forms.map(form => Object.assign(new Element(), {dataset: {mode:form.id}}));
  const buttons = ["google", "github", "apple"].map(provider => Object.assign(new Element(), {dataset:{provider}}));
  ids.social.querySelectorAll = () => buttons;
  const document = {
    querySelector: key => key === "fieldset" ? forms[0].fieldset : ids[key.slice(1)],
    querySelectorAll: key => key === "form" ? forms : modes
  };
  let shortDeadline = false;
  let clientFetch, finishSignup, finishProfile;
  let holdProfile = false, autoConfirm = false;
  let transportAborted = false;
  const timers = {
    setTimeout: (callback, delay) => setTimeout(callback, shortDeadline ? 25 : delay),
    clearTimeout,
    AbortSignal: {
      timeout: delay => AbortSignal.timeout(shortDeadline ? 10 : delay),
      any: signals => AbortSignal.any(signals),
    },
    fetch: (_url, {signal}) => new Promise((_, reject) => {
      signal.addEventListener("abort", () => {
        transportAborted = true;
        reject(signal.reason);
      }, {once:true});
    }),
  };
  const ctx = vm.createContext({document, ...timers, FormData: class { constructor(f){this.fields = {...f.fields};} get(k){return this.fields[k];} }, location: {href:"https://example.test/reutov/auth-demo/" + service + "/?source=test"}, URL, URLSearchParams});
  const modules = new Map(), calls = [];
  let observer, socialProvider, initialUser = {email: "initial@example.test", displayName: "Ранее", user_metadata: {name: "Ранее"}};
  initialUser.uid = "initial";
  initialUser.providerData = [];
  let activeUser = initialUser, popupError;
  const signIn = user => {
    if (user) {
      user.uid ??= "demo-user";
      user.providerData ??= [];
    }
    activeUser = user;
    observer?.(user);
  };
  const sdk = {
    initializeApp: () => ({}), getAuth: () => ({ get currentUser() {return activeUser;}, authStateReady:async()=>{} }),
    GoogleAuthProvider: class {name="google";}, GithubAuthProvider: class {name="github";}, OAuthProvider: class {name="apple";addScope(){}},
    onAuthStateChanged: (_a,cb) => {observer=cb; cb(activeUser);},
    createUserWithEmailAndPassword: async(_a,email,password) => {calls.push(["register",email,password]);const user={email};signIn(user);return {user};},
    updateProfile: async(user,{displayName}) => {
      if (holdProfile) await new Promise(resolve => {finishProfile = resolve;});
      user.displayName=displayName;
    },
    signInWithEmailAndPassword: async(_a,email,password) => {if(password==="bad") throw {code:"auth/invalid-credential"}; calls.push(["login",email,password]);signIn({email,displayName:"Анна"});},
    signInWithPopup: async(_a,p) => {
      socialProvider=p.name;
      if (popupError) throw {code:popupError};
      signIn({uid:p.name, providerData:[{providerId:p.name+".com",email:"anna@example.test",displayName:"Анна"}]});
    },
    signOut: async()=>signIn(null),
    createClient: (_url, _key, options) => {
      clientFetch = options.global.fetch;
      return {auth:{
      getSession: async()=>({data:{session: activeUser && {user:activeUser}}}),
      onAuthStateChange: cb => {observer=user=>cb("SIGNED_IN",user && {user});observer(activeUser);},
      signUp: async ({email,password,options}) => {
        calls.push(["register",email,password]);
        assert.equal(options.data.name,"Анна");
        assert.equal(options.emailRedirectTo,"https://example.test/reutov/auth-demo/supabase/");
        if (email === "outside@example.test") return {error:{code:"email_address_not_authorized"}};
        if (email === "delayed@example.test") return new Promise(resolve => {finishSignup = resolve;});
        if (email === "offline@example.test") return clientFetch("https://example.test/signup");
        if (autoConfirm) {
          signIn({email,user_metadata:options.data});
          return {data:{session:{user:activeUser}}};
        }
        return {data:{session:null}};
      },
      resend: async ({type,email,options}) => {assert.equal(type,"signup");assert.equal(email,"anna@example.test");assert.equal(options.emailRedirectTo,"https://example.test/reutov/auth-demo/supabase/");calls.push(["resend",email]);return {};},
      signInWithPassword: async({email,password})=>{if(password==="bad") return {error:{code:"invalid_credentials"}};if(password==="pending")return {error:{code:"email_not_confirmed"}};calls.push(["login",email,password]);signIn({email,user_metadata:{name:"Анна"}});return {};},
      signInWithOAuth: async({provider,options})=>{socialProvider=provider;assert.equal(options.redirectTo,"https://example.test/reutov/auth-demo/supabase/");return {};},
      signOut: async()=>{signIn(null);return {};}
    }};},
  };
  function synthetic(id, exports) {return new vm.SyntheticModule(Object.keys(exports),function(){for(const [k,v] of Object.entries(exports))this.setExport(k,v);},{context:ctx,identifier:id});}
  function moduleFor(id) {
    if(modules.has(id)) return modules.get(id);
    let mod;
    if(id.startsWith("https:")) {assert(configured);mod=synthetic(id,sdk);}
    else if(id.endsWith("config.js")) mod=synthetic(id,{
      firebaseConfig:configured ? {apiKey:"k",appId:"id",authDomain:"test",projectId:"test"} : {},
      projectUrl:configured ? "https://example.test" : "",
      publishableKey:configured ? "sb_publishable_test" : "",
      enabledProviders:["google","github","apple"]
    });
    else mod=new vm.SourceTextModule(fs.readFileSync(id,"utf8"),{identifier:id,context:ctx,importModuleDynamically:async url=>{const m=moduleFor(url);await m.link(linker);await m.evaluate();return m;}});
    modules.set(id,mod);return mod;
  }
  const linker=(spec,parent)=>moduleFor(path.resolve(path.dirname(parent.identifier),spec.split("?")[0]));
  const main=moduleFor(path.join(root,service,"main.js"));
  await main.link(linker);await main.evaluate();await tick();
  if(!configured) {
    assert.match(ids.status.textContent,new RegExp(service+"/config.js"));
    assert(forms.every(f=>f.fieldset.disabled));assert.equal(calls.length,0);return;
  }
  assert.equal(ids["account-name"].textContent,"Ранее");
  await ids.logout.fire("click");assert.equal(ids.guest.hidden,false);
  await modes[1].fire("click");assert.equal(ids.register.hidden,false);
  const credentials={email:"  anna@example.test ", password:"password", name:" Анна "};
  ids.register.fields={...credentials};await ids.register.fire("submit");
  assert.deepEqual(calls[0],["register","anna@example.test","password"]);
  if(service==="supabase") {
    assert.equal(ids.confirmation.hidden,false);
    assert.equal(ids.register.hidden,true);
    assert.equal(ids["confirmation-email"].textContent,"anna@example.test");
    assert.equal(ids["register-password"].value,"");
    assert.equal(ids["confirmation-title"].focused,true);
    await ids.resend.fire("click");
    assert.deepEqual(calls.at(-1),["resend","anna@example.test"]);
    await ids["edit-email"].fire("click");
    assert.equal(ids.confirmation.hidden,true);
    assert.equal(ids["register-email"].value,"anna@example.test");
    ids.register.fields={...credentials,email:"outside@example.test"};
    await ids.register.fire("submit");
    assert.match(ids.status.textContent,/отклонил этот адрес/);
    assert.equal(ids["register-email"].getAttribute("aria-invalid"),"true");
    await ids["register-email"].fire("input");
    assert.equal(ids["register-email"].getAttribute("aria-invalid"),undefined);
    await modes[0].fire("click");
    ids.login.fields={...credentials,password:"pending"};
    await ids.login.fire("submit");
    assert.equal(ids.confirmation.hidden,false);
    assert.equal(ids["login-email"].value,"anna@example.test");
  }
  else {assert.equal(ids["account-name"].textContent,"Анна");await ids.logout.fire("click");}
  await modes[0].fire("click");
  ids.login.fields={...credentials,password:"bad"};await ids.login.fire("submit");assert.match(ids.status.textContent,/Проверьте почту и пароль/);
  ids.login.fields={...credentials};await ids.login.fire("submit");assert.equal(ids["account-name"].textContent,"Анна");assert.equal(ids["account-email"].textContent,"anna@example.test");
  await ids.logout.fire("click");assert.equal(ids.account.hidden,true);
  if (service === "supabase") {
    await modes[1].fire("click");
    shortDeadline = true;
    ids.register.fields = {...credentials, email:"delayed@example.test"};
    const before = calls.length;
    await ids.register.fire("submit");
    await ids.register.fire("submit");
    assert.equal(calls.length, before + 1, "Double submit must send one request");
    assert.equal(ids.register.fieldset.disabled, true);
    await new Promise(resolve => setTimeout(resolve, 45));
    assert.match(ids.status.textContent, /Ответ о регистрации не получен/);
    assert.equal(ids.register.fieldset.disabled, false);
    assert.equal(ids.register.fields.email, "delayed@example.test");
    ids.register.fields = {...credentials, email:"offline@example.test"};
    await ids.register.fire("submit");
    await new Promise(resolve => setTimeout(resolve, 45));
    assert.equal(transportAborted, true, "The stalled fetch must actually be aborted");
    assert.equal(ids.register.fieldset.disabled, false);
    autoConfirm = true;
    shortDeadline = false;
    ids.register.fields = {...credentials};
    await ids.register.fire("submit");
    assert.equal(ids.account.hidden, false);
    assert.equal(ids.confirmation.hidden, true);
    assert.equal(ids.status.textContent, "Аккаунт создан.");
    finishSignup({data:{session:null}});
    await tick();
    assert.equal(ids.confirmation.hidden, true);
    assert.equal(ids.status.textContent, "Аккаунт создан.");
    await ids.logout.fire("click");
  }
  if (service === "firebase") {
    await modes[1].fire("click");
    holdProfile = true;
    ids.register.fields = {...credentials};
    await ids.register.fire("submit");
    assert.equal(ids.account.hidden,true,"The profile must stay hidden until the name is saved");
    finishProfile();
    await tick();
    assert.equal(ids["account-name"].textContent,"Анна");
    await ids.logout.fire("click");
    popupError = "auth/popup-closed-by-user";
    await buttons[1].fire("click");
    assert.equal(ids.account.hidden,true);
    assert.match(ids.status.textContent,/Окно входа закрыто/);
    popupError = null;
    for (const button of [buttons[0], buttons[1], buttons[1]]) {
      await button.fire("click");
      assert.equal(activeUser.uid,button.dataset.provider);
      assert.equal(ids.account.hidden,false);
      assert.equal(ids["account-email"].textContent,"anna@example.test");
      assert.equal(ids["account-name"].textContent,"Анна");
      assert.equal(ids.status.textContent,"Вход выполнен.");
      await ids.logout.fire("click");
      assert.equal(activeUser,null);
      assert.equal(ids.guest.hidden,false);
    }
  }
  for(const button of buttons){await button.fire("click");assert.equal(socialProvider,button.dataset.provider);}
}
(async()=>{for(const service of ["firebase","supabase"])for(const configured of [false,true]){await test(service,configured);console.log(service,configured?"SDK flow (stubbed) passed":"setup state passed");}})().catch(e=>{console.error(e);process.exitCode=1;});
