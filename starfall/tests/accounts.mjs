// Offline contract tests: no live Firebase accounts or credentials are created.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
const raw=await readFile(new URL('../cloud-account.js',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const apps=[{name:'[DEFAULT]'}],states=new Map(),users=new Map(),docs=new Map();
let next=1,failProfile=false;
function state(app){if(!states.has(app.name))states.set(app.name,{currentUser:null,authStateReady:async()=>{}});return states.get(app.name)}
const root=state(apps[0]);root.currentUser={uid:'nexacraft-existing',email:'user-test@accounts.nexacraft.invalid'};
const sdk={
 app:{getApps:()=>apps,initializeApp:(config,name)=>{assert.equal(name,'starfall');const a={name};apps.push(a);return a}},
 auth:{getAuth:state,browserLocalPersistence:'local',setPersistence:async(a)=>{assert.notEqual(a,root)},
 createUserWithEmailAndPassword:async(a,email,password)=>{assert(email.endsWith('@accounts.starfall.invalid'));if(users.has(email))throw {code:'auth/email-already-in-use'};const user={uid:'starfall-'+next++,email};users.set(email,{user,password});a.currentUser=user;return {user}},
 signInWithEmailAndPassword:async(a,email,password)=>{const row=users.get(email);if(!row||row.password!==password)throw {code:'auth/invalid-credential'};a.currentUser=row.user;return {user:row.user}},
 signOut:async a=>{assert.notEqual(a,root);a.currentUser=null}},
 fs:{getFirestore:app=>({app}),doc:(db,...path)=>{assert.equal(db.app.name,'starfall');return path.join('/')},
 setDoc:async(path,data)=>{if(failProfile){failProfile=false;throw Error('offline')}docs.set(path,data)},getDoc:async path=>({exists:()=>docs.has(path),data:()=>docs.get(path)})}
};
const source=raw.replace(/^import .*;\n/m,'').replaceAll('export ','')
 .replace(/import\('https:\/\/www.gstatic.com\/firebasejs\/'.*?'\/firebase-(app|auth|firestore).js'\)/g,(_,kind)=>'Promise.resolve(sdk.'+(kind==='firestore'?'fs':kind)+')');
const AsyncFunction=Object.getPrototypeOf(async()=>{}).constructor;
const config={enabled:true,apiKey:'mock',authDomain:'mock',projectId:'mock',appId:'mock'};
const adapter=await new AsyncFunction('sdk','firebaseConfig','location','crypto',source+';return {cloudRegister,cloudLogin,cloudSignOut,cloudRestore,cloudDatabase};')(sdk,config,{search:''},webcrypto);
await Promise.all([adapter.cloudDatabase(),adapter.cloudDatabase()]);assert.equal(apps.filter(a=>a.name==='starfall').length,1);
const pilot=await adapter.cloudRegister('Pilot','mock-password');
assert.notEqual(pilot.uid,root.currentUser.uid);assert.equal((await adapter.cloudDatabase()).app.name,'starfall');
await adapter.cloudSignOut();assert.equal(root.currentUser.uid,'nexacraft-existing');
assert.equal((await adapter.cloudLogin(' ＰＩＬＯＴ ','mock-password')).uid,pilot.uid);
await assert.rejects(adapter.cloudLogin('Pilot','wrong'),/違います/);
assert.equal((await adapter.cloudRestore()).uid,pilot.uid);
await assert.rejects(adapter.cloudRegister('Pilot','mock-password'),/すでに登録/);
failProfile=true;await assert.rejects(adapter.cloudRegister('Recovered','mock-password'));
const repaired=await adapter.cloudLogin('Recovered','mock-password');assert(docs.has('users/'+repaired.uid));
state(apps.find(a=>a.name==='starfall')).currentUser=root.currentUser;assert.equal(await adapter.cloudRestore(),null);
await adapter.cloudSignOut();assert.equal(root.currentUser.uid,'nexacraft-existing');
assert(!html.includes("import('../nexacraft-cloud.js"));assert(html.includes('await cloud.cloudDatabase()'));assert(!html.includes('fs.getFirestore()'));
assert(html.includes('STARFALL 専用アカウント'));
console.log('PASS: independent address/UID/session, matching Firestore instance, logout isolation, canonical login, failed signup repair, no shared adapter');
