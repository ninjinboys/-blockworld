"use strict";

const ClubCloud = (() => {
  const prefix = "soccer-prime.cloud.";
  const sessionKey = prefix + "session";
  const endpoint = "/api/soccer-prime-save";
  const tab = crypto.randomUUID?.() || Math.random().toString(36).slice(2);
  let session = read(sessionKey);
  let revision = 0;
  let pending = null;
  let pendingKey = "";
  let inFlight = null;
  let timer;
  let blocked = "";
  let loadRequired = !!session;
  let status = "";

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }

  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  }

  function remove(key) {
    try { localStorage.removeItem(key); }
    catch {}
  }

  function setStatus(message) {
    status = message;
    window.dispatchEvent(new Event("club-cloud-status"));
  }

  const cacheKey = () => prefix + "saved." + session.username;
  const queuePrefix = () => prefix + "pending." + session.username + ".";
  const backupKey = () => prefix + "backup." + session.username;
  const account = () => session?.username || "";
  const message = () => status;
  const sameState = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const issue = () => blocked;

  function removeIfCurrent(key, record) {
    const stored = read(key);
    if (stored?.updated === record.updated && sameState(stored.state, record.state)) remove(key);
  }

  function recoverPending() {
    const queue = queuePrefix();
    let latest = null;
    let key = "";
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const candidate = localStorage.key(i);
        if (!candidate?.startsWith(queue)) continue;
        const record = read(candidate);
        if (ClubSim.validState(record?.state) && (!latest || record.updated > latest.updated)) {
          latest = record;
          key = candidate;
        }
      }
    } catch {}
    pending = latest;
    pendingKey = key;
  }

  async function request(body, token) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const response = await fetch(endpoint, {
      method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(10000)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(result.error || "クラウド保存に接続できませんでした。"), { status: response.status });
    return result;
  }

  function applySnapshot(snapshot) {
    revision = snapshot.revision;
    loadRequired = false;
    blocked = "";
    write(cacheKey(), snapshot);
    if (pending && pending.revision !== revision) {
      if (sameState(snapshot.state, pending.state)) {
        removeIfCurrent(pendingKey, pending);
        pending = null;
      } else {
        blocked = "conflict";
        setStatus("別の端末でデータが更新されました。この端末の進行はブラウザに保持しています。");
      }
    }
    if (pending && !blocked) {
      setStatus("クラウドに保存中…");
      schedule();
    } else if (!blocked) setStatus("クラウド保存は最新です。");
    return pending ? structuredClone(pending.state) : snapshot.state;
  }

  async function resume() {
    if (!session) return null;
    recoverPending();
    try {
      return applySnapshot(await request({ action: "load" }, session.token));
    } catch (error) {
      blocked = error.status === 401 ? "login" : "";
      setStatus(blocked ? "クラウドに再ログインしてください。この端末のセーブは保持しています。"
        : "クラウドに接続できません。この端末に一時保存します。");
      const cache = read(cacheKey());
      revision = pending?.revision ?? cache?.revision ?? 0;
      return pending ? structuredClone(pending.state) : cache?.state;
    }
  }

  async function authenticate(action, username, password, state) {
    const result = await request({ action, username, password, state });
    session = { username: result.username, token: result.token };
    write(sessionKey, session);
    recoverPending();
    return applySnapshot(result);
  }

  function schedule() {
    clearTimeout(timer);
    if (session && !blocked) timer = setTimeout(flush, 250);
  }

  function save(state) {
    if (!session) return false;
    const previousKey = pendingKey;
    const previous = pending;
    pending = { state: structuredClone(state), revision: pending?.revision ?? revision, updated: Date.now() };
    pendingKey = queuePrefix() + tab;
    const durable = write(pendingKey, pending);
    if (durable && previousKey && previousKey !== pendingKey && previous) removeIfCurrent(previousKey, previous);
    if (!blocked) setStatus(durable ? "クラウドに保存中…" : "ブラウザに一時保存できません。クラウドへ送信します。");
    schedule();
    return durable;
  }

  async function sendPending() {
    if (loadRequired) {
      await request({ action: "load" }, session.token).then(applySnapshot);
      if (blocked || !pending) return;
    }
    const sent = pending;
    try {
      const result = await request({ action: "save", state: sent.state, revision: sent.revision }, session.token);
      revision = result.revision;
    } catch (error) {
      if (error.status !== 409) throw error;
      const latest = await request({ action: "load" }, session.token);
      if (!sameState(latest.state, sent.state)) throw error;
      revision = latest.revision;
    }
    write(cacheKey(), { state: sent.state, revision });
    if (sent === pending) {
      removeIfCurrent(pendingKey, sent);
      pending = null;
      setStatus("クラウドに保存しました。");
    } else {
      pending.revision = revision;
      write(pendingKey, pending);
      schedule();
    }
  }

  function flush() {
    if (inFlight) return inFlight;
    if (!session || blocked || !pending) return Promise.resolve();
    inFlight = sendPending().catch(error => {
      blocked = error.status === 409 ? "conflict" : error.status === 401 ? "login" : "";
      setStatus(error.status === 409 ? "別の端末でデータが更新されました。この端末の進行はブラウザに保持しています。"
        : error.status === 401 ? "クラウドに再ログインしてください。この端末のセーブは保持しています。"
        : error.status ? error.message : "クラウドに接続できません。この端末に一時保存しています。");
    }).finally(() => { inFlight = null; });
    return inFlight;
  }

  async function refresh() {
    await flush();
    const snapshot = await request({ action: "load" }, session.token);
    if (!pending) return applySnapshot(snapshot);
    if (!write(backupKey(), pending.state)) throw new Error("この端末の進行をバックアップできませんでした。");
    removeIfCurrent(pendingKey, pending);
    pending = null;
    return applySnapshot(snapshot);
  }

  async function logout() {
    await flush();
    if (pending && !write(pendingKey, pending)) throw new Error("セーブを保持できません。クラウド同期後にログアウトしてください。");
    try { await request({ action: "logout" }, session.token); }
    catch {}
    clearTimeout(timer);
    session = null;
    pending = null;
    pendingKey = "";
    remove(sessionKey);
    setStatus("");
  }

  window.addEventListener("online", flush);
  window.addEventListener("pagehide", flush);
  return { account, message, issue, resume, authenticate, save, flush, refresh, logout, backup: () => session && read(backupKey()) };
})();
