/* STARFALL independent account adapter (same Firebase infrastructure, distinct users and session).
 * Uses Firebase client auth (email/password internally). Users enter only a
 * username + password. Generated internal addresses are NOT deliverable
 * email, so there is no email-based account recovery.
 * All Firestore reads/writes require uid-scoped rules (firestore.rules).
 */
import {firebaseConfig} from '../firebase-config.js?v=20261014cloudActivated01';

// Never switch every player away from local login until the Firebase
// Authentication provider AND owner-only Firestore rules are configured.
export const cloudEnabled=!!(
  firebaseConfig?.enabled === true &&
  !new URLSearchParams(location.search).has('local') &&
  firebaseConfig?.apiKey && firebaseConfig?.authDomain &&
  firebaseConfig?.projectId && firebaseConfig?.appId
);
let firebase=null,loading=null;
async function backend(){
  if(!cloudEnabled)throw Error('クラウド接続が未設定です');
  if(firebase)return firebase;
  if(loading)return loading;
  loading=(async()=>{
  const v='12.4.0';
  const [app,auth,fs]=await Promise.all([
    import('https://www.gstatic.com/firebasejs/'+v+'/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/'+v+'/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/'+v+'/firebase-firestore.js')
  ]);
  const instance=app.getApps().find(a=>a.name==='starfall')||app.initializeApp(firebaseConfig,'starfall');
  const a=auth.getAuth(instance);
  await auth.setPersistence(a,auth.browserLocalPersistence);
  firebase={a,db:fs.getFirestore(instance),auth,fs};
  return firebase;
  })().catch(e=>{loading=null;throw e});
  return loading;
}
const canonical=name=>name.normalize('NFKC').trim().toLocaleLowerCase('ja-JP');
async function loginAddress(name){
  const key=canonical(name);
  if(key.length<2||key.length>20)throw Error('名前は2～20文字で入力してください');
  const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  const hex=[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('');
  return 'user-'+hex.slice(0,48)+'@accounts.starfall.invalid';
}
function readableAuthError(e){
  const t=e?.code||'';
  if(t==='auth/email-already-in-use')return Error('このユーザー名はすでに登録されています。「ログイン」してください');
  if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found'].includes(t)){
    const err=Error('ユーザー名かパスワードが違います');
    err.code=t;return err;
  }
  if(t==='auth/weak-password')return Error('パスワードは6文字以上にしてください');
  if(t==='auth/network-request-failed'||t.includes('unavailable'))
    return Error('インターネット接続を確認してください');
  if(t==='permission-denied')return Error('クラウド保存のセキュリティ設定を確認してください');
  const err=Error('クラウド接続エラー: '+(e?.message||t||'不明'));
  err.code=t;return err;
}
export async function cloudRegister(name,password){
  const {a,db,auth,fs}=await backend();
  const email=await loginAddress(name);
  try{
    const c=await auth.createUserWithEmailAndPassword(a,email,password);
    const key=canonical(name);
    await fs.setDoc(fs.doc(db,'users',c.user.uid),
      {name:name.normalize('NFKC').trim(),key,createdAt:Date.now()});
    return {uid:c.user.uid,key,name:name.normalize('NFKC').trim()};
  }catch(e){throw readableAuthError(e)}
}
export async function cloudLogin(name,password){
  const {a,db,auth,fs}=await backend();
  try{
    const c=await auth.signInWithEmailAndPassword(a,await loginAddress(name),password);
    const snap=await fs.getDoc(fs.doc(db,'users',c.user.uid));
    // A successful Auth signup may outlive a failed profile write. Recreate
    // only this authenticated user's own profile on a later login.
    if(!snap.exists()){
      const profile={name:name.normalize('NFKC').trim(),key:canonical(name),createdAt:Date.now()};
      await fs.setDoc(fs.doc(db,'users',c.user.uid),profile);
      return {uid:c.user.uid,key:profile.key,name:profile.name};
    }
    const profile=snap.data();
    if(profile?.key!==canonical(name))
      throw Error('別のアカウントです');
    return {uid:c.user.uid,key:profile.key,name:profile.name};
  }catch(e){throw readableAuthError(e)}
}
export async function cloudRestore(){
  if(!cloudEnabled)return null;
  const {a,auth,db,fs}=await backend();
  await a.authStateReady();
  const user=a.currentUser;
  if(!user||!user.email?.endsWith('@accounts.starfall.invalid'))return null;
  const snap=await fs.getDoc(fs.doc(db,'users',user.uid));
  if(!snap.exists())return null;
  const d=snap.data();
  if(!d?.key||!d?.name)return null;
  return {uid:user.uid,key:d.key,name:d.name};
}
export async function cloudSignOut(){
  if(!cloudEnabled)return;
  const {a,auth}=await backend();
  await auth.signOut(a);
}

export async function cloudDatabase(){return (await backend()).db}
