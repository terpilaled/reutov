const { chromium } = require('playwright-core');
const { randomUUID, randomBytes } = require('node:crypto');
const assert = require('node:assert/strict');

const root = 'https://terpilaled.github.io/reutov/';
const email = 'reutov-ci-' + randomUUID() + '@example.org';
const password = randomBytes(28).toString('base64url') + 'a9!';
const apiKey = 'AIzaSyApVaMmWuYaQCYE3rLa0ywnpYlXkEeCT7E';
async function identity(action, body) {
  const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:' + action + '?key=' + apiKey, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });
  const result = await response.json();
  if (!response.ok) throw new Error('Test account cleanup: ' + result.error.message);
  return result;
}
async function test() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true,
    args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--force-renderer-accessibility'] });
  const page = await browser.newPage({ viewport: {width: 1100, height: 900}, locale: 'ru-RU' });
  page.setDefaultTimeout(20000);
  const button = name => page.getByRole('button', {name, exact:true}).or(page.getByRole('radio',{name,exact:true})).first();
  async function enableSemantics(landmark) {
    const enable = page.getByRole('button', {name:'Enable accessibility'});
    await enable.or(landmark).first().waitFor({state:'attached',timeout:45000});
    if (await enable.count()) await enable.dispatchEvent('click');
    await landmark.waitFor({state:'visible', timeout:45000});
  }
  async function waitForAnnouncement(text) {
    const deadline=Date.now()+15000;
    while (Date.now()<deadline) {
      if ((await page.locator('body').ariaSnapshot()).includes(text)) return;
      await new Promise(resolve=>setTimeout(resolve,200));
    }
    throw new Error('Missing announcement: '+text);
  }
  async function input(label, value) {
    const field = page.getByRole('textbox', {name:label}).first();
    for (let attempt=0;attempt<2;attempt++) {
      await field.click();
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const active=page.locator('input:focus,textarea:focus');
      await active.waitFor({state:'attached',timeout:4000});
      await active.press('ControlOrMeta+A');
      await page.keyboard.type(value,{delay:18});
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      if (await active.inputValue()===value) return;
    }
    throw new Error('Value did not reach the ' + label + ' field');
  }
  let created = false;
  page.on('response', r => {
    if (r.url().startsWith('https://identitytoolkit.googleapis.com/v1/accounts:signUp?') && r.ok()) created = true;
  });
  try {
    await page.goto(root);
    assert.equal(await page.getByRole('navigation').getByRole('link').count(), 3);
    await page.getByRole('navigation').getByRole('link',{name:/Firebase/}).click();
    await enableSemantics(button('Регистрация'));
    assert.equal(await page.locator('flutter-view').count(),1);
    console.log('Published home and Flutter Firebase form passed');
    await button('Регистрация').click();
    await input('Имя','Проверка Flutter');
    await input('Электронная почта',email);
    await input('Пароль',password);
    await button('Создать аккаунт').click();
    await button('Выйти').waitFor();
    assert.match(await page.locator('body').ariaSnapshot(), /Проверка Flutter/);
    console.log('Live Firebase signup and saved display name passed');
    const session = await identity('signInWithPassword', { email, password, returnSecureToken:true });
    assert.ok(session.localId && session.idToken);
    const uid = session.localId;
    console.log('Temporary note path demoNotes/' + uid);
    const rtdb = 'https://reutov-5b4e6-default-rtdb.europe-west1.firebasedatabase.app/demoNotes/' + uid + '.json';
    const fs = 'https://firestore.googleapis.com/v1/projects/reutov-5b4e6/databases/(default)/documents/demoNotes/' + uid;
    async function readBack(realtime, expected) {
      const url = realtime ? rtdb + '?auth=' + encodeURIComponent(session.idToken) : fs;
      const headers = realtime ? {} : {Authorization: 'Bearer ' + session.idToken};
      for (let retry=0;retry<8;retry++) {
        const response = await fetch(url,{headers,signal:AbortSignal.timeout(10000)});
        if (response.ok) {
          const doc = await response.json();
          if ((realtime ? doc?.text : doc?.fields?.text?.stringValue) === expected) return;
        }
        await new Promise(resolve=>setTimeout(resolve,500));
      }
      throw new Error('Backend did not confirm the expected note in ' + (realtime ? 'Realtime Database' : 'Cloud Firestore'));
    }
    await button('Мои заметки').click();
    for (const [label, text] of [['Realtime Database','check realtime'],['Cloud Firestore','check firestore']]) {
      const realtime = label === 'Realtime Database';
      if (!realtime) await button(label).click();
      await waitForAnnouncement('Здесь пока нет заметки.');
      await input('Новый текст', text);
      await button('Сохранить').click();
      await readBack(realtime, text);
      const guest = await fetch(realtime ? rtdb : fs, {signal:AbortSignal.timeout(10000)});
      assert.ok([401,403].includes(guest.status));
      console.log(label + ' verified server read after Flutter write and denial of guest access');
      const changed = text + ' updated';
      const result = await fetch(realtime ? rtdb + '?auth=' + encodeURIComponent(session.idToken) : fs, {
        method:realtime?'PUT':'PATCH',
        headers:{'Content-Type':'application/json',...(realtime ? {} : {Authorization:'Bearer ' + session.idToken})},
        body: JSON.stringify(realtime ? {text:changed} : {fields:{text:{stringValue:changed}}}),
        signal:AbortSignal.timeout(15000)
      });
      assert.ok(result.ok);
      await waitForAnnouncement(changed);
      console.log(label + ' delivered the server update to the live Flutter screen');
    }
    await button('Realtime Database').click();
    await waitForAnnouncement('check realtime updated');
    await page.getByRole('button',{name:/Назад|Back/i}).first().click();
    await button('Выйти').waitFor();
    console.log('Separate documents and Navigator back passed');
    await page.reload();
    await enableSemantics(button('Выйти'));
    assert.match(await page.locator('body').ariaSnapshot(), /Проверка Flutter/);
    await button('Выйти').click();
    await input('Электронная почта',email);
    await input('Пароль',password+'wrong');
    await button('Войти').click();
    await waitForAnnouncement('Проверьте почту и пароль.');
    await input('Пароль',password);
    await button('Войти').click();
    await button('Выйти').waitFor();
    await button('Выйти').click();
    console.log('Live session restore, invalid password, repeat login and logout passed');
    for (const [label, domain] of [['Google','accounts.google.com'],['GitHub','github.com']]) {
      const popupPromise=page.waitForEvent('popup',{timeout:15000});
      await button(label).click();
      const popup=await popupPromise;
      await popup.waitForURL(u=>u.hostname===domain,{timeout:35000,waitUntil:'commit'});
      await popup.close();
      await button('Войти').waitFor();
      console.log(label + ' OAuth reached its provider');
    }
    await button('Выбор приложения').click();
    await page.waitForURL(root);
    await page.getByRole('link',{name:/Flutter · Счётчик/}).click();
    const plus=page.getByRole('button',{name:/Increment/});
    await enableSemantics(plus);
    await plus.click(); await plus.click();
    await page.getByText('2',{exact:true}).waitFor();
    await page.goto(root + 'auth-demo/');
    await page.waitForURL(root);
    await page.getByRole('link',{name:/Supabase/}).click();
    await button('Регистрация').click();
    await page.getByText('Кабинет откроется сразу после регистрации.').waitFor();
    console.log('Home navigation, Flutter counter, old menu URL and Supabase passed');
  } catch (error) {
    const snapshot=await page.locator('body').ariaSnapshot({timeout:2000}).catch(()=>'');
    console.error(snapshot.replaceAll(password,'[test password]').replaceAll(email,'[test email]').slice(0,2000));
    throw error;
  } finally {
    await browser.close();
    if (created) {
      const session=await identity('signInWithPassword',{email,password,returnSecureToken:true});
      await identity('delete',{idToken:session.idToken});
      console.log('Removed the account created by this run');
    }
  }
}
test().catch(error=>{console.error(String(error).replaceAll(password,'[test password]').replaceAll(email,'[test email]'));process.exitCode=1;});
