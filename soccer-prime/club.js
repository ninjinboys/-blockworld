"use strict";

const S = ClubSim;
const A = ClubScout;
const P = ClubProfile;
const V = ClubViews;
const C = ClubCloud;
const tabList = [
  ["home", "ホーム"], ["match", "試合"], ["friend", "対戦"],
  ["lineup", "編成"], ["gacha", "ガチャ"], ["training", "育成"],
  ["catalog", "名鑑"], ["records", "記録"], ["office", "運営"],
  ["history", "クラブ史"], ["missions", "MR獲得"]
];
const get = id => document.getElementById(id);
const listen = (id, event, handler) => get(id).addEventListener(event, handler);
const setupDialog = get("setup-dialog");
const profileDialog = get("profile-dialog");
const matchChoice = get("match-choice");
const viewer = get("match-viewer");
const lineupChoice = get("lineup-choice");
const content = get("club-view");
let profile = P.current();
let state = P.read(profile);
let activeTab = "home";
let ui = defaultUI();
let noticeTimer;
let watch = null;
let watchQueue = [];
let watchTimer;
let choosingSlot = null;
let accountMode = "login";
let accountBusy = false;

function defaultUI() {
  return { drawn: [], batch: null, battle: null, trainingSort: "strength", catalogRole: "all", catalogRarity: "all", catalogSearch: "", catalogPage: 0, profileName: "", facilityPreviews: [] };
}

function notice(message) {
  const node = get("club-notice");
  clearTimeout(noticeTimer);
  node.textContent = message;
  node.hidden = false;
  noticeTimer = setTimeout(() => { node.hidden = true; }, 4100);
}

function persist(message) {
  const saved = C.account() ? C.save(state) : P.write(profile, state);
  if (!saved && !C.account()) notice("ブラウザに保存できませんでした。この画面では続けて遊べます。");
  else if (message) notice(message);
  return saved;
}

function renderTabs() {
  get("club-tabs").innerHTML = tabList.map(([id, label], index) =>
    `<button type="button" data-tab="${id}" aria-current="${id === activeTab ? "page" : "false"}"><span class="tab-icon" aria-hidden="true" style="--icon-x:${index * 10}%"></span><span class="tab-label">${label}</span></button>`).join("");
  get("club-tabs").querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}

function render() {
  ui.cloud = !!C.account();
  ui.profileName = C.account() || P.accounts().find(account => account.id === profile)?.name || "";
  ui.saveStatus = ui.cloud ? C.message() : ui.profileName ? "このブラウザのアカウントに保存しています。" : "ゲストセーブに保存しています。";
  get("title-start").textContent = state.configured ? "つづきから" : "はじめる";
  get("title-save").hidden = !state.configured;
  get("title-save").textContent = `${state.name} ／ ${S.yearLabel(state)}年`;
  get("title-account").hidden = !!ui.profileName;
  document.body.style.setProperty("--team-color", state.color);
  if (get("game-screen").hidden) return;
  get("season-calendar").textContent = V.weekLabel(state);
  get("overview").innerHTML = V.overview(state);
  get("overview").hidden = !["home", "match"].includes(activeTab);
  get("profile-strip").textContent = ui.profileName ? `${ui.profileName} でプレイ中` : "ゲストプレイ";
  content.innerHTML = V[activeTab](state, ui);
  for (const button of get("club-tabs").querySelectorAll("button")) {
    button.setAttribute("aria-current", button.dataset.tab === activeTab ? "page" : "false");
  }
}

function selectTab(tab) {
  if (!Object.hasOwn(V, tab) || ![...tabList.map(([id]) => id), "draft"].includes(tab)) return;
  activeTab = tab;
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
  get("club-tabs").querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}

function showTitle() {
  get("game-screen").hidden = true;
  get("title-screen").hidden = false;
  document.body.classList.add("on-title");
  render();
  get("title-start").focus({ preventScroll: true });
}

function enterGame() {
  get("title-screen").hidden = true;
  get("game-screen").hidden = false;
  document.body.classList.remove("on-title");
  selectTab("home");
}

function reflectSetup() {
  get("setup-preview").textContent = get("club-name-input").value.trim() || "クラブ名を入力";
  get("setup-crest").style.setProperty("--team-color", get("club-color").value);
}

function setup() {
  get("setup-title").textContent = state.configured ? "クラブ情報を変更" : "自分のクラブを作ろう";
  get("setup-description").hidden = state.configured;
  get("setup-save").textContent = state.configured ? "変更を保存" : "このクラブでゲーム開始";
  get("club-name-input").value = state.name;
  get("club-color").innerHTML = Object.entries(S.colors).map(([color, label]) =>
    `<option value="${color}"${color === state.color ? " selected" : ""}>${label}</option>`).join("");
  reflectSetup();
  setupDialog.showModal();
}

function profileForm(mode) {
  if (accountBusy) return;
  accountMode = mode;
  const register = accountMode === "register";
  const local = accountMode === "local";
  get("profile-title").textContent = register ? "クラウドアカウントを作成" : local ? "この端末のアカウントでログイン" : "クラウドにログイン";
  get("profile-submit").textContent = register ? "新規登録" : "ログイン";
  get("profile-help").textContent = local ? "以前このブラウザで作成したアカウントを開きます。"
    : register ? "ユーザーIDは半角英数字・ハイフン・アンダースコアで3〜24文字、パスワードは8文字以上です。"
    : "ログインすると、別の端末でもクラウドセーブを開けます。";
  const name = get("profile-name");
  name.maxLength = local ? 20 : 24;
  name.pattern = local ? "" : "[a-zA-Z0-9_\\-]{3,24}";
  if (local) name.removeAttribute("pattern");
  const password = get("profile-password");
  password.autocomplete = register ? "new-password" : "current-password";
  password.minLength = local ? 6 : 8;
  password.maxLength = local ? 64 : 128;
  password.value = "";
  get("profile-error").textContent = "";
  get("profile-local").hidden = !P.accounts().length || !!C.account();
  get("use-guest").hidden = !register || !state.configured;
  for (const button of profileDialog.querySelectorAll("[data-profile]")) {
    button.classList.toggle("primary", button.dataset.profile === accountMode);
  }
  if (!profileDialog.open) profileDialog.showModal();
  get("profile-name").focus();
}

function onProfile(id) {
  profile = id;
  loadClub(P.read(id));
}

function loadClub(saved, enter = true) {
  state = S.validState(saved) ? S.hydrate(saved) : S.newClub();
  ui = defaultUI();
  activeTab = "home";
  showTitle();
  if (enter && state.configured) enterGame();
}

function showChoice() {
  const next = S.matchForClub(state);
  if (!next || matchChoice.open) return;
  get("match-choice-copy").textContent = `第${state.round + 1}節　vs ${next.opponent.name}${state.friendlies.length ? ` ／ 練習試合 ${state.friendlies.length}試合` : ""}`;
  if (S.canPromoteClub(state)) get("match-choice-copy").textContent += "。昇格できるのは初戦を進める前までです。";
  matchChoice.showModal();
}

function week(shouldWatch) {
  if (!matchChoice.open) return;
  matchChoice.close();
  if (!S.finishRound(state)) return;
  ui.batch = null;
  persist(shouldWatch ? "" : "試合と育成の結果を更新しました。");
  selectTab("match");
  if (shouldWatch) watchWeek();
}

function watchWeek() {
  const last = state.lastWeek;
  if (!last) return openWatch(state.results.at(-1));
  watchQueue = last.friendlies.map(match => ({ match, label: "練習試合" }));
  watchQueue.push({ match: last.league, label: "リーグ戦" });
  nextWatch();
}

function nextWatch() {
  const next = watchQueue.shift();
  if (next) openWatch(next.match, false, next.label);
  else viewer.close();
}

function runBatch(mode) {
  if (S.seasonOver(state)) return;
  const before = { ...state.table[0] };
  const start = state.round;
  const rounds = mode === "month" ? 4 : state.fixtures.length - state.round;
  for (let round = 0; round < rounds && !S.seasonOver(state); round++) S.finishRound(state);
  const after = state.table[0];
  ui.batch = {
    label: mode === "month" ? "1ヶ月" : "シーズン終了まで",
    played: state.round - start, won: after.won - before.won, lost: after.lost - before.lost, drawn: after.drawn - before.drawn
  };
  persist(`${ui.batch.played}試合分の結果を更新しました。`);
  selectTab("match");
}

function openWatch(match, friend = false, label = "試合観戦") {
  if (!match) return;
  clearTimeout(watchTimer);
  const names = friend ? [match.home.name, match.away.name] : [state.teams[match.home].name, state.teams[match.away].name];
  const teamIds = friend ? [0, 1] : [match.home, match.away];
  const shots = match.shots ?? match.events.map(event => ({ ...event, outcome: "goal" }));
  watch = { match, names, teamIds, shots, minute: 0, cursor: 0, playing: false };
  get("watch-title").textContent = label;
  drawWatch();
  if (!viewer.open) viewer.showModal();
  get("watch-next").focus();
}

function drawWatch(shot) {
  const { names, teamIds, match, shots, minute, cursor, playing } = watch;
  const goals = shots.slice(0, cursor).filter(play => play.outcome === "goal");
  const score = minute === 90 && !playing ? match.goals : teamIds.map(id => goals.filter(event => event.team === id).length);
  const side = shot ? teamIds.indexOf(shot.team) : -1;
  const keeper = match.keepers?.[1 - side];
  const status = playing ? (minute <= 45 ? "前半" : "後半") : minute === 90 ? "試合終了" : minute === 45 ? "ハーフタイム" : "キックオフ";
  const commentary = shot?.outcome === "goal" ? "ゴール！" : shot?.outcome === "saved" ? "GKがセーブ！" : "シュートは枠の外。";
  const playerCard = (role, name, id) => {
    const player = id && [...state.squad, ...state.reserve, ...state.retired].find(p => p.id === id);
    return `<span class="watch-player">${V.portrait(player)}<span><small>${role}</small><strong>${V.h(name)}</strong></span></span>`;
  };
  const notes = goals.map(event => `<li><strong>${V.h(event.minute)}′</strong><span>${V.h(event.name || names[teamIds.indexOf(event.team)])} ゴール</span></li>`);
  get("watch-body").innerHTML = `<div class="watch-state"><strong>${status}</strong><span>${V.h(minute)}′ / 90′</span></div>
    <div class="result-board"><span>${V.h(names[0])}</span><strong>${V.h(score.join(" – "))}</strong><span>${V.h(names[1])}</span></div>
    <div class="watch-pitch" data-side="${side}" data-shot="${V.h(shot?.outcome)}" aria-hidden="true">
      <span class="penalty-area left"></span><span class="penalty-area right"></span>
      <span class="watch-goal left"></span><span class="watch-goal right"></span>
      <span class="watch-actor watch-shooter"></span><span class="watch-actor watch-keeper"></span><span class="watch-ball"></span>
    </div>
    <div class="watch-commentary">
      ${shot ? `<div class="watch-duel">${playerCard("シュート", shot.name || names[side], shot.scorer)}
        ${playerCard("GK", keeper?.name || names[1 - side], keeper?.id)}</div>` : ""}
      <p role="status">${shot ? commentary : minute === 90 ? "試合終了。" : minute === 45 ? "後半を開始できます。" : "前半を開始できます。"}</p>
    </div>
    ${notes.length ? `<ul class="watch-events" aria-label="得点経過">${notes.join("")}</ul>` : ""}`;
  const next = get("watch-next");
  next.disabled = playing;
  next.textContent = playing ? "再生中…" : minute === 0 ? "前半を進める" : minute === 45 ? "後半を進める" : watchQueue.length ? "次の試合を見る" : "閉じる";
  get("watch-finish").hidden = minute === 90 && !playing;
}

function finishWatchHalf(until) {
  clearTimeout(watchTimer);
  watch.cursor = watch.shots.filter(shot => shot.minute <= until).length;
  watch.minute = until;
  watch.playing = false;
  drawWatch();
  get("watch-next").focus();
}

function playWatchHalf(until) {
  watch.playing = true;
  const advance = () => {
    if (!viewer.open || !watch?.playing) return;
    const shot = watch.shots[watch.cursor];
    if (!shot || shot.minute > until) return finishWatchHalf(until);
    watch.cursor++;
    watch.minute = shot.minute;
    drawWatch(shot);
    watchTimer = setTimeout(advance, shot.outcome === "goal" ? 770 : 490);
  };
  advance();
  if (watch.playing) get("watch-finish").focus();
}

function update(message, focusSelector) {
  persist(message);
  render();
  if (focusSelector) content.querySelector(focusSelector)?.focus({ preventScroll: true });
}

const actions = {
  week: showChoice,
  month: () => runBatch("month"),
  endSeason: () => runBatch("endSeason"),
  replay: watchWeek,
  battleReplay: () => openWatch(ui.battle, true),
  autoLineup() {
    state.selection = {};
    update("戦力と疲労に合わせて自動編成しました。", '[data-action="autoLineup"]');
  },
  autoTraining() {
    const options = { GK: "keeping", DF: "defending", MF: "passing", FW: "shooting" };
    if (S.seasonOver(state)) return;
    for (const player of state.squad) S.setTraining(state, player.id, player.fatigue > 34 ? "rest" : options[player.role]);
    update("ポジションと疲労に合わせて練習を設定しました。", '[data-action="autoTraining"]');
  },
  restAll() {
    if (S.seasonOver(state)) return;
    for (const player of state.squad) S.setTraining(state, player.id, "rest");
    update("全員を休養に設定しました。", '[data-action="restAll"]');
  },
  promoteClub() {
    if (!S.promoteClub(state)) return;
    update(`${S.clubLevels[state.division]}へ昇格しました。`);
  },
  nextSeason() {
    if (!S.nextSeason(state)) return;
    ui.batch = null;
    persist(`${S.yearLabel(state)}年のシーズンを開始しました。`);
    selectTab("home");
  },
  draft() {
    if (!S.openDraft(state)) return;
    persist();
    selectTab("draft");
  },
  coach() {
    const cost = state.coach * 1200;
    if (state.coach >= 5 || state.balance < cost) return;
    state.balance -= cost;
    state.coach++;
    S.addLedger(state, "監督強化", -cost);
    update(`監督がLv.${state.coach}になりました。`);
  },
  editClub: setup,
  passCandidates() {
    if (!A.candidates(state).length) return;
    A.recruitCandidates(state, []);
    ui.drawn = [];
    update("全員を見送りました。", '[data-draw="1:normal"]');
  },
  async logout() {
    if (accountBusy) return;
    if (C.account()) {
      accountBusy = true;
      get("game-screen").inert = true;
      try {
        await C.logout();
        onProfile(P.current());
        notice("クラウドアカウントからログアウトしました。");
      } catch (error) {
        notice(error.message);
      } finally {
        accountBusy = false;
        get("game-screen").inert = false;
      }
      return;
    }
    if (!P.setCurrent("")) return notice("セーブの切り替えに失敗しました。");
    onProfile("");
    notice("ゲストセーブに切り替えました。");
  },
  async checkCloud() {
    if (accountBusy) return;
    await C.flush();
    notice(C.message());
  },
  async openCloud() {
    if (accountBusy) return;
    accountBusy = true;
    get("game-screen").inert = true;
    try {
      loadClub(await C.refresh());
      notice("クラウドのセーブを開きました。");
    } catch (error) {
      notice(error.message);
    } finally {
      accountBusy = false;
      get("game-screen").inert = false;
    }
  },
  downloadCloudBackup() {
    const backup = C.backup();
    if (!backup) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "soccer-prime-backup.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  async copyTeam() {
    const field = get("your-team-code");
    try {
      await navigator.clipboard.writeText(field.value);
      notice("チームコードをコピーしました。");
    } catch {
      field.focus();
      field.select();
      notice("選択したチームコードをコピーできます。");
    }
  }
};

function activate(button) {
  const data = button.dataset;
  if (data.tab) return selectTab(data.tab);
  if (data.profile) return profileForm(data.profile);
  if (data.action && Object.hasOwn(actions, data.action)) return actions[data.action]();
  if (data.lineup) {
    const slot = S.lineupSlots(state).find(item => item.slot === data.lineup);
    if (!slot) return;
    choosingSlot = slot.slot;
    get("lineup-choice-title").textContent = `${slot.slot}の先発を選ぶ`;
    get("lineup-players").innerHTML = V.lineupCandidates(state, slot);
    lineupChoice.showModal();
    get("lineup-players").querySelector('[aria-pressed="true"]')?.focus();
    return;
  }
  if (data.starter && lineupChoice.open && S.setStarter(state, choosingSlot, Number(data.starter))) {
    lineupChoice.close();
    return update("先発を変更しました。", `[data-lineup="${choosingSlot}"]`);
  }
  if (data.friendly) {
    const id = Number(data.friendly);
    if (!S.friendlyOptions(state).some(({ opponent }) => opponent.id === id)) return;
    const selected = state.friendlies.includes(id);
    state.friendlies = selected ? state.friendlies.filter(other => other !== id) : [...state.friendlies, id];
    return update(selected ? "練習試合の選択を解除しました。" : "今週の練習試合に追加しました。", `[data-friendly="${id}"]`);
  }
  if (data.draw) {
    const [count, kind] = data.draw.split(":");
    const result = A.draw(state, Number(count), kind);
    if (!result) return notice("条件に合う選手またはコインが足りません。");
    ui.drawn = [];
    update(`${result.length}人が入団候補になりました。`, '#recruit-form [name="recruit"]');
    get("recruit-form")?.scrollIntoView({ block: "nearest" });
    return;
  }
  if (data.preview !== undefined) {
    const available = S.venuePlans(state);
    if (data.preview === "") ui.facilityPreviews = [];
    else if (data.preview === "all") ui.facilityPreviews = available;
    else if (available.includes(data.preview)) {
      const selected = ui.facilityPreviews.includes(data.preview);
      ui.facilityPreviews = selected ? ui.facilityPreviews.filter(key => key !== data.preview) : [...ui.facilityPreviews, data.preview];
    } else return;
    render();
    get("facility-preview")?.scrollIntoView({ block: "nearest" });
    return;
  }
  if (data.facility && S.buyFacility(state, data.facility)) {
    ui.facilityPreviews = ui.facilityPreviews.filter(key => key !== data.facility);
    return update("スタジアム・練習施設を更新しました。");
  }
  if (data.activate && S.promotePlayer(state, Number(data.activate))) return update("トップチームに登録しました。");
  if (data.reserve && S.sendToReserve(state, Number(data.reserve))) return update("リザーブに移しました。");
  if (data.sign && S.sign(state, Number(data.sign))) return update("移籍候補の選手を獲得しました。");
  if (data.offer) {
    const player = A.offer(state, data.offer);
    return player ? update(`${player.name}を獲得しました。`) : notice("現在は条件に合う選手がいません。");
  }
  if (data.claim) {
    const player = A.claim(state, Number(data.claim));
    if (player) update(`MR ${player.name}を獲得しました。`);
    return;
  }
  if (data.page !== undefined) {
    ui.catalogPage = Math.max(0, Number(data.page) || 0);
    render();
    return;
  }
  if (data.honor) {
    const [id, key] = data.honor.split(":");
    const player = state.retired.find(item => item.id === Number(id));
    if (player && ["hall", "numberRetired"].includes(key)) {
      player[key] = true;
      update(key === "hall" ? "殿堂入りに登録しました。" : "永久欠番に登録しました。");
    }
  }
}

document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button && !button.disabled) activate(button);
});

content.addEventListener("change", event => {
  const input = event.target;
  if (input.name === "recruit") {
    get("recruit-selected").disabled = !input.form.querySelector('[name="recruit"]:checked');
    return;
  }
  if (input.tagName !== "SELECT") return;
  const data = input.dataset;
  const settings = { formation: S.formations, tactic: S.tactics };
  if (Object.hasOwn(settings, data.setting) && Object.hasOwn(settings[data.setting], input.value)) {
    state[data.setting] = input.value;
    update("", `[data-setting="${data.setting}"]`);
  } else if (data.train && S.setTraining(state, Number(data.train), input.value)) {
    persist();
  } else if (["catalogRole", "catalogRarity", "trainingSort"].includes(data.ui)) {
    ui[data.ui] = input.value;
    ui.catalogPage = 0;
    render();
    content.querySelector(`[data-ui="${data.ui}"]`)?.focus({ preventScroll: true });
  }
});

content.addEventListener("submit", event => {
  const form = event.target;
  const fields = new FormData(form);
  event.preventDefault();
  if (form.id === "recruit-form") {
    const selected = fields.getAll("recruit").map(Number);
    if (!selected.length) return;
    ui.drawn = A.recruitCandidates(state, selected);
    update(`${ui.drawn.length}人の選手が入団しました。`);
  } else if (form.id === "catalog-form") {
    ui.catalogSearch = String(fields.get("search")).trim();
    ui.catalogPage = 0;
    render();
  } else if (form.id === "draft-form" && S.signYouth(state, Number(fields.get("prospect")), String(fields.get("name")), String(fields.get("stat")))) {
    update("ユース選手を指名しました。");
  } else if (form.id === "battle-form") {
    const away = A.parseCode(String(fields.get("code")).trim());
    if (!away) return notice("有効なSOCCER PRIMEのチームコードを入力してください。");
    ui.battle = A.friendlyBattle(state, away);
    render();
    openWatch(ui.battle, true);
  }
});

listen("title-start", "click", () => state.configured ? enterGame() : setup());
listen("return-title", "click", showTitle);
listen("close-setup", "click", () => setupDialog.close());
listen("club-name-input", "input", reflectSetup);
listen("club-color", "change", reflectSetup);
listen("setup-form", "submit", event => {
  event.preventDefault();
  const field = get("club-name-input");
  const name = field.value.trim().slice(0, 24);
  if (!name || state.teams.slice(1).some(team => team.name === name)) {
    field.setCustomValidity(name ? "対戦相手とは異なるクラブ名を入力してください。" : "クラブ名を入力してください。");
    field.reportValidity();
    return;
  }
  const created = !state.configured;
  state.configured = true;
  state.name = name;
  state.teams[0].name = name;
  state.color = get("club-color").value;
  setupDialog.close();
  persist(created ? "地域大会からクラブ運営を始めます。" : "クラブ情報を変更しました。");
  if (created) enterGame();
  else render();
});
listen("club-name-input", "input", () => get("club-name-input").setCustomValidity(""));

listen("close-profile", "click", () => { if (!accountBusy) profileDialog.close(); });
listen("close-lineup", "click", () => lineupChoice.close());
listen("profile-dialog", "cancel", event => { if (accountBusy) event.preventDefault(); });
listen("profile-form", "submit", async event => {
  event.preventDefault();
  if (accountBusy) return;
  accountBusy = true;
  get("profile-submit").disabled = true;
  const name = get("profile-name").value.trim();
  const password = get("profile-password").value;
  const migrate = accountMode === "register" && state.configured && get("use-guest-check").checked;
  try {
    if (accountMode === "local") {
      const id = await P.login(name, password);
      profileDialog.close();
      onProfile(id);
    } else {
      const saved = await C.authenticate(accountMode, name, password, migrate ? state : undefined);
      profileDialog.close();
      loadClub(saved);
    }
    notice(`${C.account() || name} でログインしました。`);
  } catch (error) {
    get("profile-error").textContent = error.message || "アカウントを読み込めませんでした。";
  } finally {
    get("profile-password").value = "";
    get("profile-submit").disabled = false;
    accountBusy = false;
  }
});

listen("close-choice", "click", () => matchChoice.close());
listen("choose-watch", "click", () => week(true));
listen("choose-skip", "click", () => week(false));
listen("close-watch", "click", () => viewer.close());
listen("match-viewer", "close", () => {
  if (viewer.open) return;
  clearTimeout(watchTimer);
  watchQueue = [];
  watch = null;
});
listen("watch-next", "click", () => {
  if (!watch || watch.playing) return;
  if (watch.minute === 90) nextWatch();
  else playWatchHalf(watch.minute === 0 ? 45 : 90);
});
listen("watch-finish", "click", () => { if (watch) finishWatchHalf(90); });

renderTabs();
window.addEventListener("club-cloud-status", () => {
  const status = get("save-status");
  if (status && C.account()) status.textContent = C.message();
  const controls = get("cloud-controls");
  if (controls) {
    const buttons = V.cloudControls();
    if (controls.innerHTML !== buttons) controls.innerHTML = buttons;
  }
});
if (C.account()) {
  get("title-start").disabled = true;
  get("title-start").textContent = "セーブを読み込み中…";
  get("title-account").hidden = true;
  accountBusy = true;
  C.resume().then(saved => loadClub(saved, false)).finally(() => {
    accountBusy = false;
    get("title-start").disabled = false;
  });
} else showTitle();
