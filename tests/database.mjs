import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const project = 'demo-reutov';
function emulator(name) {
  const host = process.env[name];
  assert.match(host ?? '', /^127\.0\.0\.1:\d+$/, 'Use firebase emulators:exec');
  return 'http://' + host;
}
const auth = emulator('FIREBASE_AUTH_EMULATOR_HOST');
const db = emulator('FIREBASE_DATABASE_EMULATOR_HOST');
const store = emulator('FIRESTORE_EMULATOR_HOST');
async function signUp() {
  const response = await fetch(auth + '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({email: randomUUID() + '@example.org', password: randomUUID(), returnSecureToken: true}),
  });
  assert.equal(response.status, 200);
  const user = await response.json();
  assert.ok(user.localId && user.idToken);
  return user;
}
const [owner, other] = await Promise.all([signUp(), signUp()]);
const path = '/demoNotes/' + owner.localId;

function realtime(user, data) {
  const url = new URL(db + path + '.json');
  url.searchParams.set('ns', project + '-default-rtdb');
  if (user) url.searchParams.set('auth', user.idToken);
  return fetch(url, {method: data ? 'PUT' : 'GET', body: JSON.stringify(data)});
}
function firestore(user, data) {
  const headers = { 'Content-Type': 'application/json' };
  if (user) headers.Authorization = 'Bearer ' + user.idToken;
  const url = store + '/v1/projects/' + project + '/databases/(default)/documents' + path;
  const fields = data && Object.fromEntries(Object.entries(data).map(([k, v]) =>
    [k, typeof v === 'string' ? {stringValue: v} : {integerValue: v}]));
  return fetch(url, {headers, method: data ? 'PATCH' : 'GET', body: fields && JSON.stringify({fields})});
}
async function denied(request) {
  const result = await request;
  assert.ok([401, 403].includes(result.status), 'Expected access denial, got ' + result.status);
}
for (const send of [realtime, firestore]) {
  const checkRead = async expected => {
    const result = await send(owner);
    assert.equal(result.status, 200);
    const data = await result.json();
    assert.equal(send === realtime ? data.text : data.fields.text.stringValue, expected);
  };
  for (const text of ['Первая запись', 'Обновление']) {
    assert.equal((await send(owner, {text})).status, 200);
    await checkRead(text);
  }
  for (const user of [other, null]) {
    await denied(send(user));
    await denied(send(user, {text: 'Запрещено'}));
  }
  for (const invalid of [{text: ''}, {text: 'x'.repeat(501)}, {text: 42}, {text: 'x', extra: 'x'}]) {
    await denied(send(owner, invalid));
  }
  await checkRead('Обновление');
  console.log(send.name, 'passed owner read/write, isolation and validation checks');
}
