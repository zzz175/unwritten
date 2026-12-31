/* ============================================================
 * 未竟之页 · UNWRITTEN — 游戏主逻辑
 * ============================================================ */

const SAVE_KEY = 'unwritten_save_v2';
const META_KEY = 'unwritten_meta_v1';
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const wait = (ms) => new Promise(res => setTimeout(res, ms));
const cellPos = (tx, ty) => ({ x: tx * 32 + 16, y: ty * 32 + 24 });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const CAM_X_BIAS = 272;
const CAM_Y_BIAS = 184;
function fmtStars(n) { return '★'.repeat(n); }

let els = {};
let state = null;
let savedState = null;
let meta = { sound: true, endings: [] };
let mode = 'title';
let sceneTime = 0, lastFrameTime = 0;
let menuCtx = { tab: 'roster', selected: 'you', contractHero: null, fromTitle: true };
let gacha = { results: null, busy: false, sub: null, pulledCount: 0, session: 0 };
let pendingConfirm = null;
let endingKey = null;
let ui = { transitioning: false };
const input = { keys: Object.create(null) };
const runtimeMaps = new Map();
const world = {
  player: { x: 0, y: 0, facing: 'down', moving: false, walkTime: 0 },
  camera: { x: 0, y: 0 },
  paper: { x: 0, y: 0, flap: 0, init: false },
  safePos: null, saveTimer: 0, saveDirty: false, stepTimer: 0, promptSig: '', promptTimer: 0, contactLock: 0
};
const NPC_WALK_CONFIG = {
  azhu: { speed: 22, radius: 60, stop: 46, pauseMin: 1.4, pauseMax: 3.0 },
  tuanzi: { speed: 29, radius: 82, stop: 40, pauseMin: .7, pauseMax: 2.0 },
  ali: { speed: 26, radius: 76, stop: 46, pauseMin: 1.0, pauseMax: 2.5 },
  wend: { speed: 21, radius: 64, stop: 46, pauseMin: 1.6, pauseMax: 3.2 },
  lizi: { speed: 28, radius: 80, stop: 46, pauseMin: .9, pauseMax: 2.3 },
  atika: { speed: 23, radius: 70, stop: 46, pauseMin: 1.4, pauseMax: 2.8 },
  zhuzhu: { speed: 30, radius: 84, stop: 46, pauseMin: .8, pauseMax: 2.0 }
};
const NPC_WALK_DEFAULT = { speed: 25, radius: 72, stop: 46, pauseMin: 1.2, pauseMax: 2.8 };
const NPC_WALK_DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const npcWorld = { chapter: 0, list: [], byId: new Map() };

/* ---------------- 存档 ---------------- */
function newState() {
  return {
    version: 2, chapter: 1, stage: 'c1_find_azhu', pos: null, facing: 'right', level: 1, exp: 0, crystals: 0,
    inventory: { herb: 2 }, roster: { you: { owned: true, res: 0 } }, party: ['you'],
    gacha: { total: 0, pitySSR: 0, pitySR: 0, history: [] },
    contract: { reputation: 0, active: null, history: [] },
    look: normalizePlayerLook(DEFAULT_PLAYER_LOOK),
    flags: {}, defeated: {}, chests: {}, memories: {}, stats: { battles: 0, wins: 0 }, createdAt: Date.now()
  };
}
function normalizeState(s) {
  const d = newState();
  const out = Object.assign(d, s || {});
  out.version = 2;
  out.inventory = Object.assign({ herb: 2 }, s && s.inventory || {});
  out.roster = Object.assign({ you: { owned: true, res: 0 } }, s && s.roster || {});
  out.roster.you = { owned: true, res: 0 };
  out.party = Array.isArray(s && s.party) ? s.party.filter(id => HEROES[id] && out.roster[id] && out.roster[id].owned) : ['you'];
  if (!out.party.length) out.party = ['you'];
  out.party = Array.from(new Set(out.party)).slice(0, 4);
  if (!out.party.includes('you') && out.party.length === 0) out.party = ['you'];
  out.gacha = Object.assign({ total: 0, pitySSR: 0, pitySR: 0, history: [] }, s && s.gacha || {});
  out.contract = Object.assign({ reputation: 0, active: null, history: [] }, s && s.contract || {});
  out.contract.reputation = clamp(parseInt(out.contract.reputation) || 0, -5, 12);
  if (!out.contract.active || !out.contract.active.type) out.contract.active = null;
  if (!Array.isArray(out.contract.history)) out.contract.history = [];
  out.look = normalizePlayerLook(s && s.look || DEFAULT_PLAYER_LOOK);
  out.flags = Object.assign({}, s && s.flags || {});
  out.defeated = Object.assign({}, s && s.defeated || {});
  out.chests = Object.assign({}, s && s.chests || {});
  out.memories = Object.assign({}, s && s.memories || {});
  out.stats = Object.assign({ battles: 0, wins: 0 }, s && s.stats || {});
  out.chapter = clamp(parseInt(out.chapter) || 1, 1, 4);
  if (!STAGES[out.stage]) out.stage = CHAPTER_POST_INTRO_STAGE[out.chapter];
  out.level = clamp(parseInt(out.level) || 1, 1, 30);
  out.exp = Math.max(0, parseInt(out.exp) || 0);
  out.crystals = Math.max(0, parseInt(out.crystals) || 0);
  return out;
}
function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 2) return null;
    return normalizeState(parsed);
  } catch (e) { return null; }
}
function saveState() {
  if (!state) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    savedState = JSON.parse(JSON.stringify(state));
  } catch (e) { /* 本地存储被禁用时，游戏仍可在本次会话继续 */ }
}
function loadMeta() {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) {
      const m = JSON.parse(raw);
      return { sound: m.sound !== false, endings: Array.isArray(m.endings) ? m.endings : [] };
    }
  } catch (e) {}
  return { sound: true, endings: [] };
}
function saveMeta() {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {}
}
function deleteSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  savedState = null;
}
function viewState() { return state || savedState || newState(); }

/* ---------------- Toast / Confirm ---------------- */
function toast(text, kind = 'info', icon = '') {
  const el = document.createElement('div');
  el.className = 'toast toast-' + kind;
  el.innerHTML = (icon ? `<span class="toast-icon">${icon}</span>` : '') + `<span>${esc(text)}</span>`;
  els.toastLayer.appendChild(el);
  setTimeout(() => el.classList.add('toast-out'), 2900);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 3350);
}
function askConfirm({ title, text, yesLabel = '确认', danger = false, onYes }) {
  pendingConfirm = { title, text, yesLabel, danger, onYes };
  renderConfirm();
}
function closeConfirm() { pendingConfirm = null; renderConfirm(); }
function renderConfirm() {
  if (!pendingConfirm) { els.confirmRoot.innerHTML = ''; return; }
  const c = pendingConfirm;
  els.confirmRoot.innerHTML = `<div class="confirm-shade"></div>
    <div class="confirm-box pixel-panel">
      <div class="confirm-eyebrow">✦ 请确认</div>
      <h3>${esc(c.title)}</h3>
      <p>${esc(c.text)}</p>
      <div class="confirm-actions">
        <button class="btn btn-ghost" data-action="confirm-no">再想想</button>
        <button class="btn ${c.danger ? 'btn-danger' : 'btn-gold'}" data-action="confirm-yes">${esc(c.yesLabel)}</button>
      </div>
    </div>`;
}

/* ---------------- 画面模式与公共渲染 ---------------- */
function applyWorldTheme() {
  const theme = state ? CHAPTERS[state.chapter].theme : 'title';
  els.stage.dataset.theme = theme;
  const backdropIsWorld = !!state && (mode === 'world' || mode === 'dialogue' || mode === 'gacha' || (mode === 'menu' && !menuCtx.fromTitle));
  els.worldTone.classList.toggle('hidden', !backdropIsWorld);
}
function setMode(m) {
  mode = m;
  document.body.dataset.mode = m;
  els.titleScreen.classList.toggle('hidden', m !== 'title');
  els.worldHud.classList.toggle('hidden', m !== 'world');
  els.dialogueLayer.classList.toggle('hidden', m !== 'dialogue');
  els.modalLayer.classList.toggle('hidden', !(m === 'menu' || m === 'gacha'));
  els.battleLayer.classList.toggle('hidden', m !== 'battle');
  els.endingLayer.classList.toggle('hidden', m !== 'ending');
  if (m !== 'world') els.interactPrompt.classList.add('hidden');
  els.worldTone.classList.toggle('world-tone-off', m === 'title' || m === 'battle' || m === 'ending');
  applyWorldTheme();
  if (m === 'title') Sound.setMusic('title');
  if (m === 'gacha') Sound.setMusic('gacha');
  if (m === 'battle') Sound.setMusic('battle');
  if (m === 'world' && state) Sound.setMusic(CHAPTERS[state.chapter].music);
  if (m !== 'world') input.keys = Object.create(null);
}
function clearHeldKeys() { input.keys = Object.create(null); }
function renderHud() {
  if (!state) return;
  const ch = CHAPTERS[state.chapter], st = STAGES[state.stage];
  const def = MAP_DEFS[state.chapter];
  const rep = state.contract ? (state.contract.reputation || 0) : 0;
  const partyHtml = state.party.map(id => {
    const h = HEROES[id];
    return `<div class="party-chip" title="${esc(h.name)} · ${esc(h.title)}"><img src="${portraitUrl(h.art)}" alt=""><span>${esc(h.name)}</span></div>`;
  }).join('');
  els.worldHud.innerHTML = `
    <div class="hud-left">
      <div class="chapter-stamp">
        <div class="chapter-numeral">${ch.numeral}</div>
        <div><div class="chapter-label">${ch.label} · CH.${state.chapter}</div><div class="chapter-name">${ch.name}</div></div>
      </div>
      <div class="quest-card pixel-panel">
        <div class="quest-kicker"><span class="quest-diamond"></span> 当前旅程 <span class="auto-save-tag">自动存档</span></div>
        <div class="quest-title">${esc(st.title)}</div>
        <div class="quest-desc">${esc(st.objective)}</div>
      </div>
    </div>
    <div class="hud-right">
      <div class="resource-row">
        <div class="currency-pill" title="墨晶 · 用于唤墨"><span class="crystal-icon">◆</span><b>${state.crystals}</b><small>墨晶</small></div>
        <div class="level-pill" title="旅团等级"><small>旅团</small> Lv.<b>${state.level}</b></div>
        <div class="level-pill rep-pill ${rep < 0 ? 'neg' : ''}" title="墨契司 · 公开信誉"><small>信誉</small> <b>${rep > 0 ? '+' : ''}${rep}</b></div>
      </div>
      <div class="hud-buttons">
        <button class="hbtn hbtn-gacha ${state.stage === 'c1_first_pull' ? 'pulse-attention' : ''}" data-action="open-gacha"><span>✦</span> 唤墨</button>
        <button class="hbtn" data-action="open-menu" data-tab="roster"><span>♟</span> 旅团</button>
        <button class="hbtn" data-action="open-menu" data-tab="guide"><span>☰</span> 菜单</button>
      </div>
    </div>
    <div class="hud-bottom-left"><span><kbd>WASD</kbd><kbd>方向键</kbd> 移动</span><span><kbd>E</kbd><kbd>空格</kbd> 交互</span><span><kbd>Esc</kbd> 菜单</span><span><kbd>G</kbd> 唤墨</span></div>
    <div class="hud-bottom-right"><span class="party-label">行旅团</span><div class="party-strip">${partyHtml}</div></div>
  `;
}
function updateHud() {
  if (!state) return;
  // 不重建整个 HUD 也能刷新数值；简洁起见重新渲染。
  renderHud();
}

/* ---------------- 标题画面交互 ---------------- */
function renderTitleMenu() {
  savedState = loadState();
  const has = !!savedState;
  let html = '';
  if (has) {
    const c = CHAPTERS[savedState.chapter];
    const sub = `${c.label} · ${c.name}　Lv.${savedState.level}`;
    html += `<button class="title-btn title-btn-primary" data-action="title-continue">
      <span class="tb-icon">▸</span><span class="tb-main"><small>CONTINUE JOURNEY</small><b>继续书旅</b><em>${esc(sub)}</em></span></button>`;
    html += `<button class="title-btn title-btn-secondary" data-action="title-new"><span class="tb-icon">＋</span><span class="tb-main"><b>开始新书旅</b></span></button>`;
  } else {
    html += `<button class="title-btn title-btn-primary" data-action="title-new">
      <span class="tb-icon">▸</span><span class="tb-main"><small>BEGIN THE STORY</small><b>开始书旅</b><em>一段从空白书页开始的异世界冒险</em></span></button>`;
  }
  html += `<div class="title-minor">
    <button class="title-btn title-btn-minor" data-action="title-archive"><span>回声图鉴</span><i>✦</i></button>
    <button class="title-btn title-btn-minor" data-action="title-guide"><span>旅途指南</span><i>？</i></button>
  </div>`;
  els.titleMenu.innerHTML = html;
  els.titleSound.setAttribute('aria-label', meta.sound ? '关闭声音' : '开启声音');
  els.titleSound.classList.toggle('muted', !meta.sound);
  els.titleSound.innerHTML = meta.sound ? '<span>♪</span><small>音乐 开</small>' : '<span>×</span><small>音乐 关</small>';
  const endingsCount = meta.endings.filter(k => ENDINGS[k]).length;
  if (els.titleSaveInfo) els.titleSaveInfo.innerHTML = has
    ? `<span class="tiny-dot"></span>已记录书页 · 已见证结局 ${endingsCount}/3`
    : `<span class="tiny-dot"></span>原创单机等距体素冒险 · 自动存档`;
}
function openNewGameCreator() {
  if (mode !== 'title') return;
  openCharacterCreator((savedState && savedState.look) || DEFAULT_PLAYER_LOOK);
}
function showTitle() {
  clearHeldKeys();
  if (typeof isCharacterCreatorOpen === 'function' && isCharacterCreatorOpen()) closeCharacterCreator(false);
  if (state) { state = null; }
  savedState = loadState();
  applyPlayerLook((savedState && savedState.look) || DEFAULT_PLAYER_LOOK);
  setMode('title');
  renderTitleMenu();
  applyWorldTheme();
  Sound.setMusic('title');
}
function startNewGameConfirmed(look) {
  if (typeof isCharacterCreatorOpen === 'function' && isCharacterCreatorOpen()) closeCharacterCreator(false);
  state = newState();
  if (look) state.look = normalizePlayerLook(look);
  applyPlayerLook(state.look);
  savedState = null;
  menuCtx.selected = 'you';
  saveState();
  beginNewJourney();
}
async function beginNewJourney() {
  if (!state) return;
  els.fadeLayer.classList.add('show');
  Sound.unlock(); Sound.sfx('start');
  await wait(430);
  setupChapterRuntime(1);
  setMode('world');
  els.fadeLayer.classList.remove('show');
  updateHud();
  renderHud();
  if (!state.flags.intro1) {
    startDialogue(INTRO_SCRIPTS[1], { onEnd: () => { state.flags.intro1 = true; saveState(); updateHud(); } });
  }
}
function continueSavedGame() {
  state = loadState();
  if (!state) { toast('没有找到可以继续的书页。', 'warn'); renderTitleMenu(); return; }
  applyPlayerLook(state.look);
  savedState = JSON.parse(JSON.stringify(state));
  menuCtx.selected = state.party[0] || 'you';
  Sound.unlock(); Sound.sfx('open');
  setupChapterRuntime(state.chapter);
  setMode('world');
  updateHud();
  if (els.fadeLayer) { els.fadeLayer.classList.add('show'); setTimeout(() => els.fadeLayer.classList.remove('show'), 140); }
  resumePendingStory();
}
function resumePendingStory() {
  if (!state) return;
  if (!state.flags['intro' + state.chapter]) {
    startDialogue(INTRO_SCRIPTS[state.chapter], { onEnd: () => { state.flags['intro' + state.chapter] = true; saveState(); updateHud(); } });
    return;
  }
  if (state.chapter === 1 && state.stage === 'c1_first_pull' && state.gacha.total >= 10) {
    triggerAfterPullScene();
  }
}

/* ---------------- 章节切换 / 运行时地图 ---------------- */
function setupChapterRuntime(ch) {
  if (!state) return;
  const def = MAP_DEFS[ch];
  const p = state.pos && state.pos.x != null ? state.pos : cellPos(def.entry[0], def.entry[1]);
  state.pos = { x: p.x, y: p.y };
  if (!state.facing) state.facing = def.entryFacing || 'down';
  world.player.x = p.x; world.player.y = p.y; world.player.facing = state.facing;
  world.player.moving = false; world.player.walkTime = 0;
  world.paper = { x: p.x - 22, y: p.y - 42, flap: 0, init: true };
  world.safePos = { x: p.x, y: p.y };
  initNpcWorld(ch);
  const m = getMap(ch);
  world.camera.x = clamp(p.x - CAM_X_BIAS, 0, Math.max(0, def.w * 32 - 480));
  world.camera.y = clamp(p.y - CAM_Y_BIAS, 0, Math.max(0, def.h * 32 - 270));
  world.promptSig = ''; world.promptTimer = 0; world.saveTimer = 0; world.saveDirty = false; world.contactLock = 0;
  renderHud();
  applyWorldTheme();
  updateInteractPrompt(true);
}
async function goToChapter(to) {
  if (ui.transitioning || !state) return;
  ui.transitioning = true;
  clearHeldKeys();
  els.fadeLayer.classList.add('show');
  Sound.sfx('start');
  await wait(420);
  state.chapter = to;
  state.stage = CHAPTER_POST_INTRO_STAGE[to];
  const def = MAP_DEFS[to];
  state.pos = cellPos(def.entry[0], def.entry[1]);
  state.facing = def.entryFacing || 'down';
  setupChapterRuntime(to);
  saveState();
  setMode('world');
  updateHud();
  await wait(100);
  els.fadeLayer.classList.remove('show');
  ui.transitioning = false;
  if (!state.flags['intro' + to]) {
    startDialogue(INTRO_SCRIPTS[to], { onEnd: () => { state.flags['intro' + to] = true; saveState(); updateHud(); } });
  }
}
function getMap(ch) {
  if (runtimeMaps.has(ch)) return runtimeMaps.get(ch);
  const def = MAP_DEFS[ch], m = { ch, def, w: def.w, h: def.h, grid: def.terrain, buildings: [], props: [], decorSolids: [], lights: [], rawBuildings: def.buildings || [] };
  m.ground = renderGroundMap(ch, def);
  // 地形道具
  for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
    const t = def.terrain[y][x];
    if (t === '#') m.props.push({ kind: def.theme === 'library' ? 'bookshelf' : def.theme === 'tower' ? 'crystal' : 'tree', tx: x, ty: y, x: x * 32 + 16, y: y * 32 + 25, variant: (x * 7 + y * 3) % 3, sortY: y * 32 + 26 });
    if (t === 'R') m.props.push({ kind: def.theme === 'tower' ? 'pillar' : 'rock', tx: x, ty: y, x: x * 32 + 16, y: y * 32 + 25, variant: (x + y) % 2, sortY: y * 32 + 27 });
  }
  // 建筑
  for (const b of (def.buildings || [])) {
    m.buildings.push({ kind: 'building', def: b, sortY: (b.y + b.h) * 32 + 2, cx: (b.x + b.w / 2) * 32, baseY: (b.y + b.h) * 32 + 2 });
    const rect = { x0: b.x * 32, y0: b.y * 32 + 4, x1: (b.x + b.w) * 32, y1: (b.y + b.h) * 32 };
    m.buildings[m.buildings.length - 1].solid = rect;
    m.lights.push({ x: (b.x + b.w / 2) * 32 - 20, y: (b.y + b.h) * 32 - 64, r: 72, color: '255,204,112', a: .24 });
  }
  // 摆件与暖光
  for (const d of (def.decor || [])) {
    if (d.solid) m.decorSolids.push({ x: d.x * 32, y: d.y * 32 - 8, r: d.solid, type: d.type });
    if (d.type === 'altar') m.decorSolids.push({ x: d.x * 32, y: d.y * 32, r: 18, type: 'altar' });
    const lightCfg = {
      lamp: { y: -44, r: 62, c: '255,198,104', a: .28 }, lampBig: { y: -64, r: 105, c: '255,214,130', a: .36 },
      chandelier: { y: 20, r: 128, c: '255,204,127', a: .30 }, candelabra: { y: -50, r: 54, c: '255,188,101', a: .26 },
      starLamp: { y: -44, r: 70, c: '167,210,236', a: .30 }, altar: { y: -44, r: 92, c: '255,232,163', a: .34 }
    }[d.type];
    if (lightCfg) m.lights.push({ x: d.x * 32, y: d.y * 32 + lightCfg.y, r: d.glow || lightCfg.r, color: lightCfg.c, a: lightCfg.a });
  }
  runtimeMaps.set(ch, m);
  return m;
}
function posOf(tx, ty) { return cellPos(tx, ty); }
function entityPos(e) { return cellPos(e.tx, e.ty); }
function isBarrierActive() {
  if (!state || state.chapter !== 1) return false;
  const b = MAP_DEFS[1].barrier;
  return !!b && b.untilStages.includes(state.stage);
}
function currentExit(id) { return (MAP_DEFS[state.chapter].exits || []).find(e => e.id === id); }

/* ---------------- 输入与主循环 ---------------- */
function onKeyDown(e) {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(e.key)) e.preventDefault();
  if (e.repeat) return;
  if (k === 'Escape' && pendingConfirm) { closeConfirm(); Sound.sfx('cancel'); return; }
  if (k === 'Enter' && pendingConfirm) { $('[data-action="confirm-yes"]', els.confirmRoot)?.click(); return; }
  Sound.unlock();
  if (typeof isCharacterCreatorOpen === 'function' && isCharacterCreatorOpen()) {
    if (k === 'Escape') { closeCharacterCreator(true); Sound.sfx('cancel'); }
    return;
  }
  if (mode === 'title') {
    if (k === 'Enter') { if (savedState) continueSavedGame(); else startNewGame(); }
    return;
  }
  if (mode === 'dialogue') {
    if (e.key === ' ' || e.key === 'Enter') { advanceDialogue(); return; }
    if (/^[1-4]$/.test(k)) { selectDialogueChoice(parseInt(k) - 1); return; }
    return;
  }
  if (mode === 'world') {
    if (k === 'e' || k === ' ' || k === 'Enter') { interact(); return; }
    if (k === 'Escape') { openMenu('roster', false); return; }
    if (k === 'g') { openGacha(); return; }
    input.keys[k] = true;
    return;
  }
  if (mode === 'menu') {
    if (k === 'Escape') { closeMenu(); return; }
    return;
  }
  if (mode === 'gacha') {
    if (k === 'Escape') {
      if (gacha.sub) { gacha.sub = null; renderGacha(); Sound.sfx('close'); }
      else if (gacha.results) { acceptGachaResults(); }
      else closeGacha();
    }
    return;
  }
  if (mode === 'battle') {
    if (!battle) return;
    if (/^[1-4]$/.test(k)) { const acts = ['basic', 'skill', 'defend', 'item']; chooseBattleAction(acts[parseInt(k) - 1]); }
    if (e.key === 'Tab') { cycleBattleTarget(); }
    return;
  }
  if (mode === 'ending') {
    if (k === 'Escape') { enterWorldAfterEnding(); }
  }
}
function onKeyUp(e) {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  delete input.keys[k];
}
function isKey(...ks) { return ks.some(k => !!input.keys[k]); }
function onPointerDown(e) {
  Sound.unlock();
}

let dialogue = null;
let dialogueSeq = 0;
let battle = null;

/* ============================================================
 * 探索：移动、碰撞、交互
 * ============================================================ */
function canStandEnv(x, y) {
  if (!state) return false;
  const m = getMap(state.chapter);
  const pts = [[x - 7, y - 3], [x + 7, y - 3], [x - 7, y + 6], [x + 7, y + 6], [x, y + 8]];
  for (const [px, py] of pts) {
    const tx = Math.floor(px / 32), ty = Math.floor(py / 32);
    if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return false;
    const t = m.grid[ty][tx];
    if (t === '#' || t === 'R' || t === '~' || t === 'W' || t === 'x') return false;
    for (const b of m.buildings) {
      const s = b.solid;
      if (px > s.x0 && px < s.x1 && py > s.y0 && py < s.y1) return false;
    }
    for (const s of m.decorSolids) {
      const dx = px - s.x, dy = py - s.y;
      if (dx * dx + dy * dy < s.r * s.r) return false;
    }
    if (state.chapter === 1 && isBarrierActive()) {
      if (px > 22 * 32 - 2 && px < 24 * 32 + 2 && py > 10 * 32 + 10 && py < 13 * 32 + 8) return false;
    }
  }
  return true;
}
function canStand(x, y) {
  if (!canStandEnv(x, y)) return false;
  const def = MAP_DEFS[state.chapter];
  // NPC 也有小小的碰撞体
  for (const n of (def.npcs || [])) {
    const p = npcCurrentPos(n), dx = x - p.x, dy = y - (p.y - 3);
    if (dx * dx + dy * dy < 13 * 13) return false;
  }
  return true;
}
function initNpcWorld(ch) {
  const def = MAP_DEFS[ch];
  npcWorld.chapter = ch;
  npcWorld.list = [];
  npcWorld.byId = new Map();
  for (const n of (def.npcs || [])) {
    const p = entityPos(n), cfg = NPC_WALK_CONFIG[n.id] || NPC_WALK_DEFAULT;
    const item = {
      id: n.id, def: n, x: p.x, y: p.y, homeX: p.x, homeY: p.y,
      facing: n.facing || 'down', moving: false, walkTime: 0, moveTime: 0,
      pause: .35 + Math.random() * 1.05, ix: 0, iy: 0,
      speed: cfg.speed, radius: cfg.radius, stop: cfg.stop, pauseMin: cfg.pauseMin, pauseMax: cfg.pauseMax
    };
    npcWorld.list.push(item);
    npcWorld.byId.set(item.id, item);
  }
}
function npcWalkInfo(n) {
  if (!state || !n || npcWorld.chapter !== state.chapter) return null;
  return npcWorld.byId.get(n.id) || null;
}
function npcCurrentPos(n) {
  const live = npcWalkInfo(n);
  return live ? { x: live.x, y: live.y } : entityPos(n);
}
function npcDirVector(ix, iy) {
  let dx = ix + iy, dy = -ix + iy;
  const len = Math.hypot(dx, dy);
  return len ? [dx / len, dy / len] : [0, 0];
}
function npcFacingFromScreen(ix, iy) {
  if (Math.abs(ix) >= Math.abs(iy)) return ix > 0 ? 'right' : ix < 0 ? 'left' : 'down';
  return iy > 0 ? 'down' : 'up';
}
function npcFacingToward(x, y, tx, ty) {
  const dx = tx - x, dy = ty - y, sx = dx - dy, sy = dx + dy;
  if (Math.abs(sx) >= Math.abs(sy)) return sx > 0 ? 'right' : sx < 0 ? 'left' : 'down';
  return sy > 0 ? 'down' : 'up';
}
function canNpcMoveTo(x, y, self) {
  if (!canStandEnv(x, y)) return false;
  const p = world.player, gap = self.id === 'tuanzi' ? 15 : 20;
  if (Math.hypot(x - p.x, y - (p.y - 3)) < gap) return false;
  for (const other of npcWorld.list) {
    if (other.id === self.id) continue;
    if (Math.hypot(x - other.x, y - (other.y - 3)) < 23) return false;
  }
  return true;
}
function npcPickDirection(n) {
  const hx = n.homeX - n.x, hy = n.homeY - n.y, dist = Math.hypot(hx, hy);
  let homeDir = null;
  if (dist > n.radius * .72) {
    const sx = hx - hy, sy = hx + hy, ax = Math.abs(sx), ay = Math.abs(sy), mx = Math.max(ax, ay) || 1;
    const ix = ax > mx * .35 ? Math.sign(sx) : 0, iy = ay > mx * .35 ? Math.sign(sy) : 0;
    if (ix || iy) homeDir = [ix, iy];
  }
  let chosen = null;
  for (let tries = 0; tries < 10; tries++) {
    let d;
    if (homeDir && tries < 3) d = homeDir;
    else d = NPC_WALK_DIRS[Math.floor(Math.random() * NPC_WALK_DIRS.length)];
    const [dx, dy] = npcDirVector(d[0], d[1]);
    if (canNpcMoveTo(n.x + dx * 8, n.y + dy * 8, n)) { chosen = d; break; }
  }
  if (!chosen) chosen = homeDir || NPC_WALK_DIRS[Math.floor(Math.random() * NPC_WALK_DIRS.length)];
  n.ix = chosen[0]; n.iy = chosen[1];
  n.moving = true; n.moveTime = 1.15 + Math.random() * 2.0; n.walkTime = 0;
  n.facing = npcFacingFromScreen(n.ix, n.iy);
}
function updateNpcs(dt) {
  if (!state || !npcWorld.list.length) return;
  if (npcWorld.chapter !== state.chapter) initNpcWorld(state.chapter);
  if (ui.transitioning) return;
  const p = world.player;
  for (const n of npcWorld.list) {
    const nearPlayer = Math.hypot(p.x - n.x, p.y - n.y) < n.stop;
    if (nearPlayer) {
      if (n.moving) { n.moving = false; n.walkTime = 0; }
      n.facing = npcFacingToward(n.x, n.y, p.x, p.y - 3);
      n.pause = Math.max(n.pause, .22);
      continue;
    }
    if (n.moving) {
      const [dx, dy] = npcDirVector(n.ix, n.iy), step = n.speed * dt;
      let moved = false;
      if (canNpcMoveTo(n.x + dx * step, n.y, n)) { n.x += dx * step; moved = true; }
      if (canNpcMoveTo(n.x, n.y + dy * step, n)) { n.y += dy * step; moved = true; }
      n.moveTime -= dt;
      if (moved) n.walkTime += dt;
      else { n.moving = false; n.walkTime = 0; n.pause = .35 + Math.random() * .65; }
      if (Math.hypot(n.x - n.homeX, n.y - n.homeY) > n.radius) { n.moving = false; n.walkTime = 0; n.pause = .45 + Math.random() * .55; }
      if (n.moving && n.moveTime <= 0) { n.moving = false; n.walkTime = 0; n.pause = (n.pauseMin + Math.random() * (n.pauseMax - n.pauseMin)) * .8; }
    } else {
      n.pause -= dt;
      if (n.pause <= 0) npcPickDirection(n);
    }
  }
}
function updateWorld(dt) {
  if (!state) return;
  const m = getMap(state.chapter), p = world.player;
  // 等距视角：方向键 / WASD 按屏幕方向移动，再换算为地图的 x/y
  let ix = 0, iy = 0;
  if (isKey('w', 'ArrowUp')) iy -= 1;
  if (isKey('s', 'ArrowDown')) iy += 1;
  if (isKey('a', 'ArrowLeft')) ix -= 1;
  if (isKey('d', 'ArrowRight')) ix += 1;
  let dx = ix + iy, dy = -ix + iy;
  const moving = ix !== 0 || iy !== 0;
  p.moving = moving;
  if (moving) {
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const speed = 108;
    const nx = p.x + dx * speed * dt, ny = p.y + dy * speed * dt;
    let moved = false;
    if (canStand(nx, p.y)) { p.x = nx; moved = true; }
    if (canStand(p.x, ny)) { p.y = ny; moved = true; }
    if (Math.abs(ix) >= Math.abs(iy)) p.facing = ix > 0 ? 'right' : ix < 0 ? 'left' : p.facing;
    else p.facing = iy > 0 ? 'down' : 'up';
    if (moved) {
      p.walkTime += dt; world.stepTimer += dt;
      if (world.stepTimer > 0.27) { world.stepTimer = 0; Sound.sfx('step'); }
      state.pos = { x: p.x, y: p.y }; state.facing = p.facing; world.saveDirty = true;
    }
  } else { p.walkTime = 0; world.stepTimer = 0; }
  if (state.pos.x !== p.x || state.pos.y !== p.y) { state.pos = { x: p.x, y: p.y }; state.facing = p.facing; }
  updateNpcs(dt);

  // 相机
  const camTX = clamp(p.x - CAM_X_BIAS, 0, Math.max(0, m.w * 32 - 480));
  const camTY = clamp(p.y - CAM_Y_BIAS, 0, Math.max(0, m.h * 32 - 270));
  const k = Math.min(1, dt * 7);
  world.camera.x += (camTX - world.camera.x) * k;
  world.camera.y += (camTY - world.camera.y) * k;
  // 小页跟随
  const side = p.facing === 'left' || p.facing === 'right' ? (p.facing === 'left' ? 25 : -25) : -24;
  const tx = p.x + side + Math.sin(sceneTime * 1.7) * 4, ty = p.y - 37 + Math.sin(sceneTime * 2.3) * 3;
  world.paper.x += (tx - world.paper.x) * Math.min(1, dt * 4.2);
  world.paper.y += (ty - world.paper.y) * Math.min(1, dt * 4.2);
  world.paper.flap = Math.floor(sceneTime * 2.2) % 2;
  // 自动存档（移动过程中定时记录）
  if (world.saveDirty) {
    world.saveTimer += dt;
    if (world.saveTimer > 1.8) { world.saveTimer = 0; world.saveDirty = false; saveState(); }
  }
  // 安全点
  let danger = false;
  for (const e of (m.def.enemies || [])) {
    if (state.defeated[e.id]) continue;
    const ep = entityPos(e), dd = Math.hypot(p.x - ep.x, p.y - ep.y);
    if (e.boss ? dd < 110 : dd < 80) { danger = true; break; }
  }
  if (!danger) world.safePos = { x: p.x, y: p.y };
  // 触碰游荡敌人
  if (!ui.transitioning) {
    for (const e of (m.def.enemies || [])) {
      if (e.boss || state.defeated[e.id]) continue;
      const ep = entityPos(e);
      if (Math.hypot(p.x - ep.x, p.y - ep.y) < 23 && performance.now() > world.contactLock) {
        world.contactLock = performance.now() + 1800;
        clearHeldKeys();
        engageRoamingEnemy(e);
        break;
      }
    }
  }
  // 交互提示节流刷新
  world.promptTimer += dt;
  if (world.promptTimer > 0.08) { world.promptTimer = 0; updateInteractPrompt(); }
}

function nearestInteractable() {
  if (!state) return null;
  const ch = state.chapter, def = MAP_DEFS[ch], p = world.player, list = [];
  const addAt = (id, wx, wy, label, action, extraY = -4) => {
    const d = Math.hypot(p.x - wx, p.y - (wy + extraY));
    if (d <= 50) list.push({ id, label, action, dist: d });
  };
  const add = (id, tx, ty, label, action, extraY = -4) => {
    const pos = cellPos(tx, ty); addAt(id, pos.x, pos.y, label, action, extraY);
  };
  for (const n of (def.npcs || [])) { const q = npcCurrentPos(n); addAt('npc_' + n.id, q.x, q.y, `与 ${SPEAKERS[n.id].name} 交谈`, () => talkNpc(n.id)); }
  for (const c of (def.chests || [])) if (!state.chests[c.id]) add('chest_' + c.id, c.tx, c.ty, '打开宝箱', () => openChest(c));
  for (const e of (def.enemies || [])) if (e.boss && !state.defeated[e.id]) add('boss_' + e.id, e.tx, e.ty, '挑战 ' + ENEMY_DEFS[e.kind].name, () => interactBoss(e), -10);
  for (const x of (def.exits || [])) {
    const open = state.stage === x.needsStage;
    add('exit_' + x.id, x.tx, x.ty, open ? `前往 ${x.name}` : '查看 光门', () => useExit(x), -6);
  }
  if (ch === 1 && isBarrierActive()) add('inkwall', 22, 11, '检查 墨色帷幕', inspectBarrier, -4);
  for (const mem of (def.memories || [])) if (!state.memories[mem.id]) add('mem_' + mem.id, mem.tx, mem.ty, '触碰 回声残响', () => examineMemory(mem), -6);
  if (def.altar) add('altar', def.altar.tx, def.altar.ty, state.stage === 'c4_done' ? '触碰 空白书页' : '查看 空白书页', interactAltar, -6);
  list.sort((a, b) => a.dist - b.dist);
  return list[0] || null;
}
function updateInteractPrompt(force = false) {
  if (mode !== 'world' || !state) { els.interactPrompt.classList.add('hidden'); world.promptSig = ''; return; }
  const near = nearestInteractable();
  const sig = near ? near.id + '|' + near.label : '';
  if (!force && sig === world.promptSig) return;
  world.promptSig = sig;
  if (!near) { els.interactPrompt.classList.add('hidden'); els.interactPrompt.innerHTML = ''; return; }
  els.interactPrompt.classList.remove('hidden');
  els.interactPrompt.innerHTML = `<kbd>E</kbd><span>${esc(near.label)}</span>`;
}
function interact() {
  if (mode !== 'world' || ui.transitioning || pendingConfirm) return;
  const near = nearestInteractable();
  if (!near) return;
  Sound.sfx('confirm');
  clearHeldKeys();
  near.action();
}
function grantReward(reward) {
  if (!reward || !state) return;
  if (reward.crystals) state.crystals += reward.crystals;
  if (reward.herb) state.inventory.herb = (state.inventory.herb || 0) + reward.herb;
}
function openChest(chest) {
  if (state.chests[chest.id]) return;
  state.chests[chest.id] = true;
  grantReward(chest.reward);
  Sound.sfx('chest');
  saveState(); updateHud(); updateInteractPrompt(true);
  const r = chest.reward;
  toast(`打开宝箱：墨晶 +${r.crystals || 0}${r.herb ? ` · 疗伤草 ×${r.herb}` : ''}`, 'reward', '✦');
}
function quickDialogue(speaker, text, onEnd) {
  startDialogue([say(speaker, text)], { onEnd });
}
function inspectBarrier() {
  if (state.stage === 'c1_find_azhu') quickDialogue('xiaoye', '墨色的帷幕挡住了木桥。我们先去镇中心广场找阿烛婆婆吧！');
  else quickDialogue('xiaoye', '墨色的帷幕还在轻轻呼吸。先去「唤墨」，让万卷灯唤回同伴吧！');
}
function useExit(exit) {
  if (state.stage === exit.needsStage) { goToChapter(exit.to); return; }
  quickDialogue('xiaoye', exit.locked);
}
function examineMemory(mem) {
  const extras = {
    mem_courtyard: '……伊岚前辈的字，原来一直留在这里。',
    mem_dais: '嘿嘿，这一定是以前的旅伴写给我的！',
    mem_east: '嗯！把这句话记下来，送给下一位翻开书的人。'
  };
  startDialogue([say('旁白', mem.text), say('xiaoye', extras[mem.id] || '……好温柔的一段回声。')], {
    onEnd: () => {
      if (!state.memories[mem.id]) {
        state.memories[mem.id] = true; grantReward({ crystals: mem.reward });
        saveState(); updateHud(); updateInteractPrompt(true);
        Sound.sfx('coin'); toast(`回声残响 · 墨晶 +${mem.reward}`, 'reward', '✦');
      }
    }
  });
}
function interactAltar() {
  if (state.stage !== 'c4_done') { quickDialogue('xiaoye', '空白书页被一道墨色的封印笼罩着。先面对伊岚，把最后一页写到这里吧。'); return; }
  startDialogue(FINAL_CHOICE_SCRIPT, {
    onEnd: () => { state.stage = 'c4_done'; saveState(); showEnding(state.flags.ending || 'home'); }
  });
}

/* ---------------- NPC 剧情 ---------------- */
function talkNpc(id) {
  if (id === 'azhu') {
    if (state.stage === 'c1_find_azhu') {
      const script = [
        say('azhu', '……你身上的墨味，和三十年前那孩子一模一样。'),
        say('you', '婆婆，您知道回去的方法吗？'),
        say('azhu', '回去的路被写在三枚书签上。可第一枚，已经被镇东草甸的「吞字兽」吞进了肚子。'),
        say('azhu', '孩子，墨弥亚不会把一个空手的人送到终点。先让万卷灯替你唤回几位同伴吧。'),
        say('azhu', '拿着这些墨晶，去「唤墨」——那不是命令谁为你而战，而是认真念出某个名字。'),
        say('xiaoye', '哇，是整整十次唤墨的墨晶！点右上角的「唤墨」就能开始！'),
        say('azhu', '记住，回声不是兵器。他们只是被某个人认真写下的名字。'),
        say('you', '我该把回声当作什么？', {
          choices: [
            { text: '认真回应每一个名字', flag: ['azhu_attitude', 'kind'], reply: [say('azhu', '那你一定能听见书页之外的声音。')] },
            { text: '只要能帮我回家就好', flag: ['azhu_attitude', 'pragmatic'], reply: [say('azhu', '……那就别忘了，在名字背后，也有人在等灯亮起。')] }
          ]
        })
      ];
      startDialogue(script, {
        onEnd: () => {
          if (state.stage === 'c1_find_azhu') {
            state.flags.azhu_met = true; state.stage = 'c1_first_pull';
            grantReward({ crystals: 1600 });
            saveState(); updateHud();
            Sound.sfx('coin');
            toast('获得 1600 墨晶 · 已解锁「唤墨」', 'reward', '◆');
          }
        }
      });
    } else if (state.stage === 'c1_first_pull') {
      startDialogue([
        say('azhu', state.gacha.total >= 10 ? '万卷灯已经回应过你了。去吧，孩子。' : '点开右上角的「唤墨」，让万卷灯听见你的声音。累计十次唤墨，就能听见回应。'),
        say('xiaoye', '十连或单抽都可以，凑满十次就行啦！')
      ]);
    } else if (state.stage === 'c1_beast') {
      startDialogue([
        say('azhu', '吞字兽就在东边木桥后的草甸上。它吞掉的字越多，就越怕被真正念出的名字。'),
        say('azhu', '带上会用火的伙伴，量力而行。木桥上的墨帘已经散去了。')
      ]);
    } else {
      startDialogue([say('azhu', '别怕，孩子。阿烛婆婆的灯一直亮着。等你把故事写完。')]);
    }
    return;
  }
  if (id === 'tuanzi') {
    if (!state.flags.tuanzi_gift) {
      startDialogue([
        say('tuanzi', '喵～新面孔。阿烛婆婆的客人，就是团子的客人。'),
        say('tuanzi', '这些疗伤草和一点墨晶给你。别让同伴受伤喵。'),
        say('xiaoye', '团子掌柜是墨灯书屋最厉害的账房先生！虽然它只会按爪印。')
      ], { onEnd: () => {
        if (!state.flags.tuanzi_gift) {
          state.flags.tuanzi_gift = true; grantReward({ herb: 2, crystals: 100 });
          saveState(); updateHud(); Sound.sfx('coin');
          toast('团子的礼物：墨晶 +100 · 疗伤草 ×2', 'reward', '◆');
        }
      } });
    } else {
      startDialogue([say('tuanzi', '喵。万卷灯喜欢认真念出名字的人。也喜欢给团子带小鱼干的人。'), say('xiaoye', '……我们下次一定带！')]);
    }
    return;
  }
  if (id === 'ali') {
    if (!state.flags.ali_gift) {
      startDialogue([
        say('ali', '我是阿栎，负责点亮镇上的路灯。昨晚广场的灯忽然全灭了，害我修了好久！'),
        say('ali', '你们要出镇吗？这些墨晶拿着吧，是我攒下来换新灯罩的。'),
        say('you', '谢谢。灯罩的钱，我们以后想办法还你。'),
        say('ali', '嘿嘿，那你们可要平平安安地回来呀！')
      ], { onEnd: () => {
        if (!state.flags.ali_gift) {
          state.flags.ali_gift = true; grantReward({ crystals: 120 });
          saveState(); updateHud(); Sound.sfx('coin');
          toast('阿栎的心意：墨晶 +120', 'reward', '◆');
        }
      } });
    } else {
      startDialogue([say('ali', '等你们回来的时候，我要把镇上的灯全点上，给你们照路！')]);
    }
    return;
  }
  if (id === 'wend') {
    if (!state.flags.wend_gift) {
      startDialogue([
        say('wend', '外乡人？好多年没见过还带着墨灯味道的旅人了。'),
        say('wend', '我叫温德，替风铃原看着这些风车。风停的那年，伊岚还是个爱笑的孩子——他说要替所有人把故事写到最好的结局。'),
        say('wend', '后来他去了星台，再回来时，连自己的名字都忘了。'),
        say('xiaoye', '温德大叔……第二枚书签在风车台上，对吗？'),
        say('wend', '在。被那个戴白面具的巡林人守着。拿着这些墨晶吧，愿风替你们把名字带回来。')
      ], { onEnd: () => {
        if (!state.flags.wend_gift) {
          state.flags.wend_gift = true; grantReward({ crystals: 200 });
          saveState(); updateHud(); Sound.sfx('coin');
          toast('温德的祝福：墨晶 +200', 'reward', '◆');
        }
      } });
    } else if (state.stage === 'c2_leave') {
      startDialogue([
        say('wend', '听，风车又转起来了……谢谢你们，把伊岚的名字带回来了一点。'),
        say('wend', '北边的古道通向沉钟书库。记住，孩子：风只能送人到岔路口，路得自己选。')
      ]);
    } else {
      startDialogue([
        say('wend', '风车台下那个白色的身影，就是巡林人。'),
        say('wend', '别害怕。他从前也和你一样，是个会为了故事掉眼泪的人。')
      ]);
    }
    return;
  }
  if (id === 'lizi') {
    if (!state.flags.lizi_gift) {
      startDialogue([
        say('lizi', '你听见了吗？这些风铃已经很多年没响过了。'),
        say('lizi', '我叫栗子，是修铃铛的。巡林人每天黄昏都会来风车台站一会儿，像在等谁回家。'),
        say('lizi', '这些墨晶给你们。等风铃再响起来，我给你们打一对最好的铃铛！')
      ], { onEnd: () => {
        if (!state.flags.lizi_gift) {
          state.flags.lizi_gift = true; grantReward({ crystals: 200 });
          saveState(); updateHud(); Sound.sfx('coin');
          toast('栗子的心意：墨晶 +200', 'reward', '◆');
        }
      } });
    } else if (state.stage === 'c2_leave') {
      startDialogue([say('lizi', '叮铃——你听！风铃真的响了！谢谢你们！')]);
    } else {
      startDialogue([say('lizi', '风车台的风铃下面，就是那个戴白面具的人。他其实……一点也不吓人。')]);
    }
    return;
  }
  if (id === 'atika') {
    if (state.stage === 'c3_keeper') {
      const script = [
        say('atika', '嘘——别惊动上层的「校订」。每一本书都在睡觉，只有那口裂钟醒着。'),
        say('you', '我们在找第三枚书签。'),
        say('atika', '「第三折：终章」。它被蜡封在禁阅区的巨像心口。'),
        say('atika', '那尊巨像，原本是伊岚留下的「第一稿」。后来，被执念一层层封住了。'),
        say('xiaoye', '伊岚？我们刚刚在风铃原见过他！'),
        say('atika', '……那样的话，他离「空白」已经很近了。'),
        say('atika', '先回答我，补页人：如果真相会伤到书里的每一个人，你还要翻开最后一页吗？'),
        say('you', '……', {
          choices: [
            { text: '书里的痛，也该被听见。', flag: ['library_choice', 'listen'], reply: [say('atika', '……那就带着耳朵去读。别只带着笔。')] },
            { text: '先让还在等待的人醒来。', flag: ['library_choice', 'wake'], reply: [say('atika', '很温柔的回答。但愿温柔也能成为你的剑。')] }
          ]
        }),
        say('atika', '东侧禁阅区的蜡封巨像，怕潮水与星辉。第三枚书签，就在它心口。')
      ];
      startDialogue(script, {
        onEnd: () => {
          if (state.stage === 'c3_keeper') {
            state.stage = 'c3_boss'; saveState(); updateHud();
            toast('新目标：进入东侧禁阅区，击败蜡封巨像', 'info', '✦');
          }
        }
      });
    } else if (state.stage === 'c3_boss') {
      startDialogue([
        say('atika', '去东侧禁阅区。那尊蜡像会用火焰封住你的退路——水与星辉，是它最讨厌的东西。'),
        say('xiaoye', '大厅右边的书架墙中间有门洞，穿过地毯一直往东就能到！')
      ]);
    } else {
      startDialogue([
        say('atika', '台阶已经打开了。裂钟响过一声，像在替谁道别。'),
        say('atika', '记住，读书的人，也是故事的一部分。')
      ]);
    }
    return;
  }
  if (id === 'zhuzhu') {
    if (!state.flags.zhuzhu_gift) {
      startDialogue([
        say('zhuzhu', '我是负责点蜡烛的小烛！这里的书太老了，不点灯就会偷偷打瞌睡。'),
        say('zhuzhu', '禁阅区的大块头很怕水哦！要是有会用潮汐的同伴，一定要带上！'),
        say('zhuzhu', '这些是给勇敢旅人的补给，快收下吧！')
      ], { onEnd: () => {
        if (!state.flags.zhuzhu_gift) {
          state.flags.zhuzhu_gift = true; grantReward({ crystals: 160, herb: 1 });
          saveState(); updateHud(); Sound.sfx('coin');
          toast('小烛的补给：墨晶 +160 · 疗伤草 ×1', 'reward', '◆');
        }
      } });
    } else {
      startDialogue([say('zhuzhu', '蜡烛会一直亮着的。你们回来的时候，记得给我讲讲外面的故事呀。')]);
    }
    return;
  }
  quickDialogue('旁白', '……对方只是安静地对你点了点头。');
}

/* ============================================================
 * 对话系统
 * ============================================================ */
function startDialogue(script, opts = {}) {
  if (!script || !script.length) { if (opts.onEnd) opts.onEnd(); return; }
  if (dialogue && dialogue.timer) clearInterval(dialogue.timer);
  dialogue = { script: script.map(e => Object.assign({}, e)), index: 0, onEnd: opts.onEnd || null, timer: null, typing: false, chars: [], entryDone: false, seq: ++dialogueSeq };
  setMode('dialogue');
  clearHeldKeys();
  Sound.sfx('open');
  renderDialogueEntry();
}
function _speakerMarkup(id) {
  if (id === '旁白' || !SPEAKERS[id]) return `<div class="dialogue-portrait narrator-portrait"><div class="narr-glyph">✦</div><div class="narr-book"></div></div>`;
  const sp = SPEAKERS[id];
  return `<div class="dialogue-portrait"><img src="${speakerPortraitUrl(sp)}" alt="${esc(sp.name)}"></div>`;
}
function renderDialogueEntry() {
  if (!dialogue) return;
  const entry = dialogue.script[dialogue.index];
  if (!entry) { closeDialogue(); return; }
  const isNarr = !entry.speaker || entry.speaker === '旁白' || !SPEAKERS[entry.speaker];
  const sp = isNarr ? { name: '旁白', color: '#c5b99d' } : SPEAKERS[entry.speaker];
  dialogue.entryDone = false;
  els.dialogueLayer.innerHTML = `<div class="dialogue-scrim"></div>
    <div class="dialogue-wrap">
      <div class="dialogue-choices hidden" id="dialogue-choices"></div>
      <div class="dialogue-box ${isNarr ? 'dialogue-narrator' : ''}">
        ${_speakerMarkup(entry.speaker)}
        <div class="dialogue-content">
          <div class="dialogue-head">
            <span class="dialogue-name" style="color:${sp.color || '#f3dfb6'}">${esc(sp.name || '旁白')}</span>
            ${sp.role ? `<span class="dialogue-role">${esc(sp.role)}</span>` : ''}
          </div>
          <div class="dialogue-text" id="dialogue-text"></div>
          <div class="dialogue-foot"><span class="dialogue-hint" id="dialogue-hint">点击 / 空格 继续</span><span class="dialogue-next-arrow">▾</span></div>
        </div>
      </div>
    </div>`;
  const textEl = $('#dialogue-text', els.dialogueLayer);
  dialogue.chars = Array.from(String(entry.text || ''));
  let i = 0;
  dialogue.typing = true;
  textEl.textContent = '';
  if (dialogue.timer) clearInterval(dialogue.timer);
  dialogue.timer = setInterval(() => {
    if (!dialogue) return;
    i = Math.min(dialogue.chars.length, i + 1);
    textEl.textContent = dialogue.chars.slice(0, i).join('');
    if (i % 5 === 0) Sound.sfx('text');
    if (i >= dialogue.chars.length) finishDialogueTyping();
  }, 18);
  if (!dialogue.chars.length) finishDialogueTyping();
}
function finishDialogueTyping() {
  if (!dialogue) return;
  if (dialogue.timer) { clearInterval(dialogue.timer); dialogue.timer = null; }
  dialogue.typing = false; dialogue.entryDone = true;
  const entry = dialogue.script[dialogue.index];
  const textEl = $('#dialogue-text', els.dialogueLayer);
  if (textEl && entry) textEl.textContent = String(entry.text || '');
  if (entry && entry.choices && !entry._chosen) renderDialogueChoices(entry);
  const hint = $('#dialogue-hint', els.dialogueLayer);
  if (hint && entry && entry.choices && !entry._chosen) hint.textContent = '请选择你的回答';
}
function renderDialogueChoices(entry) {
  const box = $('#dialogue-choices', els.dialogueLayer);
  if (!box) return;
  box.classList.remove('hidden');
  box.innerHTML = entry.choices.map((c, i) => `<button class="dialogue-choice" data-action="dialogue-choice" data-index="${i}"><span class="choice-key">${i + 1}</span><span>${esc(c.text)}</span><span class="choice-arrow">▸</span></button>`).join('');
}
function advanceDialogue() {
  if (!dialogue) return;
  if (dialogue.typing) { finishDialogueTyping(); return; }
  const entry = dialogue.script[dialogue.index];
  if (entry && entry.choices && !entry._chosen) return;
  dialogue.index++;
  if (dialogue.index >= dialogue.script.length) closeDialogue();
  else { Sound.sfx('next'); renderDialogueEntry(); }
}
function selectDialogueChoice(idx) {
  if (!dialogue || !dialogue.entryDone) return;
  const entry = dialogue.script[dialogue.index];
  if (!entry || !entry.choices || entry._chosen) return;
  const c = entry.choices[idx];
  if (!c) return;
  entry._chosen = true;
  if (c.flag) state.flags[c.flag[0]] = c.flag[1];
  if (c.reward) grantReward(c.reward);
  if (Array.isArray(c.reply) && c.reply.length) dialogue.script.splice(dialogue.index + 1, 0, ...c.reply.map(e => Object.assign({}, e)));
  Sound.sfx('confirm');
  dialogue.index++;
  if (dialogue.index >= dialogue.script.length) closeDialogue();
  else renderDialogueEntry();
}
function closeDialogue() {
  if (!dialogue) return;
  if (dialogue.timer) clearInterval(dialogue.timer);
  const cb = dialogue.onEnd;
  dialogue = null;
  els.dialogueLayer.innerHTML = '';
  if (mode === 'dialogue') setMode(state ? 'world' : 'title');
  if (cb) cb();
}

/* ============================================================
 * 世界场景绘制
 * ============================================================ */
let _towerVoidBg = null;
function _drawTowerVoid(ctx, time) {
  if (!_towerVoidBg) {
    const cv = _mc(480, 270), c = cv.getContext('2d');
    _ditherSky(c, 480, 270, ['#050c20', '#0a1935', '#142a4d', '#27345e', '#3e386e', '#54427a'], 2, 24);
    for (let i = 0; i < 220; i++) {
      const x = _hash(i, 3, 2) * 480, y = _hash(i, 7, 8) * 270, b = _hash(i, 2, 5);
      _px(c, x, y, b > .9 ? 2 : 1, b > .9 ? 2 : 1, b > .6 ? '#f2dfae' : b > .25 ? '#b2c5e6' : '#7188b8');
    }
    for (let i = 0; i < 68; i++) {
      const t = i / 68, x = 10 + t * 460, y = 158 - Math.sin(t * 4.5) * 34 + Math.sin(t * 12) * 10;
      c.globalAlpha = .06 + _hash(i, 4, 3) * .12; _ell(c, x, y, 24 + _hash(i, 2, 6) * 22, 5 + _hash(i, 5, 1) * 3, i % 2 ? '#8a79c8' : '#5d9cba');
    }
    c.globalAlpha = 1;
    // 远处的巨大缺页月轮
    _ell(c, 398, 64, 47, 47, '#4a5884'); _ell(c, 397, 63, 44, 44, '#7b86ac'); _ell(c, 393, 59, 38, 38, '#a1a7c2');
    _poly(c, [[414, 21], [437, 49], [436, 78], [419, 70], [425, 50], [408, 43]], '#152443');
    _line(c, 394, 24, 402, 37, '#d6c997', 1); _line(c, 402, 37, 397, 50, '#d6c997', 1); _line(c, 397, 50, 410, 58, '#d6c997', 1);
    for (let i = 0; i < 8; i++) _px(c, 371 + _hash(i, 2, 3) * 42, 46 + _hash(i, 5, 4) * 34, 3, 2, '#8a93b3');
    // 遥远处漂浮的星台碎片
    for (const [fx, fy, fw] of [[78, 78, 48], [166, 48, 30], [281, 100, 38], [450, 176, 36]]) {
      _poly(c, [[fx - fw / 2, fy], [fx + fw / 2, fy], [fx + fw * .16, fy + 18], [fx, fy + 12], [fx - fw * .25, fy + 20], [fx - fw * .36, fy + 8]], '#1c2748');
      _ell(c, fx, fy, fw / 2, 5, '#46527b'); _ell(c, fx - 4, fy - 2, fw * .22, 2.5, '#7f8ab0'); _px(c, fx - 4, fy - 17, 2, 16, '#9ea9c9'); _px(c, fx - 8, fy - 18, 10, 2, '#6f7fa5');
    }
    // 两侧的大块星云纹
    _line(c, 20, 210, 92, 182, '#7688b5', 1); _line(c, 92, 182, 146, 198, '#7688b5', 1); _line(c, 92, 182, 105, 160, '#7688b5', 1);
    _px(c, 92, 182, 2, 2, '#ffe9aa'); _px(c, 20, 210, 2, 2, '#f4d999'); _px(c, 146, 198, 2, 2, '#f4d999'); _px(c, 105, 160, 2, 2, '#f4d999');
    _towerVoidBg = cv;
  }
  ctx.drawImage(_towerVoidBg, 0, 0);
  for (let i = 0; i < 24; i++) {
    const x = _hash(i, 5, 2) * 480, y = (_hash(i, 8, 4) * 250 + time * (1.5 + (i % 4) * .7)) % 260;
    const al = .25 + .55 * (0.5 + 0.5 * Math.sin(time * 1.8 + i * 2.1));
    ctx.globalAlpha = al; _px(ctx, x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1, i % 3 === 0 ? '#ffe6a3' : '#b3cce9');
  }
  ctx.globalAlpha = 1;
  if (Math.sin(time * .35) > .82) {
    ctx.save(); ctx.globalAlpha = .5; _line(ctx, 440 - (time % 20) * 5, 30 + (time % 20) * 2, 426 - (time % 20) * 5, 52 + (time % 20) * 2, '#e7e4ef', 1); ctx.restore();
  }
}
function _drawTreeProp(ctx, d) {
  const spr = _treeSprite(state && CHAPTERS[state.chapter].theme === 'field' ? 'field' : 'town', d.variant);
  _sprAt(ctx, spr, d.x, d.sortY + 8, 2);
}
function _drawTerrainProp(ctx, d, time) {
  const theme = state ? CHAPTERS[state.chapter].theme : 'town';
  if (d.kind === 'tree') _drawTreeProp(ctx, d);
  else if (d.kind === 'rock') _sprAt(ctx, _rockSprite(theme, d.variant), d.x, d.sortY + 3, 2);
  else if (d.kind === 'bookshelf') { _sprAt(ctx, _bookshelfSprite(d.variant), d.x, d.sortY + 9, 2); if (_hash(d.tx, d.ty, 8) > .78) _px(ctx, d.x - 8, d.sortY - 64, 3, 3, Math.sin(time * 2 + d.tx) > 0 ? '#ffe6a1' : '#f0b666'); }
  else if (d.kind === 'crystal') { const b = Math.sin(time * 1.4 + d.tx * .7) * 2; _sprAt(ctx, _crystalSprite(d.variant), d.x, d.sortY + 9 + b, 2); }
  else if (d.kind === 'pillar') _sprAt(ctx, _pillarSprite(d.variant), d.x, d.sortY + 7, 2);
}
function _drawBuilding(ctx, b, time) {
  const d = b.def;
  if (d.type === 'windmill') {
    _sprAt(ctx, _windmillBodySprite(), b.cx, b.baseY, 2);
    _windmillBlades(ctx, b.cx, b.baseY - 80, time);
    // 窗里温暖的灯
    const wg = ctx.createRadialGradient(b.cx, b.baseY - 58, 0, b.cx, b.baseY - 58, 46);
    wg.addColorStop(0, 'rgba(255,208,118,.28)'); wg.addColorStop(1, 'rgba(255,208,118,0)');
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = wg; ctx.fillRect(b.cx - 48, b.baseY - 108, 96, 100); ctx.restore();
  } else {
    _sprAt(ctx, _houseSprite(d.variant || 0), b.cx, b.baseY, 2);
    // 烟囱炊烟
    const topX = b.cx + 26, topY = b.baseY - 148;
    for (let i = 0; i < 4; i++) {
      const t = (time * .22 + i * .25) % 1;
      ctx.globalAlpha = (1 - t) * .32; _ell(ctx, topX + Math.sin(t * 7 + i) * 7, topY - t * 36, 4 + t * 7, 3 + t * 4, '#d4c9b7');
    }
    ctx.globalAlpha = 1;
  }
}
function _drawDecor(ctx, d, time) {
  const S = _getDecorSprites(), px = d.x * 32, py = d.y * 32;
  if (d.type === 'lamp') { _sprAt(ctx, S.lamp, px, py + 2, 2); }
  else if (d.type === 'lampBig') {
    _sprAt(ctx, S.lampBig, px, py + 3, 2);
    for (let i = 0; i < 5; i++) {
      const a = time * .35 + i * Math.PI * 2 / 5, ox = Math.cos(a) * (28 + 6 * Math.sin(time + i)), oy = Math.sin(a) * 10 - 35 + Math.sin(time * 1.3 + i) * 5;
      ctx.save(); ctx.translate(px + ox, py + oy); ctx.rotate(Math.sin(time + i) * .4); _px(ctx, -4, -3, 8, 6, '#f2e4bd'); _px(ctx, -2, -1, 3, 1, '#b29d7e'); ctx.restore();
    }
    _starSparkle(ctx, px - 24 + Math.sin(time * 1.2) * 5, py - 76, '#ffe6a0', time * 2.4, 2);
  }
  else if (d.type === 'well') _sprAt(ctx, S.well, px, py + 4, 2);
  else if (d.type === 'sign') _sprAt(ctx, S.sign, px, py + 3, 2);
  else if (d.type === 'boat') { _sprAt(ctx, S.boat, px, py + Math.sin(time * 1.4 + px) * 1.5, 2); }
  else if (d.type === 'chime') {
    _sprAt(ctx, S.chime, px, py + 3, 2);
    for (let i = 0; i < 3; i++) {
      const a = time * .6 + i * 2.1; const ox = 6 + Math.sin(a * 1.4) * 3;
      if (Math.sin(time * 1.8 + i * 2.4) > .5) { _px(ctx, px + ox, py - 50 - i * 8, 2, 2, '#ffe9aa'); }
    }
  }
  else if (d.type === 'standingStone') _sprAt(ctx, S.standingStone, px, py + 4, 2);
  else if (d.type === 'chandelier') { const sw = Math.sin(time * .8 + px) * 1.5; _sprAt(ctx, S.chandelier, px + sw, py + 9, 2); for (let i = 0; i < 3; i++) if (Math.sin(time * 1.7 + i * 2.3) > .3) _px(ctx, px + (i - 1) * 13 + sw, py + 32, 2, 2, '#8ee0d8'); }
  else if (d.type === 'bell') { _sprAt(ctx, S.bell, px + Math.sin(time * .6) * .8, py + 4, 2); if (Math.sin(time * .45) > .93) _starSparkle(ctx, px + Math.cos(time) * 22, py - 20, '#aee9e2', time * 5, 2); }
  else if (d.type === 'candelabra') { _sprAt(ctx, S.candelabra, px, py + 3, 2); const f = Math.sin(time * 8 + px) > 0 ? 1 : 0; _px(ctx, px - 5, py - 48 - f, 2, 2, '#ffe5a0'); _px(ctx, px + 5, py - 50 + f, 2, 2, '#ffe5a0'); }
  else if (d.type === 'table') _sprAt(ctx, S.table, px, py + 4, 2);
  else if (d.type === 'altar') { _sprAt(ctx, S.altar, px, py + 5, 2); if (state && state.chapter === 4) { _starSparkle(ctx, px + 2 + Math.sin(time) * 5, py - 42, '#fff0b0', time * 2, 2); } }
  else if (d.type === 'starLamp') { const fy = Math.sin(time * 1.5 + px * .02) * 4; _sprAt(ctx, S.starLamp, px, py + 2 + fy, 2); }
  else if (d.type === 'statue') _sprAt(ctx, S.statue, px, py + 4, 2);
}
function _drawNpc(ctx, n, time) {
  const p = entityPos(n);
  if (n.id === 'tuanzi') {
    const cat = catFigureCanvas('down', Math.sin(time * .7 + 1) > .96 ? 1 : 0);
    ctx.save(); ctx.fillStyle = 'rgba(8,11,24,.35)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, 16, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    _sprAt(ctx, cat, p.x, p.y + 3, 2);
  } else {
    const bob = Math.sin(time * 1.3 + p.x * .03) > .96 ? 1 : 0;
    drawFigureSprite(ctx, 'npc_' + n.id, p.x, p.y + 2, n.facing || 'down', bob, 2, true);
  }
}
function _drawEnemyWorld(ctx, e, time) {
  const def = ENEMY_DEFS[e.kind], p = entityPos(e);
  const bob = Math.sin(time * 2 + p.x * .04) * (e.boss ? 3 : 2);
  const scale = def.boss ? def.scale : Math.max(2.6, def.scale);
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,23,.38)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 5, def.boss ? 38 : 22, def.boss ? 11 : 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // 敌人脚下的墨色光环
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  const col = def.boss ? '231,103,134' : (ELEMENTS[def.element] ? ELEMENTS[def.element].color : '#b9c7e6');
  if (ELEMENTS[def.element]) {
    const rgb = _hexRGB(ELEMENTS[def.element].color).join(',');
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, e.boss ? 48 : 26);
    g.addColorStop(0, `rgba(${rgb},${e.boss ? .24 : .13})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(p.x - 60, p.y - 60, 120, 120);
  }
  ctx.restore();
  _sprAt(ctx, enemySpriteCanvas(e.kind), p.x, p.y + 4 + bob, scale);
  if (e.boss) {
    for (let i = 0; i < 5; i++) {
      const a = time * .7 + i * 1.25, ox = Math.cos(a) * 35, oy = Math.sin(a * 1.2) * 12 - 40;
      ctx.globalAlpha = .5 + .4 * Math.sin(time * 2 + i); _px(ctx, p.x + ox, p.y + oy, 2, 2, i % 2 ? '#ffb48b' : '#a2e2db'); ctx.globalAlpha = 1;
    }
  }
}
function _drawExitPortal(ctx, ex, open, time, ch) {
  const p = entityPos(ex), x = p.x, y = p.y + 4;
  const cols = { 1: ['#4b8b89', '#e7c475', '#a2e7d3'], 2: ['#9c6041', '#f1c97a', '#ffd79b'], 3: ['#5c4c86', '#ebc878', '#ccb5ef'] }[ch] || ['#5c6d9d', '#ebc878', '#c6d8ee'];
  // 拱门
  ctx.save();
  _px(ctx, x - 22, y - 48, 8, 52, cols[0]); _px(ctx, x + 14, y - 48, 8, 52, cols[0]);
  _px(ctx, x - 24, y - 4, 12, 5, '#30354f'); _px(ctx, x + 12, y - 4, 12, 5, '#30354f');
  _ellRing(ctx, x, y - 42, 22, 18, cols[0], 5.5);
  _ellRing(ctx, x, y - 42, 22, 18, cols[1], 1.4);
  _px(ctx, x - 4, y - 64, 8, 8, cols[1]); _px(ctx, x - 2, y - 62, 4, 4, '#fff1ba');
  ctx.globalAlpha = open ? .96 : .46;
  _ell(ctx, x, y - 24, 14, 26, '#0b1830');
  _ell(ctx, x, y - 24, 12, 23, open ? cols[0] : '#32344a');
  _ellRing(ctx, x, y - 24, 10, 21, cols[1], 1.2);
  _ell(ctx, x, y - 24 + Math.sin(time * 1.4 + x) * 4, 6, 16, open ? cols[2] : '#474a60');
  _ell(ctx, x - 2, y - 27 + Math.sin(time * 2 + x) * 3, 2, 9, open ? '#e1fff0' : '#6b6d7c');
  ctx.globalAlpha = 1;
  if (open) {
    for (let i = 0; i < 8; i++) {
      const a = time * .8 + i * .8, ox = Math.cos(a) * (15 + 5 * Math.sin(i + time)), oy = Math.sin(a * 1.3) * 26;
      _px(ctx, x + ox, y - 24 + oy, 2, 2, i % 2 ? '#ffe7a1' : cols[2]);
    }
  }
  ctx.restore();
}
function _drawBarrier(ctx, time) {
  const cx = 23 * 32, cy = 12 * 32 + 6;
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const w = 44 - i * 5, off = Math.sin(time * 1.8 + i * .8) * 4;
    ctx.globalAlpha = .20 + i * .085; _ell(ctx, cx + off * .4, cy, w, 48 - i * 3, i < 3 ? '#192747' : '#2c6571');
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 9; i++) {
    const ox = (i - 4) * 8, len = 54 + Math.sin(time * 2.4 + i) * 8, top = cy - 36 + Math.sin(time * 1.5 + i * 1.3) * 7;
    _line(ctx, cx + ox, top, cx + ox + Math.sin(time * 2 + i) * 5, top + len, i % 2 ? '#76c9c0' : '#405c92', i === 4 ? 2 : 1);
  }
  _starSparkle(ctx, cx - 18 + Math.sin(time * 1.1) * 5, cy - 22, '#b7eadd', time * 2, 2);
  _starSparkle(ctx, cx + 16, cy + 12, '#e7c984', time * 1.7, 2);
  ctx.restore();
}
function _drawMemoryCrystal(ctx, mem, time) {
  const p = entityPos(mem), seen = !!state.memories[mem.id];
  const fy = Math.sin(time * 1.8 + mem.tx) * 4;
  ctx.save();
  if (!seen) {
    const g = ctx.createRadialGradient(p.x, p.y - 18 + fy, 0, p.x, p.y - 18 + fy, 30);
    g.addColorStop(0, 'rgba(255,228,162,.30)'); g.addColorStop(1, 'rgba(255,228,162,0)');
    ctx.fillStyle = g; ctx.fillRect(p.x - 32, p.y - 50 + fy, 64, 64);
  }
  ctx.globalAlpha = seen ? .35 : 1;
  _poly(ctx, [[p.x, p.y - 36 + fy], [p.x + 8, p.y - 20 + fy], [p.x + 4, p.y - 4 + fy], [p.x - 4, p.y - 4 + fy], [p.x - 8, p.y - 20 + fy]], '#7777ba');
  _poly(ctx, [[p.x, p.y - 36 + fy], [p.x + 2, p.y - 20 + fy], [p.x + 4, p.y - 4 + fy], [p.x - 1, p.y - 3 + fy], [p.x - 2, p.y - 21 + fy]], '#dfe9ff');
  _poly(ctx, [[p.x - 1, p.y - 29 + fy], [p.x + 1, p.y - 20 + fy], [p.x, p.y - 7 + fy], [p.x - 4, p.y - 20 + fy]], '#a9d6e7');
  _px(ctx, p.x - 1, p.y - 30 + fy, 1, 7, '#fff6d4'); _px(ctx, p.x - 6, p.y - 3, 12, 2, '#3e4569');
  if (!seen) _starSparkle(ctx, p.x + Math.sin(time * 1.4) * 14, p.y - 30 + fy + Math.cos(time * 1.6) * 8, '#ffe7a1', time * 2.5, 2);
  ctx.globalAlpha = 1; ctx.restore();
}
function _drawNpcQuiet(ctx, id, x, y) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,11,24,.35)'; ctx.beginPath(); ctx.ellipse(x, y - 1, 14, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  drawFigureSprite(ctx, 'npc_' + id, x, y, 'down', 0, 2, false);
}
function objectiveWorldPos() {
  if (!state) return null;
  const t = STAGES[state.stage] && STAGES[state.stage].target;
  if (!t || !state.chapter) return null;
  if (t.type === 'gacha') return null;
  const def = MAP_DEFS[state.chapter];
  if (t.type === 'npc') { const n = (def.npcs || []).find(n => n.id === t.id); return n ? npcCurrentPos(n) : null; }
  if (t.type === 'enemy') { const e = (def.enemies || []).find(e => e.id === t.id); return e ? entityPos(e) : null; }
  if (t.type === 'exit') { const e = (def.exits || []).find(e => e.id === t.id); return e ? entityPos(e) : null; }
  if (t.type === 'altar' && def.altar) return cellPos(def.altar.tx, def.altar.ty);
  return null;
}
function _drawObjectiveMarker(ctx, camx, camy, time) {
  const wp = objectiveWorldPos();
  if (!wp) return;
  let sx = wp.x - camx, sy = wp.y - camy - 58, off = false;
  if (sx < 24 || sx > 456 || sy < 34 || sy > 232) {
    off = true;
    const dx = wp.x - camx - 240, dy = wp.y - camy - 140, a = Math.atan2(dy, dx) - Math.PI / 2;
    sx = clamp(240 + Math.cos(a + Math.PI / 2) * 212, 22, 458);
    sy = clamp(140 + Math.sin(a + Math.PI / 2) * 100, 36, 230);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(a);
    _poly(ctx, [[0, -11], [9, 5], [3, 3], [0, 7], [-3, 3], [-9, 5]], '#172038');
    _poly(ctx, [[0, -8], [6, 3], [2, 2], [0, 4], [-2, 2], [-6, 3]], '#f0c672');
    _px(ctx, -1, -3, 2, 3, '#fff3be');
    ctx.restore();
  } else {
    const bob = Math.sin(time * 3) * 3;
    ctx.save(); ctx.translate(Math.round(sx), Math.round(sy + bob));
    _poly(ctx, [[0, -15], [10, -4], [0, 8], [-10, -4]], '#172038');
    _poly(ctx, [[0, -12], [7, -4], [0, 5], [-7, -4]], '#f0c672');
    _poly(ctx, [[0, -9], [4, -4], [0, 1], [-4, -4]], '#fff5c8');
    _px(ctx, -1, -5, 2, 4, '#a36b3e'); _px(ctx, -1, 0, 2, 2, '#a36b3e');
    _line(ctx, 0, 9, 0, 16, '#f0c672', 1); _px(ctx, -3, 15, 7, 1, '#f0c672'); _px(ctx, -1, 18, 3, 2, '#f0c672');
    ctx.restore();
  }
}
function _drawWorldAmbient(ctx, theme, time) {
  if (theme === 'town' || theme === 'field') {
    const n = theme === 'town' ? 16 : 28;
    for (let i = 0; i < n; i++) {
      let x, y;
      if (theme === 'town') { x = (_hash(i, 3, 8) * 480 + Math.sin(time * .4 + i) * 22 + 480) % 480; y = 150 + _hash(i, 7, 2) * 105 + Math.cos(time * .6 + i * 1.8) * 13; const al = .2 + .55 * (0.5 + .5 * Math.sin(time * 1.4 + i * 2.2)); ctx.globalAlpha = al; _px(ctx, x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1, i % 3 === 0 ? '#ffe5a2' : '#b0e5d1'); }
      else { x = (_hash(i, 1, 4) + time * (.025 + (i % 5) * .006)) % 1 * 540 - 30; y = 150 + _hash(i, 6, 3) * 110 + Math.sin(time * 1.8 + i) * 9; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(time * 1.4 + i) * 1.4 + time * .5); _px(ctx, -4, -2, 7, 4, i % 3 === 0 ? '#e9b15f' : i % 3 === 1 ? '#c77a49' : '#d99a54'); _px(ctx, -3, -2, 4, 1, '#f4cf85'); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
  } else if (theme === 'library') {
    for (let i = 0; i < 26; i++) {
      const x = (_hash(i, 3, 2) * 480 + Math.sin(time * .25 + i) * 24 + 480) % 480, y = 35 + (_hash(i, 7, 5) * 210 - time * (2 + i % 4) + 800) % 220;
      ctx.globalAlpha = .25 + .35 * (0.5 + .5 * Math.sin(time * .8 + i)); _px(ctx, x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1, i % 3 === 0 ? '#f1d28b' : '#7caabe');
    }
    ctx.globalAlpha = 1;
  } else if (theme === 'tower') {
    for (let i = 0; i < 16; i++) {
      const x = (_hash(i, 4, 5) * 480 + Math.sin(time * .3 + i) * 20 + 480) % 480, y = (300 - (time * (8 + i % 5 * 3) + _hash(i, 2, 3) * 300) % 300);
      ctx.globalAlpha = .24 + .5 * (0.5 + .5 * Math.sin(time * 1.6 + i * 2)); _px(ctx, x, y, 2, 2, i % 3 === 0 ? '#ffe3a0' : '#adbfe6');
    }
    ctx.globalAlpha = 1;
  }
}
function drawWorldScene(ctx, time) {
  if (!state) return;
  const ch = state.chapter, def = MAP_DEFS[ch], m = getMap(ch), theme = def.theme;
  if (theme === 'tower') _drawTowerVoid(ctx, time);
  else { ctx.fillStyle = '#0a1120'; ctx.fillRect(0, 0, 480, 270); }
  const camx = Math.round(world.camera.x), camy = Math.round(world.camera.y);
  ctx.save(); ctx.translate(-camx, -camy);
  ctx.drawImage(m.ground, 0, 0);
  // 水面波光
  if (theme === 'town' || theme === 'field') {
    for (let ty = Math.max(0, (camy >> 5) - 1); ty < Math.min(def.h, ((camy + 270) >> 5) + 2); ty++) for (let tx = Math.max(0, (camx >> 5) - 1); tx < Math.min(def.w, ((camx + 480) >> 5) + 2); tx++) {
      if (def.terrain[ty][tx] === '~') {
        const h = _hash(tx, ty, 91), wx = tx * 32, wy = ty * 32;
        for (let k = 0; k < 3; k++) {
          const ph = time * (1.1 + k * .27) + h * 8 + k * 2.1, ox = 4 + ((h * 120 + k * 37) % 20) + Math.sin(ph) * 3;
          if (Math.sin(ph) > .16) _px(ctx, wx + ox, wy + 7 + k * 7 + Math.cos(ph * .7) * 2, 5 + (k % 2) * 2, 2, k === 0 ? '#9fe1d4' : '#57a8ad');
        }
      }
    }
  }
  const drawables = [];
  for (const d of m.props) drawables.push({ sortY: d.sortY, type: 'prop', d });
  for (const b of m.buildings) drawables.push({ sortY: b.sortY, type: 'building', d: b });
  for (const d of (def.decor || [])) drawables.push({ sortY: d.y * 32 + 2, type: 'decor', d });
  for (const n of (def.npcs || [])) { const p = entityPos(n); drawables.push({ sortY: p.y + 4, type: 'npc', d: n }); }
  for (const c of (def.chests || [])) { const p = entityPos(c); drawables.push({ sortY: p.y + 2, type: 'chest', d: c }); }
  for (const e of (def.enemies || [])) if (!state.defeated[e.id]) { const p = entityPos(e); drawables.push({ sortY: p.y + 5, type: 'enemy', d: e }); }
  for (const x of (def.exits || [])) { const p = entityPos(x); drawables.push({ sortY: p.y - 8, type: 'exit', d: x }); }
  if (ch === 1 && isBarrierActive()) drawables.push({ sortY: 12 * 32 + 10, type: 'barrier' });
  for (const mem of (def.memories || [])) { const p = entityPos(mem); drawables.push({ sortY: p.y, type: 'memory', d: mem }); }
  drawables.push({ sortY: world.player.y + 5, type: 'player' });
  drawables.push({ sortY: world.paper.y + 18, type: 'paper' });
  drawables.sort((a, b) => a.sortY - b.sortY);
  for (const it of drawables) {
    if (it.type === 'prop') _drawTerrainProp(ctx, it.d, time);
    else if (it.type === 'building') _drawBuilding(ctx, it.d, time);
    else if (it.type === 'decor') _drawDecor(ctx, it.d, time);
    else if (it.type === 'npc') _drawNpc(ctx, it.d, time);
    else if (it.type === 'chest') { const p = entityPos(it.d); _sprAt(ctx, state.chests[it.d.id] ? _getDecorSprites().chestOpen : _getDecorSprites().chestClosed, p.x, p.y + 5, 2); }
    else if (it.type === 'enemy') _drawEnemyWorld(ctx, it.d, time);
    else if (it.type === 'exit') _drawExitPortal(ctx, it.d, state.stage === it.d.needsStage, time, ch);
    else if (it.type === 'barrier') _drawBarrier(ctx, time);
    else if (it.type === 'memory') _drawMemoryCrystal(ctx, it.d, time);
    else if (it.type === 'paper') {
      const spr = paperSpriteCanvas(world.paper.flap);
      ctx.drawImage(spr, Math.round(world.paper.x - spr.width * 0.65), Math.round(world.paper.y - spr.height * 0.65), spr.width * 1.3, spr.height * 1.3);
    } else if (it.type === 'player') {
      const p = world.player, fr = p.moving ? (Math.floor(p.walkTime * 8) % 2 === 0 ? 1 : 2) : 0;
      drawFigureSprite(ctx, 'you', p.x, p.y + 2, p.facing, fr, 2, true);
      if (p.facing === 'down' || p.facing === 'side') {
        // 手中的笔灯微光
        const lx = p.x + (p.facing === 'left' ? -12 : 12), ly = p.y - 15;
        ctx.save(); ctx.globalCompositeOperation = 'screen'; _starSparkle(ctx, lx, ly, '#ffe6a1', time * 2.2, 1); ctx.restore();
      }
    }
  }
  ctx.restore();
  // 屏幕空间：柔光
  const lights = m.lights;
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (const l of lights) {
    const sx = l.x - camx, sy = l.y - camy;
    if (sx < -l.r || sx > 480 + l.r || sy < -l.r || sy > 270 + l.r) continue;
    const fl = .86 + .14 * Math.sin(time * 4 + l.x * .07);
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, l.r);
    g.addColorStop(0, `rgba(${l.color},${l.a * fl})`); g.addColorStop(.45, `rgba(${l.color},${l.a * .42 * fl})`); g.addColorStop(1, `rgba(${l.color},0)`);
    ctx.fillStyle = g; ctx.fillRect(sx - l.r, sy - l.r, l.r * 2, l.r * 2);
  }
  ctx.restore();
  _drawWorldAmbient(ctx, theme, time);
  _drawObjectiveMarker(ctx, camx, camy, time);
  // 顶部和底部轻微渐暗，帮助 HUD 阅读
  const tg = ctx.createLinearGradient(0, 0, 0, 60); tg.addColorStop(0, 'rgba(5,9,22,.46)'); tg.addColorStop(1, 'rgba(5,9,22,0)');
  ctx.fillStyle = tg; ctx.fillRect(0, 0, 480, 60);
  const bg = ctx.createLinearGradient(0, 210, 0, 270); bg.addColorStop(0, 'rgba(5,9,22,0)'); bg.addColorStop(1, 'rgba(5,9,22,.44)');
  ctx.fillStyle = bg; ctx.fillRect(0, 210, 480, 60);
}

/* ============================================================
 * 唤墨（抽卡）
 * ============================================================ */
const GACHA_COST = 160, GACHA_SSR_PITY = 60, GACHA_SR_PITY = 10;
function openGacha() {
  if (!state || mode !== 'world' || ui.transitioning) return;
  clearHeldKeys();
  gacha = { results: null, busy: false, sub: null, pulledCount: 0, session: gacha.session + 1 };
  setMode('gacha');
  Sound.sfx('open');
  renderGacha();
}
function closeGacha(force = false) {
  if (gacha.busy && !force) return;
  gacha.session++;
  gacha = { results: null, busy: false, sub: null, pulledCount: 0, session: gacha.session };
  setMode(state ? 'world' : 'title');
  if (state) { updateHud(); updateInteractPrompt(true); saveState(); }
  Sound.sfx('close');
}
function triggerAfterPullScene() {
  startDialogue(AFTER_PULL_SCRIPT, {
    onEnd: () => {
      if (state && state.stage === 'c1_first_pull') {
        state.stage = 'c1_beast'; saveState(); updateHud();
        toast('新目标：穿过镇东木桥，击败吞字兽', 'info', '✦');
      }
    }
  });
}
function rollHero() {
  const g = state.gacha;
  g.total++; g.pitySSR++; g.pitySR++;
  const r = Math.random() * 100;
  let rarity;
  if (g.pitySSR >= GACHA_SSR_PITY) rarity = 5;
  else if (g.pitySR >= GACHA_SR_PITY) rarity = 4;
  else if (r < 2.5) rarity = 5;
  else if (r < 20) rarity = 4;
  else rarity = 3;
  if (rarity === 5) { g.pitySSR = 0; g.pitySR = 0; }
  else if (rarity === 4) { g.pitySR = 0; }
  const pool = GACHA_POOL[rarity];
  const heroId = pool[Math.floor(Math.random() * pool.length)];
  const rec = state.roster[heroId];
  let isNew = false, resonance = 0, bonus = 0, autoAdded = false;
  if (!rec) {
    isNew = true; state.roster[heroId] = { owned: true, res: 0 };
    if (state.party.length < 4) { state.party.push(heroId); autoAdded = true; }
  } else if ((rec.res || 0) < 5) {
    rec.res = (rec.res || 0) + 1; resonance = rec.res;
  } else {
    bonus = 200; state.crystals += bonus;
  }
  const result = { heroId, rarity: HEROES[heroId].rarity, isNew, resonance, bonus, autoAdded };
  g.history.unshift({ n: g.total, heroId, rarity: HEROES[heroId].rarity, isNew, bonus });
  if (g.history.length > 60) g.history.length = 60;
  return result;
}
function startPull(count) {
  if (!state || mode !== 'gacha' || gacha.busy) return;
  if (gacha.results) return;
  const cost = count * GACHA_COST;
  if (state.crystals < cost) {
    Sound.sfx('cancel');
    toast(`墨晶不足，还差 ${cost - state.crystals} 枚。探索、开宝箱和战斗都能获得墨晶。`, 'warn', '◆');
    return;
  }
  state.crystals -= cost;
  gacha.busy = true; gacha.pulledCount = count; gacha.session++;
  const sess = gacha.session;
  Sound.sfx('pull');
  renderGacha();
  setTimeout(() => {
    if (!state || mode !== 'gacha' || gacha.session !== sess || !gacha.busy) return;
    const results = [];
    for (let i = 0; i < count; i++) results.push(rollHero());
    gacha.results = results; gacha.busy = false; gacha.pulledCount = count;
    saveState(); updateHud();
    renderGacha();
    const maxR = Math.max(...results.map(r => r.rarity));
    Sound.sfx(maxR >= 5 ? 'reveal5' : maxR >= 4 ? 'reveal4' : 'reveal3');
  }, 720);
}
function acceptGachaResults() {
  if (!gacha.results || gacha.busy) return;
  gacha.results = null; gacha.sub = null;
  if (state.stage === 'c1_first_pull' && state.gacha.total >= 10) {
    gacha.session++;
    setMode('world'); updateHud(); updateInteractPrompt(true);
    triggerAfterPullScene();
  } else {
    Sound.sfx('confirm');
    renderGacha();
  }
}
function pullAgainGacha(count) {
  if (!state || gacha.busy) return;
  if (state.crystals < count * GACHA_COST) {
    Sound.sfx('cancel');
    toast(`墨晶不足，还差 ${count * GACHA_COST - state.crystals} 枚。`, 'warn', '◆');
    renderGacha();
    return;
  }
  gacha.results = null;
  startPull(count);
}
function gachaCardHtml(r, i) {
  const h = HEROES[r.heroId], el = ELEMENTS[h.element];
  const badge = r.isNew ? `<span class="card-tag new">NEW</span>` : (r.bonus ? `<span class="card-tag res">回响余韵 +${r.bonus}◆</span>` : (r.resonance ? `<span class="card-tag res">共鸣 +1</span>` : `<span class="card-tag res">回声</span>`));
  return `<div class="gacha-card rar-${r.rarity}" style="animation-delay:${i * 70}ms">
    <div class="card-frame">
      <div class="card-art"><img src="${gachaArtUrl(h.art, r.rarity)}" alt="${esc(h.name)}"></div>
      <div class="card-top"><span class="card-elem elem-${h.element}">${h.element}</span><span class="card-stars">${'★'.repeat(r.rarity)}</span></div>
      ${badge}
      <div class="card-caption"><small>${esc(h.title)}</small><b>${esc(h.name)}</b><span>${RARITY_NAME[r.rarity]} · ${esc(h.role)}</span></div>
    </div>
  </div>`;
}
function renderGacha() {
  if (!state) return;
  const g = state.gacha;
  const ssrLeft = Math.max(0, GACHA_SSR_PITY - g.pitySSR), srLeft = Math.max(0, GACHA_SR_PITY - g.pitySR);
  const can1 = state.crystals >= GACHA_COST, can10 = state.crystals >= GACHA_COST * 10;
  const featured = ['selene', 'hale', 'artis'];
  let html = `<div class="gacha-screen">
    <div class="modal-scrim"></div>
    <div class="gacha-window">
      <header class="gacha-head">
        <div><div class="modal-eyebrow">✦ THE LANTERN OF NAMES ✦</div><h2>唤墨 <span>／ 万卷灯的回声</span></h2></div>
        <div class="gacha-head-right"><div class="currency-pill large"><span class="crystal-icon">◆</span><b>${state.crystals}</b><small>墨晶</small></div><button class="icon-close" data-action="gacha-close" title="返回 (Esc)">×</button></div>
      </header>
      <div class="gacha-body">
        <section class="gacha-banner">
          <div class="banner-rays"></div><div class="banner-stars"></div>
          <div class="banner-copy">
            <div class="banner-kicker"><span>常驻祈愿</span> 长夜拾遗</div>
            <h3>在万卷灯前，<br>念出一个名字。</h3>
            <p>每一次唤墨，都是与一段被遗忘的故事重新相遇。<br>回应你的回声，会成为同行者。</p>
            <div class="banner-quote">「被记住的名字，终会再次亮起。」</div>
            <div class="banner-ssr"><small>本期常驻 SSR 回声</small><div>${featured.map(id => `<span><i class="el-dot elem-${HEROES[id].element}">${HEROES[id].element}</i>${HEROES[id].name}<em>${HEROES[id].title}</em></span>`).join('')}</div></div>
          </div>
          <div class="banner-heroes">
            <div class="bh-glow"></div>
            <img class="bh bh-left" src="${gachaStandeeUrl('selene', 5)}" alt="瑟兰">
            <img class="bh bh-right" src="${gachaStandeeUrl('hale', 5)}" alt="赫尔">
            <img class="bh bh-main" src="${gachaStandeeUrl('artis', 5)}" alt="阿尔缇">
          </div>
          <div class="banner-seal">SSR<br><small>常驻</small></div>
        </section>
        <aside class="gacha-side">
          <div class="gacha-pity-box">
            <div class="pity-row"><div><span>星辉保底</span><small>每 60 次唤墨必得 SSR</small></div><b>${ssrLeft}<small>次</small></b></div>
            <div class="pity-bar"><i style="width:${(g.pitySSR / GACHA_SSR_PITY * 100).toFixed(1)}%"></i></div>
            <div class="pity-row small"><div><span>紫晶保底</span><small>每 10 次必得 SR 或以上</small></div><b>${srLeft}<small>次</small></b></div>
            <div class="pity-bar sr"><i style="width:${(g.pitySR / GACHA_SR_PITY * 100).toFixed(1)}%"></i></div>
            <div class="pity-total">累计唤墨 <b>${g.total}</b> 次</div>
          </div>
          <div class="pull-buttons">
            <button class="pull-btn pull-ten ${can10 ? '' : 'short'}" data-action="gacha-pull" data-count="10" ${gacha.busy ? 'disabled' : ''}>
              <span class="pull-main"><b>唤墨 × 10</b><em>十连必得 SR 以上</em></span><span class="pull-cost">◆ ${GACHA_COST * 10}</span>
            </button>
            <button class="pull-btn pull-one ${can1 ? '' : 'short'}" data-action="gacha-pull" data-count="1" ${gacha.busy ? 'disabled' : ''}>
              <span class="pull-main"><b>唤墨 × 1</b><em>聆听一次回声</em></span><span class="pull-cost">◆ ${GACHA_COST}</span>
            </button>
          </div>
          <div class="gacha-links"><button data-action="gacha-rates">概率与保底说明</button><span>·</span><button data-action="gacha-history">唤墨记录</button></div>
          <div class="gacha-note">${can10 ? '灯火正亮。十次唤墨，至少会听见一声 SR 以上的回应。' : '墨晶不足时，可以去探索地图、打开宝箱或完成战斗来收集墨晶。'}</div>
        </aside>
      </div>
    </div>`;
  let extras = '';
  if (gacha.busy) extras += `<div class="gacha-loading"><div class="loading-ritual">
      <span class="ritual-ring ring-a"></span><span class="ritual-ring ring-b"></span>
      <div class="loading-lantern"><i></i></div>
    </div><div><b>万卷灯亮起来了…</b><small>正在聆听回声</small></div></div>`;
  if (gacha.results) {
    const results = gacha.results, maxR = Math.max(...results.map(r => r.rarity));
    const head = maxR >= 5 ? '星辉回应了你的呼唤' : maxR >= 4 ? '温热的回声在灯下亮起' : '新的名字被写进了行旅团';
    const sub = maxR >= 5 ? '一道璀璨的星轨落在书页之间。' : maxR >= 4 ? '万卷灯的光，比刚才更亮了一些。' : '即使是微弱的光，也值得被认真记住。';
    const againCount = results.length;
    extras += `<div class="gacha-results-overlay rare-${maxR}">
      <div class="results-panel ${results.length === 1 ? 'single' : ''}">
        <div class="results-head"><div class="results-kicker">✦ THE ECHOES ANSWER ✦</div><h3>${head}</h3><p>${sub}</p></div>
        <div class="gacha-results-grid ${results.length === 1 ? 'single-grid' : ''}">${results.map((r, i) => gachaCardHtml(r, i)).join('')}</div>
        <div class="results-actions">
          <button class="btn btn-ghost" data-action="gacha-again" data-count="${againCount}">再唤${againCount === 10 ? '十次' : '一次'} · ◆ ${againCount * GACHA_COST}</button>
          <button class="btn btn-gold" data-action="gacha-accept">收下回声 ▸</button>
        </div>
      </div>
    </div>`;
  }
  if (gacha.sub) extras += renderGachaSub();
  html += `</div>`;
  els.modalLayer.innerHTML = html + extras;
}
function renderGachaSub() {
  if (gacha.sub === 'rates') {
    return `<div class="sub-overlay"><div class="sub-panel pixel-panel">
      <button class="icon-close sub-close" data-action="gacha-sub-close">×</button>
      <div class="modal-eyebrow">PROBABILITY & RULES</div><h3>唤墨 · 概率与规则</h3>
      <div class="rates-table">
        <div class="rate-row rate-ssr"><span>SSR 回声</span><b>2.5%</b><em>瑟兰 · 阿尔缇 · 赫尔</em></div>
        <div class="rate-row rate-sr"><span>SR 回声</span><b>17.5%</b><em>芙洛 · 绯弦 · 榛 · 诺亚</em></div>
        <div class="rate-row rate-r"><span>R 回声</span><b>80.0%</b><em>米洛 · 罗恩 · 艾芙</em></div>
      </div>
      <ul class="rates-notes">
        <li>每次唤墨消耗 160 墨晶。同稀有度内各回声等概率出现。</li>
        <li><b>星辉保底：</b>连续 60 次未获得 SSR 时，下一次必得 SSR。获得 SSR 后计数清零。</li>
        <li><b>紫晶保底：</b>连续 10 次未获得 SR 或以上时，下一次必得 SR 或以上。获得 SR 或以上后计数清零。</li>
        <li><b>重复回声：</b>首次获得时会自动编入有空位的行旅团；重复获得会提升「共鸣」等级（最高 +5，每级使基础生命、攻击、防御提高 5%）。</li>
        <li>已满共鸣的重复回声会化作「回响余韵」，转化为 200 墨晶。</li>
        <li>本作为纯单机，没有每日唤墨次数限制；所有随机结果均在本地生成，不联网、不含内购。</li>
      </ul>
      <div class="sub-actions"><button class="btn btn-gold" data-action="gacha-sub-close">明白了</button></div>
    </div></div>`;
  }
  if (gacha.sub === 'history') {
    const h = state.gacha.history || [];
    const rows = h.length ? h.slice(0, 30).map(x => {
      const hd = HEROES[x.heroId];
      return `<div class="history-row rar-${HEROES[x.heroId].rarity}"><span class="h-num">#${x.n}</span><i class="el-dot elem-${hd.element}">${hd.element}</i><b>${esc(hd.name)}</b><small>${esc(hd.title)}</small><em>${RARITY_NAME[HEROES[x.heroId].rarity]}${x.isNew ? ' · NEW' : x.bonus ? ' · +200◆' : ''}</em></div>`;
    }).join('') : `<div class="empty-note">还没有唤墨记录。万卷灯正等着听见第一个名字。</div>`;
    return `<div class="sub-overlay"><div class="sub-panel pixel-panel">
      <button class="icon-close sub-close" data-action="gacha-sub-close">×</button>
      <div class="modal-eyebrow">ECHO HISTORY</div><h3>唤墨记录 <span>· 最近 30 次</span></h3>
      <div class="history-list">${rows}</div>
      <div class="sub-actions"><button class="btn btn-gold" data-action="gacha-sub-close">返回唤墨</button></div>
    </div></div>`;
  }
  return '';
}

/* ============================================================
 * 墨契司：可履约、可背叛的契约系统
 * ============================================================ */
const CONTRACT_REP_MIN = -5, CONTRACT_REP_MAX = 12;
const CONTRACT_BETRAY_LOSS = 3, CONTRACT_HONOR_GAIN = 2;
const CONTRACT_REPAIR_COST = 100, CONTRACT_COMPANION_NEED = 3, CONTRACT_COMPANION_REWARD = 120;
function newContractState() { return { reputation: 0, active: null, history: [] }; }
function contractLoanOffer(rep) {
  if (rep >= 4) return { tier: '甲等', principal: 600, repay: 720, need: 4 };
  if (rep >= 0) return { tier: '普通', principal: 400, repay: 500, need: 4 };
  if (rep >= -2) return { tier: '紧缩', principal: 250, repay: 350, need: 4 };
  return null;
}
function contractTier(rep) {
  if (rep >= 8) return { name: '金墨名士', cls: 'gold', text: '墨迹鎏金，墨契司最信任的旅人。' };
  if (rep >= 4) return { name: '守信之人', cls: 'good', text: '墨迹清亮，更好的契约正为你敞开。' };
  if (rep >= 0) return { name: '无名过客', cls: 'neutral', text: '信用尚可，先从一份小契开始。' };
  if (rep >= -2) return { name: '墨痕可疑', cls: 'warn', text: '回声们暂时不愿借出共鸣。' };
  return { name: '毁约者', cls: 'bad', text: '墨契司已暂停向你放贷。' };
}
function contractRewardBonus(rep) { return Math.min(10, Math.max(0, rep)) * 3; }
function contractRewardMult(rep) { return 1 + contractRewardBonus(rep) / 100; }
function eligibleCompanionHeroes(s) {
  if (!s || !Array.isArray(s.party) || !s.roster) return [];
  return s.party.filter(id => id !== 'you' && s.roster[id] && s.roster[id].owned && (s.roster[id].res || 0) < 5);
}
function pushContractHistory(entry) {
  const c = state.contract;
  c.history.unshift(Object.assign({ chapter: state.chapter, at: Date.now() }, entry));
  if (c.history.length > 30) c.history.length = 30;
}
function signLoanContract() {
  if (!state || menuCtx.fromTitle) return;
  const c = state.contract || (state.contract = newContractState());
  if (c.active) { toast('墨契司一次只认一份契约。请先完成或毁约当前契约。', 'warn', '契'); Sound.sfx('cancel'); return; }
  const offer = contractLoanOffer(c.reputation || 0);
  if (!offer) { toast('信誉低于 −2，墨契司已暂停向你放贷。先修补墨痕吧。', 'warn', '契'); Sound.sfx('cancel'); return; }
  c.active = { type: 'loan', title: '周转契 · 灯下借据', tier: offer.tier, principal: offer.principal, repay: offer.repay, need: offer.need, progress: 0, signedChapter: state.chapter };
  state.crystals += offer.principal;
  pushContractHistory({ result: '签约', type: 'loan', title: '周转契 · 灯下借据', detail: `借入 ${offer.principal} 墨晶 · ${offer.need} 场胜利内归还 ${offer.repay} 墨晶`, rep: 0 });
  saveState(); updateHud(); renderMenu();
  Sound.sfx('coin');
  toast(`签下周转契：借入 ${offer.principal} 墨晶，约定 ${offer.need} 场胜利内归还 ${offer.repay} 墨晶。`, 'reward', '契');
}
function signCompanionContract() {
  if (!state || menuCtx.fromTitle) return;
  const c = state.contract || (state.contract = newContractState());
  if (c.active) { toast('墨契司一次只认一份契约。请先完成或毁约当前契约。', 'warn', '契'); Sound.sfx('cancel'); return; }
  const eligible = eligibleCompanionHeroes(state);
  if ((c.reputation || 0) < 0) { toast('信誉不足：回声们不愿把共鸣借给毁约者。', 'warn', '契'); Sound.sfx('cancel'); return; }
  if (!menuCtx.contractHero || !eligible.includes(menuCtx.contractHero)) menuCtx.contractHero = eligible[0] || null;
  const id = menuCtx.contractHero;
  if (!id) { toast('队伍中没有可签同行契的回声：需要已拥有、未满共鸣且当前出战。', 'warn', '契'); Sound.sfx('cancel'); return; }
  const rec = state.roster[id];
  rec.res = Math.min(5, (rec.res || 0) + 1);
  c.active = { type: 'companion', heroId: id, title: '同行契 · 借来的回声', need: CONTRACT_COMPANION_NEED, progress: 0, rewardCrystals: CONTRACT_COMPANION_REWARD, signedChapter: state.chapter };
  pushContractHistory({ result: '签约', type: 'companion', title: `同行契 · ${HEROES[id].name}`, detail: `${HEROES[id].name} 共鸣 +1 · 约定同行赢下 ${CONTRACT_COMPANION_NEED} 场战斗`, rep: 0 });
  saveState(); updateHud(); renderMenu();
  Sound.sfx('magic');
  toast(`${HEROES[id].name} 的共鸣 +1；同行契生效：带 TA 赢下 ${CONTRACT_COMPANION_NEED} 场战斗（TA 须存活）。`, 'reward', '✦');
}
function honorContract() {
  if (!state || !state.contract || !state.contract.active) return;
  const c = state.contract, a = c.active, repBefore = c.reputation || 0;
  if (a.type === 'loan') {
    if (state.crystals < a.repay) { toast(`墨晶不足：还需要 ${a.repay - state.crystals} 枚才能履约。`, 'warn', '◆'); Sound.sfx('cancel'); return; }
    state.crystals -= a.repay;
    c.reputation = clamp(repBefore + CONTRACT_HONOR_GAIN, CONTRACT_REP_MIN, CONTRACT_REP_MAX);
    pushContractHistory({ result: '履约', type: 'loan', title: a.title, detail: `归还 ${a.repay} 墨晶 · 信誉 +${CONTRACT_HONOR_GAIN}`, rep: CONTRACT_HONOR_GAIN });
    c.active = null; saveState(); updateHud(); renderMenu();
    Sound.sfx('levelup');
    toast(`履约完成：归还 ${a.repay} 墨晶，信誉 +${CONTRACT_HONOR_GAIN}。`, 'reward', '✦');
  } else if (a.type === 'companion') {
    if ((a.progress || 0) < a.need) { toast(`同行契尚未完成：还需 ${a.need - (a.progress || 0)} 场同行胜利。`, 'warn', '✦'); Sound.sfx('cancel'); return; }
    const payout = Math.round(a.rewardCrystals * contractRewardMult(repBefore));
    state.crystals += payout;
    c.reputation = clamp(repBefore + CONTRACT_HONOR_GAIN, CONTRACT_REP_MIN, CONTRACT_REP_MAX);
    const name = HEROES[a.heroId] ? HEROES[a.heroId].name : '回声';
    pushContractHistory({ result: '履约', type: 'companion', title: `同行契 · ${name}`, detail: `同行 ${a.need} 场胜利 · 守约回礼 ${payout} 墨晶 · 信誉 +${CONTRACT_HONOR_GAIN}`, rep: CONTRACT_HONOR_GAIN });
    c.active = null; saveState(); updateHud(); renderMenu();
    Sound.sfx('levelup');
    toast(`同行契履约：墨晶 +${payout}，信誉 +${CONTRACT_HONOR_GAIN}。`, 'reward', '✦');
  }
}
function betrayContract() {
  if (!state || !state.contract || !state.contract.active) return;
  const c = state.contract, a = c.active, repBefore = c.reputation || 0;
  c.reputation = clamp(repBefore - CONTRACT_BETRAY_LOSS, CONTRACT_REP_MIN, CONTRACT_REP_MAX);
  if (a.type === 'loan') {
    pushContractHistory({ result: '毁约', type: 'loan', title: a.title, detail: `留下借来的 ${a.principal} 墨晶，未归还 ${a.repay} · 信誉 −${CONTRACT_BETRAY_LOSS}`, rep: -CONTRACT_BETRAY_LOSS });
    toast(`毁约成立：借来的 ${a.principal} 墨晶不用还了，信誉 −${CONTRACT_BETRAY_LOSS}。`, 'warn', '契');
  } else if (a.type === 'companion') {
    const name = HEROES[a.heroId] ? HEROES[a.heroId].name : '回声';
    pushContractHistory({ result: '毁约', type: 'companion', title: `同行契 · ${name}`, detail: `保留 ${name} 的共鸣 +1，未完成同行之约 · 信誉 −${CONTRACT_BETRAY_LOSS}`, rep: -CONTRACT_BETRAY_LOSS });
    toast(`毁约成立：你留下了 ${name} 的共鸣，信誉 −${CONTRACT_BETRAY_LOSS}。`, 'warn', '契');
  }
  c.active = null; saveState(); updateHud(); renderMenu();
  Sound.sfx('defeatHit');
}
function repairContractReputation() {
  if (!state || menuCtx.fromTitle || !state.contract) return;
  const c = state.contract;
  if ((c.reputation || 0) >= 0) return;
  if (state.crystals < CONTRACT_REPAIR_COST) { toast(`墨晶不足：修补墨痕需要 ${CONTRACT_REPAIR_COST} 墨晶。`, 'warn', '◆'); Sound.sfx('cancel'); return; }
  state.crystals -= CONTRACT_REPAIR_COST;
  c.reputation = Math.min(0, (c.reputation || 0) + 1);
  pushContractHistory({ result: '修补', type: 'repair', title: '修补墨痕', detail: `向墨契司缴纳 ${CONTRACT_REPAIR_COST} 墨晶 · 信誉 +1`, rep: 1 });
  saveState(); updateHud(); renderMenu();
  Sound.sfx('confirm');
  toast('已修补一丝墨痕：信誉 +1。', 'info', '✦');
}
function advanceContractOnVictory(B) {
  if (!state || !state.contract || !state.contract.active) return '';
  const a = state.contract.active;
  if (a.type === 'loan') {
    a.progress = Math.min(a.need, (a.progress || 0) + 1);
    return a.progress >= a.need
      ? `墨契到期：${a.title} 已达成，可在行旅手册「墨契」中履约或毁约。`
      : `墨契进度：${a.title} ${a.progress} / ${a.need} 场胜利。`;
  }
  if (a.type === 'companion') {
    const name = HEROES[a.heroId] ? HEROES[a.heroId].name : '回声';
    const actor = B && B.allies ? B.allies.find(x => x.heroId === a.heroId) : null;
    if (!actor) return `墨契记录：${name} 不在本次出战队伍中，同行契进度保持 ${a.progress || 0} / ${a.need}。`;
    if (!actor.alive) return `墨契记录：${name} 在本场倒下，同行契进度保持 ${a.progress || 0} / ${a.need}。`;
    a.progress = Math.min(a.need, (a.progress || 0) + 1);
    return a.progress >= a.need
      ? `墨契到期：同行契「${name}」已完成 ${a.progress} / ${a.need}，可去「墨契」履约或毁约。`
      : `墨契进度：与 ${name} 同行 ${a.progress} / ${a.need} 场胜利。`;
  }
  return '';
}

/* ============================================================
 * 行旅手册（队伍 / 行囊 / 墨契 / 指引）
 * ============================================================ */
function openMenu(tab = 'roster', fromTitle) {
  if (fromTitle === undefined) fromTitle = !state;
  if (!fromTitle && !state) return;
  const s = viewState();
  clearHeldKeys();
  menuCtx.fromTitle = !!fromTitle;
  menuCtx.tab = tab || 'roster';
  if (!menuCtx.selected || !HEROES[menuCtx.selected]) menuCtx.selected = (s.party && s.party[0]) || 'you';
  const contractEligible = eligibleCompanionHeroes(s);
  if (!menuCtx.contractHero || !contractEligible.includes(menuCtx.contractHero)) menuCtx.contractHero = contractEligible[0] || null;
  setMode('menu');
  Sound.sfx('open');
  renderMenu();
}
function closeMenu() {
  const fromTitle = menuCtx.fromTitle;
  Sound.sfx('close');
  if (fromTitle) { setMode('title'); renderTitleMenu(); }
  else { setMode(state ? 'world' : 'title'); if (state) { updateHud(); updateInteractPrompt(true); } }
}
function toggleMenuParty(id) {
  if (menuCtx.fromTitle || !state || !HEROES[id] || !state.roster[id] || !state.roster[id].owned) return;
  const i = state.party.indexOf(id);
  if (i >= 0) {
    if (state.party.length <= 1) { toast('行旅团里至少要留下一名回声。', 'warn'); Sound.sfx('cancel'); return; }
    const activeContract = state.contract && state.contract.active;
    if (activeContract && activeContract.type === 'companion' && activeContract.heroId === id) {
      toast(`同行契尚未结束：${HEROES[id].name} 需继续同行。若要换人，请先在「墨契」中毁约。`, 'warn', '契');
      Sound.sfx('cancel'); return;
    }
    state.party.splice(i, 1); Sound.sfx('confirm');
  } else {
    if (state.party.length >= 4) { toast('行旅团最多 4 人。先把一位伙伴移出队伍，再编入新伙伴。', 'warn'); Sound.sfx('cancel'); return; }
    state.party.push(id); Sound.sfx('confirm');
  }
  saveState(); updateHud(); renderMenu();
}
function toggleSound() {
  meta.sound = !meta.sound;
  Sound.setMuted(!meta.sound);
  saveMeta();
  if (meta.sound) { Sound.unlock(); Sound.setMusic(mode === 'title' || (mode === 'menu' && menuCtx.fromTitle) ? 'title' : state ? (mode === 'battle' ? 'battle' : mode === 'gacha' ? 'gacha' : CHAPTERS[state.chapter].music) : 'title'); }
  renderTitleMenu();
  if (mode === 'menu') { Sound.sfx('click'); renderMenu(); }
}
function renderMenu() {
  const s = viewState(), editable = !menuCtx.fromTitle && !!state;
  const tab = menuCtx.tab || 'roster';
  const tabs = [['roster', '回声 / 旅团', '♟'], ['contracts', '墨契 / 信誉', '✍'], ['bag', '行囊 / 档案', '▣'], ['guide', '指引 / 设置', '☰']];
  let body = '';
  if (tab === 'roster') body = renderRosterTab(s, editable);
  else if (tab === 'contracts') body = renderContractTab(s, editable);
  else if (tab === 'bag') body = renderBagTab(s, editable);
  else body = renderGuideTab(s, editable);
  const heading = { roster: ['THE ECHOES', '回声与行旅团', '选择与你同行的名字，组成最多四人的行旅团。'], contracts: ['THE INK COVENANT', '墨契与信誉', '墨契写成，便算数——除非你愿意付出毁约的代价。'], bag: ['JOURNEY LOG', '行囊与旅途档案', '书签、回声与一路拾起的微光。'], guide: ['TRAVELER’S NOTES', '旅人指引', '愿这些小提示，陪你走到最后一页。'] }[tab] || ['THE INK COVENANT', '墨契与信誉', '签下契约，然后决定要不要守住它。'];
  els.modalLayer.innerHTML = `<div class="modal-screen menu-screen">
    <div class="modal-scrim"></div>
    <div class="menu-window pixel-panel">
      <aside class="menu-side">
        <div class="menu-brand"><small>UNWRITTEN</small><b>行旅手册</b><span>未竟之页</span></div>
        <nav class="menu-nav">${tabs.map(([id, label, icon]) => `<button class="menu-tab ${tab === id ? 'active' : ''}" data-action="menu-tab" data-tab="${id}"><span>${icon}</span><b>${label}</b></button>`).join('')}</nav>
        <div class="menu-side-foot">
          <div class="menu-currency"><span>◆</span><b>${s.crystals}</b><small>墨晶</small></div>
          ${editable ? `<button class="side-link" data-action="menu-goto-gacha">✦ 前往万卷灯「唤墨」</button>` : ''}
          <button class="side-link" data-action="toggle-sound">♪ 音乐：${meta.sound ? '开' : '关'}</button>
          <button class="side-link" data-action="close-menu">↩ 收起手册（Esc）</button>
          <div class="menu-version">单机存档 · 自动记录每一步</div>
        </div>
      </aside>
      <main class="menu-main">
        <header class="menu-head">
          <div><div class="modal-eyebrow">${heading[0]}</div><h2>${heading[1]}</h2><p>${heading[2]}</p></div>
          <button class="icon-close" data-action="close-menu" title="关闭 (Esc)">×</button>
        </header>
        <div class="menu-body" id="menu-body">${body}</div>
      </main>
    </div>
  </div>`;
}
function renderRosterTab(s, editable) {
  const selId = menuCtx.selected || 'you', sel = HEROES[selId];
  const selRec = s.roster[selId];
  const owned = !!(selRec && selRec.owned);
  const party = s.party || ['you'];
  const slots = [];
  for (let i = 0; i < 4; i++) {
    const id = party[i];
    if (id) {
      const h = HEROES[id];
      slots.push(`<div class="party-slot filled" data-action="menu-select-hero" data-id="${id}"><img src="${portraitUrl(h.art)}" alt=""><div><b>${esc(h.name)}</b><small>${esc(h.title)}</small></div>${editable ? `<button class="slot-x" data-action="menu-party-toggle" data-id="${id}" title="移出队伍">×</button>` : ''}</div>`);
    } else slots.push(`<div class="party-slot empty"><span>＋</span><small>空位 · 编入回声</small></div>`);
  }
  const ex = expToNext(s.level), pct = clamp(Math.round(s.exp / ex * 100), 0, 100);
  const cards = HERO_LIST.map(id => {
    const h = HEROES[id], rec = s.roster[id], own = !!(rec && rec.owned), inP = party.includes(id);
    const art = own ? portraitUrl(h.art) : portraitUrl(h.art);
    return `<button class="roster-card ${menuCtx.selected === id ? 'selected' : ''} ${own ? '' : 'locked'} ${inP ? 'in-party' : ''}" data-action="menu-select-hero" data-id="${id}">
      <div class="rc-art"><img src="${art}" alt=""></div>
      <div class="rc-info"><b>${own ? esc(h.name) : '？？？'}</b><small class="rar-text rar-${h.rarity}">${RARITY_NAME[h.rarity]} <i class="el-dot elem-${h.element}">${h.element}</i></small></div>
      ${inP ? '<span class="rc-badge">出战</span>' : ''}${!own ? '<span class="rc-lock">未唤回</span>' : ''}
    </button>`;
  }).join('');
  const st = heroStats(sel, s.level, owned ? (selRec.res || 0) : 0);
  const statRow = (label, val) => `<div><small>${label}</small><b>${owned ? val : '—'}</b></div>`;
  const inParty = party.includes(selId);
  const detailBtn = !editable ? `<div class="detail-note">进入书旅后，可在游戏中编排行旅团。</div>`
    : !owned ? `<button class="btn btn-dark detail-btn" disabled>尚未唤回 · 在「唤墨」中与之相遇</button>`
      : `<button class="btn ${inParty ? 'btn-ghost' : 'btn-gold'} detail-btn" data-action="menu-party-toggle" data-id="${selId}">${inParty ? (party.length <= 1 ? '行旅团中（至少保留一人）' : '移出行旅团') : (party.length >= 4 ? '行旅团已满 · 先移出一位' : '编入行旅团')}</button>`;
  return `<div class="roster-tab">
    <div class="roster-top">
      <div class="party-section"><div class="section-cap">出战行旅团 <span>${party.length} / 4</span></div><div class="party-slots">${slots.join('')}</div></div>
      <div class="level-card"><span class="lv-badge">Lv.<b>${s.level}</b></span><div class="level-info"><b>旅团等级</b><div class="exp-bar"><i style="width:${pct}%"></i></div><small>${s.exp} / ${ex} 经验 · 全体回声共享等级与成长</small></div></div>
    </div>
    <div class="roster-body">
      <div class="roster-grid">${cards}</div>
      <aside class="hero-detail ${owned ? '' : 'locked'}">
        <div class="hd-top">
          <div class="hd-art ${owned ? '' : 'silhouette'}"><img src="${heroArtUrl(sel.art, sel.rarity)}" alt=""><span class="hd-rar rar-text rar-${sel.rarity}">${RARITY_NAME[sel.rarity]} · ${filledStars(sel.rarity)}</span></div>
          <div class="hd-id"><small>${owned ? esc(sel.title) : '尚未被唤回的回声'}</small><h3>${owned ? esc(sel.name) : '？？？'}</h3>
            <div class="hd-chips"><span class="chip elem-${sel.element}">${sel.element} · ${ELEMENTS[sel.element].label}</span><span class="chip">${esc(sel.role || '回声')}</span>${owned && selRec.res ? `<span class="chip chip-res">共鸣 +${selRec.res}</span>` : ''}</div>
            ${owned ? `<p class="hd-bio">${esc(sel.bio)}</p>` : `<p class="hd-bio">在万卷灯前继续唤墨，或许下一个名字就会是 TA。</p>`}
          </div>
        </div>
        <div class="hd-stats">${statRow('生命', st.hp)}${statRow('攻击', st.atk)}${statRow('防御', st.def)}${statRow('速度', st.spd)}</div>
        <div class="hd-skill"><div class="skill-head"><span class="skill-tag">秘技 · 冷却 ${sel.skill.cd} 回合</span><b>${esc(sel.skill.name)}</b></div><p>${owned ? esc(sel.skill.desc) : '唤回这位回声后，即可查看 TA 的秘技。'}</p></div>
        ${owned ? `<div class="hd-quote">“${esc(sel.quote)}”</div>` : ''}
        ${detailBtn}
      </aside>
    </div>
  </div>`;
}
function filledStars(r) { return '★'.repeat(r); }
function _contractLogHtml(c, limit = 3) {
  const hist = (c.history || []).slice(0, limit);
  if (!hist.length) return `<div class="contract-empty">尚无墨契记录。签下第一份契，墨契司才会记住你的名字。</div>`;
  return hist.map(x => {
    const cls = x.result === '履约' ? 'ok' : x.result === '毁约' ? 'bad' : x.result === '签约' ? 'sign' : 'fix';
    const icon = x.result === '履约' ? '✓' : x.result === '毁约' ? '✕' : x.result === '签约' ? '＋' : '✦';
    const repText = x.rep ? `${x.rep > 0 ? '+' : ''}${x.rep} 信誉` : '已记录';
    return `<div class="contract-log ${cls}"><span class="cl-icon">${icon}</span><div class="cl-main"><b>${esc(x.result)} · ${esc(x.title)}</b><small>${esc(x.detail)}</small></div><em>${repText}</em></div>`;
  }).join('');
}
function renderContractTab(s, editable) {
  const c = s.contract || newContractState(), rep = c.reputation || 0, tier = contractTier(rep);
  const offer = contractLoanOffer(rep), eligible = eligibleCompanionHeroes(s);
  if (!eligible.includes(menuCtx.contractHero)) menuCtx.contractHero = eligible[0] || null;
  const chosen = menuCtx.contractHero;
  const top = `<div class="contract-top">
      <div class="contract-rep-card tier-${tier.cls}">
        <div class="rep-seal">契</div>
        <div class="rep-info">
          <div class="rep-label">墨契司 · 公开信誉</div>
          <div class="rep-value">${rep > 0 ? '+' : ''}${rep} <span>${tier.name}</span></div>
          <div class="rep-effects">
            <span>周转契：${offer ? `${offer.tier}等 · 借 ${offer.principal} / 还 ${offer.repay}` : '暂停放贷'}</span>
            <span>同行契：${rep >= 0 ? '可签' : '暂不可签'}</span>
            <span>守约回礼：+${contractRewardBonus(rep)}%</span>
          </div>
        </div>
        ${editable && rep < 0 ? `<button class="btn btn-ghost rep-repair-btn" data-action="contract-repair-rep" ${s.crystals < CONTRACT_REPAIR_COST ? 'disabled' : ''}>修补墨痕 · ${CONTRACT_REPAIR_COST}◆</button>` : ''}
      </div>
      <div class="contract-witness"><small>公证人 · 露柯</small><p>“墨契写成，便算数。<br>除非你愿意付出毁约的代价。”</p><em>${tier.text}</em></div>
    </div>`;
  let middle = '';
  if (c.active) {
    const a = c.active, due = (a.progress || 0) >= a.need, pct = clamp(Math.round((a.progress || 0) / a.need * 100), 0, 100);
    let title, desc, hint, honorLabel, canHonor, portrait = '';
    if (a.type === 'loan') {
      canHonor = s.crystals >= a.repay;
      honorLabel = `${due ? '履约' : '提前履约'} · 归还 ${a.repay}`;
      title = a.title;
      desc = `向墨契司借入 <b>${a.principal} 墨晶</b>，约定赢下 ${a.need} 场战斗前归还 <b>${a.repay} 墨晶</b>。当前持有 ${s.crystals} 墨晶。`;
      hint = due
        ? (canHonor ? '契约已到期：可以履约，也可以吞下借款毁约。' : `契约已到期，但还差 ${a.repay - s.crystals} 墨晶；可继续战斗、开宝箱或唤墨余韵，也可以毁约。`)
        : `已赢下 ${a.progress || 0} / ${a.need} 场。每场战斗胜利都会推进契约；可提前还清。`;
    } else {
      const hero = HEROES[a.heroId] || { name: '回声', art: 'you' };
      canHonor = due;
      honorLabel = due ? '履约 · 领取守约回礼' : `还需 ${a.need - (a.progress || 0)} 场同行胜利`;
      title = `同行契 · ${hero.name}`;
      desc = `借得 <b>${hero.name} 的共鸣 +1</b>。约定带着 TA 赢下 ${a.need} 场战斗（TA 须存活）；完成前不能将 TA 移出行旅团。`;
      hint = due
        ? `同行之约已完成：守约回礼约 ${Math.round(a.rewardCrystals * contractRewardMult(rep))} 墨晶，信誉 +${CONTRACT_HONOR_GAIN}；也可以毁约。`
        : '想换下 TA 只能先毁约：保留这份共鸣，但信誉 −3，契约墨痕会留下来。';
      portrait = `<img class="ac-portrait" src="${portraitUrl(hero.art)}" alt="">`;
    }
    middle = `<div class="active-contract ${due ? 'is-due' : ''}">
      <div class="ac-head"><div><div class="offer-cap">生效中的墨契</div><h4>${esc(title)}</h4></div><span class="ac-badge">${due ? '可履约' : '进行中'}</span></div>
      <div class="ac-body">${portrait}<div class="ac-main"><p>${desc}</p><div class="contract-progress"><i style="width:${pct}%"></i><span>${a.progress || 0} / ${a.need} 场胜利</span></div><small>${hint}</small></div></div>
      ${editable ? `<div class="ac-actions"><button class="btn btn-gold ac-btn" data-action="contract-honor" ${canHonor ? '' : 'disabled'}>${esc(honorLabel)}</button><button class="btn btn-danger-soft ac-btn" data-action="contract-betray">毁约</button></div>` : `<div class="detail-note">进入书旅后，可在游戏中履约或毁约。</div>`}
    </div>`;
  } else {
    const loanHtml = offer
      ? `<h4>借 <b>${offer.principal}</b> 墨晶 <small>· ${offer.need} 场胜利内归还 ${offer.repay}</small></h4><p>墨契司先借你一笔周转墨晶。可提前归还；也可以吞下借款毁约，但信誉会 −${CONTRACT_BETRAY_LOSS}。</p>`
      : `<h4>墨契司已暂停放贷</h4><p>信誉低于 −2 时无法签周转契。先修补墨痕，把信誉恢复到 −2 以上再来。</p>`;
    const picks = eligible.length
      ? `<div class="hero-picks">${eligible.map(id => { const h = HEROES[id], res = s.roster[id].res || 0; return `<button class="hero-pick ${chosen === id ? 'picked' : ''}" data-action="contract-pick-hero" data-id="${id}" ${(!editable || rep < 0) ? 'disabled' : ''}><img src="${portraitUrl(h.art)}" alt=""><span><b>${esc(h.name)}</b><small>共鸣 ${res} → ${res + 1}</small></span></button>`; }).join('')}</div>`
      : `<div class="contract-empty">没有可选的同行回声：需要一位已拥有、共鸣未满且当前出战的回声。</div>`;
    middle = `<div class="contract-offers">
      <div class="offer-card">
        <div class="offer-head"><span class="offer-cap">周转契 · 灯下借据</span><span class="offer-tier">${offer ? `${offer.tier}等约` : '暂停放贷'}</span></div>
        ${loanHtml}
        <div class="offer-tags"><span>守约 信誉 +${CONTRACT_HONOR_GAIN}</span><span class="bad">毁约 信誉 −${CONTRACT_BETRAY_LOSS}</span></div>
        ${editable ? `<button class="btn btn-gold offer-btn" data-action="contract-sign-loan" ${offer ? '' : 'disabled'}>签下借据</button>` : ''}
      </div>
      <div class="offer-card">
        <div class="offer-head"><span class="offer-cap">同行契 · 借来的回声</span><span class="offer-tier">${rep >= 0 ? '可签' : '信誉不足'}</span></div>
        <h4>借一份共鸣 <small>· 同行 ${CONTRACT_COMPANION_NEED} 场后履约</small></h4>
        <p>选一位在队伍中的回声，共鸣立即 +1；约定带着 TA 赢下 ${CONTRACT_COMPANION_NEED} 场战斗（TA 须存活），期间不能把 TA 移出行旅团。</p>
        ${picks}
        ${rep < 0 ? `<div class="offer-warning">信誉不足：回声们不愿把共鸣借给毁约者。</div>` : ''}
        ${editable ? `<button class="btn btn-gold offer-btn" data-action="contract-sign-companion" ${(rep >= 0 && eligible.length) ? '' : 'disabled'}>签下同行契</button>` : ''}
      </div>
    </div>`;
  }
  return `<div class="contract-tab">
    ${top}
    ${middle}
    <div class="contract-history">
      <div class="section-cap">墨契司的公开档案 <span>毁约 −${CONTRACT_BETRAY_LOSS} 信誉 · 守约 +${CONTRACT_HONOR_GAIN} 信誉</span></div>
      <div class="contract-log-list">${_contractLogHtml(c, 3)}</div>
    </div>
    ${!editable ? `<div class="contract-readonly">进入书旅后，可在这里签下、履约或毁约。</div>` : ''}
  </div>`;
}
function renderBagTab(s, editable) {
  const flags = s.flags || {};
  const marks = [['第一折 · 启程', flags.bookmark1], ['第二折 · 迷途', flags.bookmark2], ['第三折 · 终章', flags.bookmark3]];
  const stg = STAGES[s.stage] || STAGES.c1_find_azhu, ch = CHAPTERS[s.chapter];
  const ownedCount = Object.keys(s.roster).filter(id => s.roster[id] && s.roster[id].owned).length;
  const endingCards = ['home', 'stay', 'share'].map(key => {
    const e = ENDINGS[key], got = meta.endings.includes(key);
    return `<div class="ending-slot ${got ? 'unlocked' : ''}" style="${got ? `--accent:${e.color}` : ''}"><span class="es-num">${e.numeral.replace('ENDING ', '')}</span><div><b>${got ? e.title : '？？？'}</b><small>${got ? e.en : '尚未写下的结局'}</small></div>${got ? '<i>已收录</i>' : '<i>未解锁</i>'}</div>`;
  }).join('');
  return `<div class="bag-tab">
    <div class="bag-col">
      <section class="bag-section">
        <div class="section-cap">故事进度 <span>${ch.label} · ${ch.name}</span></div>
        <div class="current-quest"><small>当前旅程</small><b>${esc(stg.title)}</b><p>${esc(stg.objective)}</p></div>
        <div class="bookmark-row">${marks.map(([name, got]) => `<div class="bookmark ${got ? 'got' : ''}"><span class="bm-icon">▱</span><b>${got ? name : '未寻回的书签'}</b><small>${got ? '已夹入旧书' : '还在墨弥亚的某处'}</small></div>`).join('')}</div>
      </section>
      <section class="bag-section">
        <div class="section-cap">已经写下的结局 <span>${meta.endings.filter(k => ENDINGS[k]).length} / 3</span></div>
        <div class="ending-slots">${endingCards}</div>
        <p class="bag-hint">在终章星台，把最后一笔落在空白书页上，便会写下属于你的结局。每个结局都会被收录在这里。</p>
      </section>
    </div>
    <div class="bag-col">
      <section class="bag-section">
        <div class="section-cap">我的行囊</div>
        <div class="item-grid">
          <div class="item-card"><span class="item-icon gem">◆</span><div><b>${s.crystals}</b><small>墨晶 · 用于唤墨</small></div></div>
          <div class="item-card"><span class="item-icon herb">✿</span><div><b>${s.inventory.herb || 0}</b><small>疗伤草 · 战斗中恢复生命</small></div></div>
          <div class="item-card"><span class="item-icon echo">✦</span><div><b>${ownedCount} / ${HERO_LIST.length}</b><small>回声 · 已唤回 / 全部</small></div></div>
        </div>
        <div class="bag-item-note"><b>疗伤草</b><span>在战斗中消耗一回合，为生命比例最低的队友恢复 35% 最大生命。可在宝箱、剧情与首领奖励中获得。</span></div>
      </section>
      <section class="bag-section">
        <div class="section-cap">旅途档案</div>
        <div class="stat-grid">
          <div><small>战斗胜利</small><b>${s.stats.wins || 0}</b></div>
          <div><small>累计唤墨</small><b>${s.gacha.total || 0}</b></div>
          <div><small>行旅团等级</small><b>Lv.${s.level}</b></div>
          <div><small>战斗次数</small><b>${s.stats.battles || 0}</b></div>
        </div>
        ${editable ? `<button class="btn btn-gold bag-go" data-action="menu-goto-gacha">✦ 前往万卷灯「唤墨」</button>` : `<button class="btn btn-ghost bag-go" data-action="close-menu">返回标题</button>`}
      </section>
    </div>
  </div>`;
}
function renderGuideTab(s, editable) {
  const ctl = [
    ['WASD / 方向键', '在地图中自由移动'], ['E / 空格 / 回车', '与人物、宝箱、光门互动'], ['G', '打开「唤墨」'], ['Esc', '打开 / 收起行旅手册'], ['1 – 4', '战斗中：普攻 / 秘技 / 守备 / 疗伤草'], ['Tab', '战斗中：切换攻击目标']
  ];
  return `<div class="guide-tab">
    <div class="guide-col">
      <section class="guide-section">
        <div class="section-cap">操作方式</div>
        <div class="key-table">${ctl.map(([k, v]) => `<div><kbd>${k}</kbd><span>${v}</span></div>`).join('')}</div>
      </section>
      <section class="guide-section">
        <div class="section-cap">元素克制</div>
        <div class="element-cycle">
          <div class="cycle-row"><span class="el-pill elem-焰">焰</span><i>克制 ▸</i><span class="el-pill elem-森">森</span><i>克制 ▸</i><span class="el-pill elem-潮">潮</span><i>克制 ▸</i><span class="el-pill elem-焰">焰</span></div>
          <p>克制时伤害 ×1.35，被克制时伤害 ×0.75；<b>星</b>属性不参与循环，也不被任何属性克制。敌人卡片上会标出当前行动者的克制关系。</p>
        </div>
      </section>
    </div>
    <div class="guide-col">
      <section class="guide-section">
        <div class="section-cap">战斗要诀</div>
        <ul class="tip-list">
          <li><b>看速度：</b>顶部行动顺序条会预告接下来的回合。高速度的回声能更早出手。</li>
          <li><b>善用秘技：</b>秘技有冷却回合；点击敌人或按 Tab 可切换目标。范围秘技会自动命中全体敌人。</li>
          <li><b>守备与疗伤草：</b>守备会减伤 50% 直到下一次行动；疗伤草不消耗秘技冷却，但每人每场战斗只带着你行囊里的数量。</li>
          <li><b>首领阶段：</b>首领生命下降到一定比例时会进入新阶段并强化，留意战斗中的提示。</li>
          <li><b>战败不必怕：</b>可以立即重整旗鼓再次挑战，或回到最近的安全地点整备。</li>
          <li><b>墨契司：</b>在「墨契」页签可借墨晶或借一份回声共鸣。履约提升公开信誉，毁约立刻占便宜但会扣信誉；信誉影响后续借款额度、同行契资格与守约回礼。</li>
        </ul>
      </section>
      <section class="guide-section">
        <div class="section-cap">旅途设置</div>
        <div class="guide-actions">
          <button class="btn btn-ghost" data-action="toggle-sound">♪ 音乐与音效：${meta.sound ? '开' : '关'}</button>
          ${editable ? `<button class="btn btn-ghost" data-action="menu-title">保存并返回标题</button>` : `<button class="btn btn-ghost" data-action="close-menu">返回标题</button>`}
          <button class="btn btn-danger-soft" data-action="menu-reset">清除存档并重新开始</button>
        </div>
        <p class="bag-hint">游戏进度会自动保存在本机浏览器中（localStorage）。清理浏览器站点数据会同时清除存档。当前为 v2.3 高清体素版，无联网与内购。</p>
      </section>
    </div>
  </div>`;
}

/* ============================================================
 * 结局
 * ============================================================ */
function showEnding(key) {
  if (!state) return;
  if (!ENDINGS[key]) key = 'home';
  endingKey = key;
  if (!meta.endings.includes(key)) { meta.endings.push(key); saveMeta(); }
  state.flags['ending_' + key] = true;
  state.stage = 'c4_done';
  saveState();
  setMode('ending');
  Sound.setMusic('title');
  renderEnding();
  setTimeout(() => Sound.sfx('reveal5'), 180);
}
function renderEnding() {
  const e = ENDINGS[endingKey] || ENDINGS.home, s = state || viewState();
  const ownedCount = Object.keys(s.roster).filter(id => s.roster[id] && s.roster[id].owned).length;
  const paras = e.paragraphs.map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  const f = s.flags || {}, echoes = [];
  if (f.azhu_attitude === 'kind') echoes.push('你一直记得阿烛婆婆的话：回声不是兵器，而是被某个人认真写下的名字。');
  if (f.library_choice === 'listen') echoes.push('你选择先听见书里的痛，再翻到最后一页。');
  else if (f.library_choice === 'wake') echoes.push('你选择先唤醒仍在等待的人，再翻到最后一页。');
  if (f.yilan_promise === 'save' && endingKey !== 'home') echoes.push('风铃原的那句承诺，你终究带到了终章星台。');
  if (f.patted_beast === 'yes') echoes.push('那只被你摸过头的吞字兽，大概也在萤灯镇替你留着一盏灯。');
  const echoHtml = echoes.length ? `<div class="story-echo"><span>✦ 留在书页边角的话</span>${echoes.map(t => `<p>${esc(t)}</p>`).join('')}</div>` : '';
  els.endingLayer.innerHTML = `<div class="ending-screen ${endingKey}">
    <div class="ending-scrim"></div>
    <div class="ending-window">
      <aside class="ending-left">
        <div class="ending-numeral">${e.numeral}</div>
        <div class="ending-en">${e.en}</div>
        <h2 class="ending-title">${e.title}</h2>
        <div class="ending-rule"><i></i><span>✦</span><i></i></div>
        <p class="ending-tagline">${esc(e.tagline)}</p>
        <div class="ending-stats">
          <div><small>旅团等级</small><b>Lv.${s.level}</b></div>
          <div><small>唤回回声</small><b>${ownedCount} / ${HERO_LIST.length}</b></div>
          <div><small>战斗胜利</small><b>${s.stats.wins || 0}</b></div>
          <div><small>已见结局</small><b>${meta.endings.filter(k => ENDINGS[k]).length} / 3</b></div>
        </div>
        <div class="ending-actions">
          <button class="btn btn-gold" data-action="ending-continue">继续漫游 ▸</button>
          <button class="btn btn-ghost" data-action="ending-title">回到标题</button>
        </div>
        <div class="ending-collection">✦ 结局已收录至「行囊 / 旅途档案」</div>
      </aside>
      <article class="ending-story">
        <div class="story-cap"><span>终章 · 未竟之页</span><em>THE LAST PAGE</em></div>
        <div class="story-text">${paras}</div>
        ${echoHtml}
        <div class="story-sign">—— 世界正在翻页，而你，是它漏写的那一行。 ——</div>
      </article>
    </div>
  </div>`;
}
function enterWorldAfterEnding() {
  if (!state) { showTitle(); return; }
  setMode('world');
  updateHud(); updateInteractPrompt(true);
  saveState();
  Sound.sfx('confirm');
  toast('故事已合卷，书页仍可继续漫游。', 'info', '✦');
}
function endingToTitle() { Sound.sfx('confirm'); showTitle(); }

/* ============================================================
 * 回合制战斗
 * ============================================================ */
let battleSeq = 0;
function bWait(ms) { return wait(Math.max(25, ms / (battle ? battle.speed : 1))); }
function bActors(B = battle) { return B ? [...B.allies, ...B.enemies] : []; }
function bByUid(uid) { return bActors().find(a => a.uid === uid) || null; }
function bAlive(list) { return list.filter(a => a.alive); }
function bLowestHp(list) { return list.filter(a => a.alive).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0] || null; }
function bEnsureTarget() {
  if (!battle) return null;
  if (!battle.enemies[battle.selectedTarget] || !battle.enemies[battle.selectedTarget].alive) {
    const i = battle.enemies.findIndex(e => e.alive);
    if (i >= 0) battle.selectedTarget = i;
  }
  return battle.enemies[battle.selectedTarget] || null;
}
function bCurrentAlly() {
  if (!battle || !battle.current) return null;
  const a = bByUid(battle.current);
  return a && a.side === 'ally' ? a : null;
}
function encounterKinds(enc) {
  const e = (MAP_DEFS[state.chapter].enemies || []).find(x => x.id === enc.mapEnemyId);
  if (e && Array.isArray(e.group) && e.group.length) return e.group.slice(0, 3);
  return [enc.kind];
}
function beginBattleFromMap(enemy, viaBoss = false) {
  const enc = {
    mapEnemyId: enemy.id, kind: enemy.kind, kinds: enemy.group && enemy.group.length ? enemy.group.slice(0, 3) : [enemy.kind],
    boss: !!enemy.boss || viaBoss, chapter: state.chapter, tx: enemy.tx, ty: enemy.ty
  };
  startBattle(enc);
}
function startBattle(enc) {
  if (!state) return;
  clearHeldKeys();
  if (!enc.kinds) enc.kinds = [enc.kind];
  // 保存开战前的书页
  saveState();
  const oldLevel = state.level;
  const warmth = Math.min(10, parseInt(state.flags.molanWarmth, 10) || 0);
  const warmMul = 1 + warmth * 0.08;
  const allies = state.party.slice(0, 4).map((heroId, i) => {
    const h = HEROES[heroId], res = state.roster[heroId] ? (state.roster[heroId].res || 0) : 0, st = heroStats(h, state.level, res);
    const warmHp = Math.round(st.hp * warmMul);
    return {
      uid: 'a' + i, side: 'ally', heroId, artId: h.art, name: h.name, title: h.title, element: h.element, rarity: h.rarity, lvl: state.level,
      hp: warmHp, maxHp: warmHp, atk: Math.round(st.atk * warmMul), def: Math.round(st.def * warmMul), spd: st.spd, shield: 0, shieldUntil: 0, cd: 0,
      defending: false, burn: null, alive: true, skill: h.skill, basicName: h.basic, resonance: res
    };
  });
  const enemies = enc.kinds.map((kind, i) => {
    const d = ENEMY_DEFS[kind];
    return {
      uid: 'e' + i, side: 'enemy', kind, name: d.name, element: d.element, lvl: d.lv, hp: d.hp, maxHp: d.hp, atk: d.atk, def: d.def, spd: d.spd,
      shield: 0, shieldUntil: 0, defending: false, burn: null, alive: true, cds: d.skills.map(() => 0), skills: d.skills, defData: d,
      exp: d.exp || 0, crystals: d.crystals || 0, herbs: d.herbs || 0, phaseIdx: 0, phases: d.phases || (d.phase ? [d.phase] : []), boss: !!d.boss
    };
  });
  battle = {
    encounter: enc, allies, enemies, order: [], turnPos: 0, round: 0, current: null, selectedTarget: 0,
    phase: 'init', busy: false, auto: false, speed: 1, log: [], ended: false, result: null, token: ++battleSeq,
    herbsStart: state.inventory.herb || 0, levelBefore: oldLevel, roundBannerAt: 0, warmth
  };
  setMode('battle');
  els.eventShield?.classList.add('hidden');
  renderBattleSkeleton();
  renderBattleAll();
  Sound.unlock();
  beginBattleFlow(battle);
}
async function beginBattleFlow(B) {
  if (battle !== B) return;
  const names = B.enemies.map(e => e.name).join('、');
  showBattleBanner(B.encounter.boss ? `首领 · ${ENEMY_DEFS[B.enemies[0].kind].name}` : `遭遇 · ${names}`, 900);
  await wait(720);
  if (battle !== B) return;
  B.round = 0; startNewBattleRound(B, true);
  B.phase = 'start';
  battleNextTurn();
}
function startNewBattleRound(B, silent = false) {
  B.round++;
  B.order = bActors(B).filter(a => a.alive).sort((a, b) => (b.spd - a.spd) + (Math.random() - .5) * 1.4);
  B.turnPos = 0;
  if (B.round > 1 && !silent) showBattleBanner(`第 ${B.round} 回合`, 520);
  B.roundBannerAt = B.round;
}
function renderBattleSkeleton() {
  els.battleLayer.innerHTML = `<div class="battle-top">
      <div class="battle-round-badge"><small>ROUND</small><b id="b-round">1</b></div>
      <div class="battle-warmth hidden" id="battle-warmth"></div>
      <div class="turn-order-wrap"><span class="order-cap">行动顺序</span><div class="turn-order" id="turn-order"></div></div>
      <div class="battle-tools"><button class="battle-tool" data-action="battle-auto" id="battle-auto-btn">自动 OFF</button><button class="battle-tool" data-action="battle-speed" id="battle-speed-btn">速度 ×1</button></div>
    </div>
    <div class="battle-arena"><div class="battle-enemies" id="battle-enemies"></div><div class="battle-allies" id="battle-allies"></div></div>
    <div class="battle-command pixel-panel" id="battle-command"></div>
    <div id="battle-floaters"></div><div id="battle-banner" class="battle-banner hidden"></div><div id="battle-overlay" class="battle-overlay hidden"></div>`;
}
function bAvatar(a) { return a.side === 'ally' ? portraitUrl(a.artId) : enemyPortraitUrl(a.kind); }
function renderBattleTop() {
  if (!battle) return;
  const rb = $('#b-round', els.battleLayer); if (rb) rb.textContent = Math.max(1, battle.round);
  const warmthEl = $('#battle-warmth', els.battleLayer);
  if (warmthEl) {
    if (battle.warmth > 0) { warmthEl.classList.remove('hidden'); warmthEl.textContent = `墨灯余温 +${battle.warmth * 8}%`; warmthEl.title = '墨灯余温：全队生命、攻击、防御提高'; }
    else warmthEl.classList.add('hidden');
  }
  const autoBtn = $('#battle-auto-btn', els.battleLayer), speedBtn = $('#battle-speed-btn', els.battleLayer);
  if (autoBtn) { autoBtn.textContent = battle.auto ? '自动 ON' : '自动 OFF'; autoBtn.classList.toggle('on', battle.auto); }
  if (speedBtn) { speedBtn.textContent = `速度 ×${battle.speed}`; speedBtn.classList.toggle('on', battle.speed > 1); }
  const strip = $('#turn-order', els.battleLayer); if (!strip) return;
  let sequence;
  if (battle.order.length) {
    sequence = battle.order.slice(battle.turnPos).filter(a => a.alive);
    const nextRound = bActors().filter(a => a.alive).sort((a, b) => b.spd - a.spd);
    sequence = sequence.concat(nextRound);
  } else {
    sequence = bActors().filter(a => a.alive).sort((a, b) => b.spd - a.spd);
  }
  sequence = sequence.slice(0, 8);
  strip.innerHTML = sequence.map((a, i) => `<div class="order-chip ${a.side} ${i === 0 ? 'current' : ''} ${a.uid === battle.current ? 'acting' : ''}" title="${esc(a.name)} · 速度 ${a.spd}"><img src="${bAvatar(a)}" alt=""><span>${esc(a.name)}</span>${i === 0 ? '<em>行动</em>' : ''}</div>`).join('');
}
function renderBattleEnemies() {
  if (!battle) return;
  const box = $('#battle-enemies', els.battleLayer); if (!box) return;
  const target = bEnsureTarget();
  const actor = bCurrentAlly();
  box.className = 'battle-enemies count-' + battle.enemies.length;
  box.innerHTML = battle.enemies.map((e, i) => {
    const isTarget = target === e;
    let rel = '';
    if (actor && e.alive) {
      const mult = elementMult(actor.element, e.element);
      if (mult > 1) rel = '<span class="rel-tag good">克制</span>';
      else if (mult < 1) rel = '<span class="rel-tag bad">被克</span>';
      else rel = '<span class="rel-tag neutral">平势</span>';
    }
    const eh = battle.enemies.length === 1 ? (e.boss ? 238 : 196) : (e.boss ? 205 : 146);
    return `<div class="enemy-unit ${isTarget ? 'targeted' : ''} ${e.alive ? '' : 'dead'} ${e.boss ? 'is-boss' : ''}" data-action="battle-target" data-index="${i}" data-actor="${e.uid}">
      <div class="target-arrow">▼</div>
      <div class="enemy-art" style="height:${eh}px"><img src="${enemySpriteUrl(e.kind)}" alt="${esc(e.name)}"></div>
      <div class="enemy-plate">
        <div class="enemy-name-row"><b>${esc(e.name)}</b><span class="lv">Lv.${e.lvl}</span></div>
        <div class="enemy-tags"><span class="el-tag elem-${e.element}">${e.element}</span>${rel}${e.shield > 0 ? `<span class="tag-shield">盾 ${e.shield}</span>` : ''}${e.burn ? `<span class="tag-burn">灼烧 ${e.burn.turns}</span>` : ''}</div>
        <div class="hp-bar enemy-hp"><i style="width:${clamp(e.hp / e.maxHp * 100, 0, 100)}%"></i><span>${e.hp} / ${e.maxHp}</span></div>
      </div>
    </div>`;
  }).join('');
}
function renderBattleAllies() {
  if (!battle) return;
  const box = $('#battle-allies', els.battleLayer); if (!box) return;
  box.innerHTML = battle.allies.map(a => `<div class="ally-card ${a.uid === battle.current && a.alive ? 'active' : ''} ${a.alive ? '' : 'dead'} ${a.defending ? 'guarding' : ''}" data-actor="${a.uid}">
    <div class="ally-art"><img src="${portraitUrl(a.artId)}" alt=""><span class="el-tag elem-${a.element}">${a.element}</span>${a.defending ? '<span class="guard-tag">守备</span>' : ''}</div>
    <div class="ally-name"><b>${esc(a.name)}</b><small>Lv.${a.lvl} · ${esc(a.title)}</small></div>
    <div class="hp-bar ally-hp"><i style="width:${clamp(a.hp / a.maxHp * 100, 0, 100)}%"></i><span>${a.hp} / ${a.maxHp}</span></div>
    <div class="ally-status"><span class="cd-pill ${a.cd > 0 ? 'cooling' : 'ready'}">${a.cd > 0 ? '秘技 ' + a.cd : '秘技就绪'}</span>${a.shield > 0 ? `<span class="shield-pill">盾 ${a.shield}</span>` : ''}${a.burn ? `<span class="burn-pill">灼烧 ${a.burn.turns}</span>` : ''}</div>
  </div>`).join('');
}
function renderBattleCommand() {
  if (!battle) return;
  const box = $('#battle-command', els.battleLayer); if (!box) return;
  const actor = bByUid(battle.current);
  const lastLog = battle.log.length ? battle.log[battle.log.length - 1] : '';
  const logHtml = `<div class="cmd-log"><span>▸</span><div>${esc(lastLog || '战斗开始。观察敌人的属性，选择最合适的行动。')}</div></div>`;
  if (!actor || !actor.alive) { box.innerHTML = `<div class="cmd-waiting"><span class="spinner-dot"></span> 回合交替中…</div>${logHtml}`; return; }
  const canAct = battle.phase === 'choose' && actor.side === 'ally' && !battle.busy && !battle.ended;
  if (actor.side === 'enemy' || battle.phase === 'anim' || battle.phase === 'start' || battle.phase === 'transition') {
    const label = actor.side === 'enemy' ? `${actor.name} 正在行动…` : `${actor.name} 正在行动…`;
    box.innerHTML = `<div class="cmd-thinking"><img src="${bAvatar(actor)}" alt=""><div><small>${actor.side === 'enemy' ? '敌方回合' : '行动中'}</small><b>${esc(label)}</b></div><span class="thinking-dots"><i></i><i></i><i></i></span></div>${logHtml}`;
    return;
  }
  // 己方选择行动
  const target = bEnsureTarget();
  const sk = actor.skill, herb = state.inventory.herb || 0;
  const disabledAll = !canAct;
  const skillSub = actor.cd > 0 ? `冷却中 · 还需 ${actor.cd} 回合` : sk.desc;
  const btn = (act, key, title, sub, disabled) => `<button class="cmd-btn" data-action="battle-act" data-act="${act}" ${disabled ? 'disabled' : ''} title="${esc(sub)}"><kbd>${key}</kbd><div><b>${esc(title)}</b><small>${esc(sub)}</small></div></button>`;
  box.innerHTML = `<div class="cmd-head">
      <div class="cmd-actor"><img src="${bAvatar(actor)}" alt=""><div><small>轮到 ${esc(actor.name)} 行动 · ${actor.element} · ${esc(HEROES[actor.heroId].role)}</small><b>${esc(actor.name)} <em>${esc(actor.title)}</em></b></div></div>
      <div class="cmd-target">当前目标 <b>${target ? esc(target.name) : '—'}</b><small>点击敌人或按 Tab 切换</small></div>
    </div>
    <div class="cmd-grid">
      ${btn('basic', '1', '普攻 · ' + actor.basicName, `基础攻击 · 100% ${actor.element}伤害`, disabledAll)}
      ${btn('skill', '2', '秘技 · ' + sk.name, skillSub, disabledAll || actor.cd > 0)}
      ${btn('defend', '3', '守备', '减伤 50% · 持续到下次行动', disabledAll)}
      ${btn('item', '4', '疗伤草 ×' + herb, herb > 0 ? '恢复生命最低队友 35% 最大生命' : '行囊里没有疗伤草了', disabledAll || herb <= 0)}
    </div>
    ${battle.phase === 'thinking' ? `<div class="cmd-auto-note">自动战斗中… 再点右上角「自动」可接管操作</div>` : ''}
    ${logHtml}`;
}
function renderBattleAll() {
  if (!battle) return;
  renderBattleTop(); renderBattleEnemies(); renderBattleAllies(); renderBattleCommand();
  const layer = els.battleLayer;
  layer.dataset.phase = battle.phase;
}
function addLog(text) { if (!battle) return; battle.log.push(text); if (battle.log.length > 30) battle.log.shift(); }
function showBattleBanner(text, ms = 900) {
  const el = $('#battle-banner', els.battleLayer); if (!el) return;
  el.textContent = text; el.classList.remove('hidden');
  el.classList.remove('banner-pop'); void el.offsetWidth; el.classList.add('banner-pop');
  clearTimeout(showBattleBanner._t);
  showBattleBanner._t = setTimeout(() => {if (el && el.isConnected) el.classList.add('hidden');}, ms);
}
function floatBattleText(uid, text, kind = 'damage', sub = '') {
  if (!battle) return;
  const layer = els.battleLayer, holder = $('#battle-floaters', layer), card = layer.querySelector(`[data-actor="${uid}"]`);
  if (!holder || !card) return;
  const art = card.querySelector('.enemy-art') || card.querySelector('.ally-art') || card;
  const br = art.getBoundingClientRect(), lr = layer.getBoundingClientRect();
  const scale = lr.width / 1280;
  const x = (br.left - lr.left) / scale + br.width / (2 * scale) + rnd(-18, 18) - 55;
  const y = (br.top - lr.top) / scale + br.height / (3 * scale) + rnd(-8, 8) - 20;
  const d = document.createElement('div');
  d.className = 'float-num kind-' + kind + (sub && sub.includes('暴击') ? ' is-crit' : '');
  d.style.left = x + 'px'; d.style.top = y + 'px';
  d.innerHTML = `<b>${esc(text)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`;
  holder.appendChild(d);
  setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 1200);
}
function flashBattleActor(uid, cls) {
  if (!battle) return;
  const el = els.battleLayer.querySelector(`[data-actor="${uid}"]`); if (!el) return;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  setTimeout(() => { if (el.isConnected) el.classList.remove(cls); }, 520);
}
function lungeBattleActor(uid) {
  if (!battle) return;
  const el = els.battleLayer.querySelector(`[data-actor="${uid}"]`); if (!el) return;
  el.classList.remove('attacking'); void el.offsetWidth; el.classList.add('attacking');
  setTimeout(() => { if (el.isConnected) el.classList.remove('attacking'); }, 520);
}
function cycleBattleTarget() {
  if (!battle || battle.ended || !['choose', 'thinking'].includes(battle.phase)) return;
  const aliveIdx = battle.enemies.map((e, i) => e.alive ? i : -1).filter(i => i >= 0);
  if (aliveIdx.length < 2) return;
  const pos = aliveIdx.indexOf(battle.selectedTarget);
  battle.selectedTarget = aliveIdx[(pos + 1) % aliveIdx.length];
  Sound.sfx('click');
  renderBattleEnemies(); renderBattleCommand();
}
function selectBattleTarget(idx) {
  if (!battle || battle.ended) return;
  const e = battle.enemies[idx];
  if (!e || !e.alive) return;
  if (battle.selectedTarget === idx) return;
  battle.selectedTarget = idx; Sound.sfx('click');
  renderBattleEnemies(); renderBattleCommand();
}
function toggleBattleAuto() {
  if (!battle || battle.ended || battle.result) return;
  battle.auto = !battle.auto; Sound.sfx('click'); renderBattleAll();
  if (battle.auto && battle.phase === 'choose') {
    const actor = bCurrentAlly(); if (!actor) return;
    battle.phase = 'thinking'; renderBattleAll();
    const B = battle;
    setTimeout(() => {
      if (battle !== B || B.ended || B.phase !== 'thinking' || !B.auto) return;
      const act = chooseAutoAction(actor);
      startAllyAction(B, actor, act);
    }, 430);
  }
}
function toggleBattleSpeed() {
  if (!battle || battle.ended) return;
  battle.speed = battle.speed === 1 ? 2 : 1; Sound.sfx('click'); renderBattleTop();
}
function chooseAutoAction(actor) {
  const allies = bAlive(battle.allies), enemies = bAlive(battle.enemies);
  if (!enemies.length) return 'basic';
  let low = enemies[0], lowIdx = battle.enemies.indexOf(low);
  enemies.forEach((e) => { if (e.hp / e.maxHp < low.hp / low.maxHp) { low = e; lowIdx = battle.enemies.indexOf(e); } });
  battle.selectedTarget = lowIdx;
  const hurt = bLowestHp(allies), lowRatio = hurt ? hurt.hp / hurt.maxHp : 1;
  const injured = allies.filter(a => a.hp / a.maxHp < .72).length;
  const sk = actor.skill;
  if (actor.cd <= 0) {
    if (sk.kind === 'heal_lowest') { if (lowRatio < .72) return 'skill'; }
    else if (sk.kind === 'heal_all') { if (injured >= 2 || lowRatio < .55) return 'skill'; }
    else return 'skill';
  }
  if ((state.inventory.herb || 0) > 0 && lowRatio < .29) return 'item';
  return 'basic';
}
function chooseBattleAction(act) {
  if (!battle || battle.phase !== 'choose' || battle.busy || battle.ended) return;
  const actor = bCurrentAlly(); if (!actor || !actor.alive) return;
  if (act === 'skill' && actor.cd > 0) { Sound.sfx('cancel'); return; }
  if (act === 'item' && (state.inventory.herb || 0) <= 0) { Sound.sfx('cancel'); toast('行囊里没有疗伤草了。', 'warn'); return; }
  Sound.sfx('click');
  startAllyAction(battle, actor, act);
}
function startAllyAction(B, actor, act) {
  if (!B || battle !== B || B.ended) return;
  B.phase = 'anim'; B.busy = true;
  const built = buildAllyAction(B, actor, act);
  if (!built) { B.phase = 'choose'; B.busy = false; renderBattleAll(); return; }
  renderBattleAll();
  animateAllyAction(B, actor, act, built);
  (async () => {
    await bWait(680 + Math.min(4, built.effects.length) * 90);
    if (battle !== B) return;
    await battleAfterAction(B);
  })();
}
function _hit(source, target, power, opts = {}) {
  const mult = elementMult(opts.element || source.element, target.element);
  const crit = !opts.noCrit && Math.random() < 0.09;
  let base = source.atk * power * mult * rnd(.94, 1.06) * (opts.bonusMult || 1);
  if (crit) base *= 1.5;
  let dmg = Math.max(1, Math.round(base - target.def * 0.46));
  if (target.defending) dmg = Math.max(1, Math.round(dmg * 0.5));
  let absorbed = Math.min(target.shield || 0, dmg);
  if (absorbed > 0) { target.shield -= absorbed; dmg -= absorbed; if (target.shield <= 0) target.shield = 0; }
  target.hp = Math.max(0, target.hp - dmg);
  if (target.hp <= 0) { target.alive = false; target.defending = false; target.shield = 0; target.burn = null; }
  return { amount: dmg, absorbed, crit, mult, killed: !target.alive };
}
function _hitEffect(res, target) {
  const subParts = [];
  if (res.crit) subParts.push('暴击');
  if (res.mult > 1) subParts.push('克制');
  else if (res.mult < 1) subParts.push('抵抗');
  if (res.absorbed > 0) subParts.push('护盾 -' + res.absorbed);
  return { uid: target.uid, text: res.amount > 0 ? '-' + res.amount : '0', kind: res.amount > 0 ? 'damage' : 'blocked', sub: subParts.join(' ') };
}
function _healTo(target, amount) {
  const before = target.hp; target.hp = Math.min(target.maxHp, target.hp + amount);
  return target.hp - before;
}
function _applyPhaseChecks(B, lines) {
  const triggered = [];
  for (const e of B.enemies) {
    if (!e.alive) continue;
    while (e.phaseIdx < e.phases.length && e.hp / e.maxHp <= e.phases[e.phaseIdx].at) {
      const ph = e.phases[e.phaseIdx]; e.atk = Math.round(e.atk * ph.atkMult); e.phaseIdx++;
      lines.push(ph.line); triggered.push(ph.line);
    }
  }
  return triggered;
}
function buildAllyAction(B, actor, act) {
  const effects = [], lines = [], phases = [];
  const addHitLine = (source, target, res) => {
    lines.push(`${source.name} 对 ${target.name} 造成 ${res.amount} 点伤害${res.crit ? '（暴击）' : ''}${res.absorbed ? `，护盾吸收 ${res.absorbed}` : ''}${res.killed ? `，${target.name} 倒下了！` : '。'}`);
  };
  if (act === 'defend') {
    actor.defending = true;
    effects.push({ uid: actor.uid, text: '守备', kind: 'guard', sub: '减伤 50%' });
    lines.push(`${actor.name} 摆出守备姿态，直到下次行动前受到的伤害减半。`);
  } else if (act === 'item') {
    if ((state.inventory.herb || 0) <= 0) return null;
    state.inventory.herb--;
    const target = bLowestHp(B.allies); if (!target) return null;
    const amount = _healTo(target, Math.max(1, Math.round(target.maxHp * .35)));
    effects.push({ uid: target.uid, text: '+' + amount, kind: 'heal', sub: '疗伤草' });
    lines.push(`${actor.name} 使用疗伤草，为 ${target.name} 恢复了 ${amount} 点生命。`);
  } else if (act === 'basic') {
    const target = bEnsureTarget(); if (!target) return null;
    const res = _hit(actor, target, 1.0);
    effects.push(_hitEffect(res, target)); addHitLine(actor, target, res);
    lines[lines.length - 1] = `${actor.name} 挥舞「${actor.basicName}」！` + lines[lines.length - 1];
  } else if (act === 'skill') {
    if (actor.cd > 0) return null;
    const sk = actor.skill, target = bEnsureTarget();
    actor.cd = sk.cd;
    lines.push(`${actor.name} 施放秘技「${sk.name}」！`);
    const allies = bAlive(B.allies), enemies = bAlive(B.enemies);
    const hitOne = (t, power, o = {}) => { const res = _hit(actor, t, power, o); effects.push(_hitEffect(res, t)); addHitLine(actor, t, res); return res; };
    if (sk.kind === 'strike_heal') {
      if (target) hitOne(target, sk.power);
      const low = bLowestHp(allies);
      if (low) { const amt = _healTo(low, Math.max(1, Math.round(actor.atk * 1.05 + 16))); effects.push({ uid: low.uid, text: '+' + amt, kind: 'heal', sub: '墨生' }); lines.push(`${low.name} 被墨光包裹，恢复了 ${amt} 点生命。`); }
    } else if (sk.kind === 'aoe') {
      enemies.forEach(t => hitOne(t, sk.power));
    } else if (sk.kind === 'aoe_teamshield') {
      enemies.forEach(t => hitOne(t, sk.power));
      allies.forEach(a => { const amt = Math.round(a.maxHp * sk.shieldPct); a.shield = (a.shield || 0) + amt; a.shieldUntil = B.round + 1; effects.push({ uid: a.uid, text: '+' + amt, kind: 'shield', sub: '晨光护盾' }); });
      lines.push(`破晓的晨光化作护盾，守护着行旅团。`);
    } else if (sk.kind === 'aoe_time') {
      enemies.forEach(t => hitOne(t, sk.power));
      allies.forEach(a => { if (a !== actor && a.cd > 0) { a.cd--; effects.push({ uid: a.uid, text: '冷却 -1', kind: 'buff', sub: '' }); } });
      lines.push(`时砂倒流，其他队友的秘技冷却缩短了 1 回合。`);
    } else if (sk.kind === 'multi' || sk.kind === 'multi_burn') {
      if (target) {
        for (let h = 0; h < (sk.hits || 2); h++) { if (!target.alive) break; hitOne(target, sk.power); }
        if (sk.kind === 'multi_burn' && target.alive) {
          const dmg = Math.max(1, Math.round(actor.atk * sk.burnPower));
          target.burn = { turns: sk.burnTurns || 2, dmg };
          effects.push({ uid: target.uid, text: '灼烧', kind: 'burn', sub: `${sk.burnTurns || 2} 回合` });
          lines.push(`${target.name} 被狐火缠上，将在行动前受到灼烧伤害。`);
        }
      }
    } else if (sk.kind === 'execute') {
      if (target) { const bonus = target.hp / target.maxHp < .35 ? (sk.executeBonus || 0) : 0; hitOne(target, sk.power, { bonusMult: 1 + bonus }); if (bonus) lines.push('猎物已露疲态——「焚风终猎」的伤害大幅提高！'); }
    } else if (sk.kind === 'strike_shield_self') {
      if (target) hitOne(target, sk.power);
      const amt = Math.round(actor.maxHp * sk.selfShieldPct); actor.shield = (actor.shield || 0) + amt; actor.shieldUntil = B.round + 1;
      effects.push({ uid: actor.uid, text: '+' + amt, kind: 'shield', sub: '守夜之盾' });
      lines.push(`${actor.name} 获得了 ${amt} 点护盾。`);
    } else if (sk.kind === 'heal_lowest') {
      const low = bLowestHp(allies);
      if (low) { const amt = _healTo(low, Math.max(1, Math.round(actor.atk * sk.healAtk + sk.healFlat))); effects.push({ uid: low.uid, text: '+' + amt, kind: 'heal', sub: sk.name }); lines.push(`${low.name} 恢复了 ${amt} 点生命。`); }
    } else if (sk.kind === 'heal_all') {
      allies.forEach(a => { const amt = _healTo(a, Math.max(1, Math.round(actor.atk * sk.healAtk + sk.healFlat))); effects.push({ uid: a.uid, text: '+' + amt, kind: 'heal', sub: sk.name }); });
      lines.push(`春风拂过，行旅团全体恢复了生命。`);
    }
  } else return null;
  phases.push(..._applyPhaseChecks(B, lines));
  addLog(lines.join(' '));
  return { effects, lines, phases };
}
function animateAllyAction(B, actor, act, built) {
  if (act === 'basic' || act === 'skill') {
    lungeBattleActor(actor.uid);
    Sound.sfx(act === 'skill' ? 'magic' : 'hit');
    if (act === 'skill' && built.effects.some(e => e.kind === 'damage')) setTimeout(() => Sound.sfx('hit'), 180);
    if (act === 'skill' && built.effects.every(e => e.kind === 'heal' || e.kind === 'buff')) Sound.sfx('heal');
  } else if (act === 'defend') Sound.sfx('shield');
  else if (act === 'item') Sound.sfx('heal');
  built.effects.forEach((ef, i) => {
    setTimeout(() => {
      if (battle !== B) return;
      floatBattleText(ef.uid, ef.text, ef.kind, ef.sub || '');
      if (ef.kind === 'damage' || ef.kind === 'blocked' || ef.kind === 'burn') flashBattleActor(ef.uid, ef.kind === 'burn' ? 'burn-shake' : 'hit-shake');
      else if (ef.kind === 'heal') flashBattleActor(ef.uid, 'heal-glow');
      else if (ef.kind === 'shield' || ef.kind === 'guard') flashBattleActor(ef.uid, 'shield-glow');
      else if (ef.kind === 'buff') flashBattleActor(ef.uid, 'heal-glow');
      if (B.phase !== 'over') { renderBattleAllies(); }
    }, 120 + i * 85);
  });
  if (built.phases.length) setTimeout(() => { if (battle === B) showBattleBanner(built.phases[0], 1650); }, 540);
}
async function battleNextTurn() {
  const B = battle; if (!B || B.ended) return;
  let guard = 0;
  while (guard++ < 20) {
    if (B.turnPos >= B.order.length || !B.order.length) {
      const alive = bActors(B).filter(a => a.alive);
      if (!alive.length) return;
      startNewBattleRound(B);
    }
    const cand = B.order[B.turnPos];
    if (cand && cand.alive) break;
    B.turnPos++;
  }
  const actor = B.order[B.turnPos]; if (!actor) return;
  B.current = actor.uid;
  if (actor.defending) actor.defending = false;
  if (actor.side === 'ally') { if (actor.cd > 0) actor.cd--; }
  else { actor.cds = actor.cds.map(c => Math.max(0, c - 1)); }
  if (actor.shield > 0 && B.round > actor.shieldUntil) actor.shield = 0;
  B.phase = 'start'; B.busy = false; renderBattleAll();
  // 灼烧在行动前结算
  if (actor.burn && actor.burn.turns > 0) {
    const d = Math.min(actor.hp, actor.burn.dmg); actor.hp -= d; actor.burn.turns--; if (actor.burn.turns <= 0) actor.burn = null;
    if (actor.hp <= 0) { actor.alive = false; actor.defending = false; actor.shield = 0; }
    addLog(`${actor.name} 受到灼烧，损失 ${d} 点生命。${actor.alive ? '' : ` ${actor.name} 倒下了。`}`);
    renderBattleAll();
    floatBattleText(actor.uid, '-' + d, 'burn', '灼烧'); flashBattleActor(actor.uid, 'burn-shake'); Sound.sfx('defeatHit');
    await bWait(540); if (battle !== B) return;
    const e = checkBattleEnd(B); if (e) { await endBattle(B, e); return; }
    if (!actor.alive) { B.turnPos++; await battleNextTurn(); return; }
  }
  if (actor.side === 'ally') {
    if (B.auto) {
      B.phase = 'thinking'; B.busy = false; renderBattleAll();
      await bWait(430); if (battle !== B || B.ended) return;
      if (!B.auto) { B.phase = 'choose'; renderBattleAll(); return; }
      const act = chooseAutoAction(actor);
      startAllyAction(B, actor, act);
    } else {
      B.phase = 'choose'; B.busy = false; renderBattleAll();
    }
  } else {
    B.phase = 'enemy'; B.busy = true; renderBattleAll();
    await bWait(500); if (battle !== B || B.ended) return;
    resolveEnemyTurn(B, actor);
  }
}
function chooseEnemySkill(actor, B) {
  const skills = actor.skills, usable = skills.map((s, i) => ({ s, i })).filter(x => actor.cds[x.i] <= 0);
  // 治疗优先
  const heal = usable.find(x => x.s.kind === 'heal');
  const low = bLowestHp(B.enemies);
  if (heal && low && low.hp / low.maxHp < .65) return heal;
  const damage = usable.filter(x => x.s.kind === 'damage');
  let best = damage.find(x => x.i === 0) || usable[0] || { s: skills[0], i: 0 };
  const options = damage.map(x => {
    let w = x.i === 0 ? 1 : 1.4;
    if (x.s.target === 'all') w = bAlive(B.allies).length >= 2 ? 2.3 : 0.65;
    else if (x.s.power >= 1.5) w = 1.75;
    return { ...x, w };
  });
  const total = options.reduce((a, x) => a + x.w, 0);
  if (!options.length) return best;
  let r = Math.random() * total;
  for (const o of options) { r -= o.w; if (r <= 0) return o; }
  return best;
}
function _pickEnemyTarget(B) {
  const alive = bAlive(B.allies); if (!alive.length) return null;
  const low = bLowestHp(alive);
  if (low && Math.random() < 0.4) return low;
  return alive[Math.floor(Math.random() * alive.length)];
}
function resolveEnemyTurn(B, actor) {
  if (!B || battle !== B || B.ended) return;
  const pick = chooseEnemySkill(actor, B);
  const sk = pick.s; actor.cds[pick.i] = sk.cd || 0;
  const effects = [], lines = [];
  lines.push(`${actor.name} 使用「${sk.name}」！`);
  if (sk.kind === 'heal') {
    const target = (sk.target === 'lowest' ? bLowestHp(B.enemies) : actor) || actor;
    const amount = Math.min(target.maxHp - target.hp, Math.max(1, Math.round(target.maxHp * sk.healPct)));
    target.hp += amount;
    effects.push({ uid: target.uid, text: '+' + amount, kind: 'heal', sub: sk.name });
    lines.push(`${target.name} 恢复了 ${amount} 点生命。`);
    Sound.sfx('heal');
  } else {
    const targets = sk.target === 'all' ? bAlive(B.allies) : [_pickEnemyTarget(B)].filter(Boolean);
    for (const t of targets) {
      const res = _hit(actor, t, sk.power);
      effects.push(_hitEffect(res, t));
      lines.push(`对 ${t.name} 造成 ${res.amount} 点伤害${res.crit ? '（暴击）' : ''}${res.absorbed ? `，护盾吸收 ${res.absorbed}` : ''}${res.killed ? `，${t.name} 倒下了！` : '。'}`);
    }
    Sound.sfx('hit');
  }
  addLog(lines.join(' '));
  renderBattleAll();
  lungeBattleActor(actor.uid);
  effects.forEach((ef, i) => {
    setTimeout(() => {
      if (battle !== B) return;
      floatBattleText(ef.uid, ef.text, ef.kind, ef.sub || '');
      flashBattleActor(ef.uid, ef.kind === 'heal' ? 'heal-glow' : 'hit-shake');
    }, 160 + i * 95);
  });
  (async () => {
    await bWait(680 + Math.min(4, effects.length) * 90);
    if (battle !== B) return;
    await battleAfterAction(B);
  })();
}
function checkBattleEnd(B) {
  if (!B) return null;
  if (!B.enemies.some(e => e.alive)) return 'victory';
  if (!B.allies.some(a => a.alive)) return 'defeat';
  return null;
}
async function battleAfterAction(B) {
  if (battle !== B || B.ended) return;
  const end = checkBattleEnd(B);
  if (end) { await endBattle(B, end); return; }
  B.phase = 'transition'; B.busy = false; B.turnPos++;
  renderBattleAll();
  await bWait(100); if (battle !== B) return;
  await battleNextTurn();
}
function grantBattleExp(amount) {
  const from = state.level; let ups = 0;
  state.exp += amount;
  while (state.level < 30 && state.exp >= expToNext(state.level)) { state.exp -= expToNext(state.level); state.level++; ups++; }
  if (state.level >= 30) { state.level = 30; state.exp = Math.min(state.exp, expToNext(30)); }
  return { from, to: state.level, ups };
}
async function endBattle(B, result) {
  if (!B || B.ended) return;
  B.ended = true; B.phase = 'over'; B.auto = false; B.busy = false; B.result = { victory: result === 'victory' };
  if (result === 'victory') {
    const exp = B.enemies.reduce((a, e) => a + e.exp, 0);
    const crystals = B.enemies.reduce((a, e) => a + e.crystals, 0);
    const herbs = B.enemies.reduce((a, e) => a + e.herbs, 0);
    const expRes = grantBattleExp(exp);
    state.crystals += crystals; state.inventory.herb = (state.inventory.herb || 0) + herbs;
    state.defeated[B.encounter.mapEnemyId] = true;
    state.stats.battles = (state.stats.battles || 0) + 1; state.stats.wins = (state.stats.wins || 0) + 1;
    state.flags.molanWarmth = 0;
    const contractNote = advanceContractOnVictory(B);
    if (!B.encounter.boss) saveState();
    Object.assign(B.result, { exp, crystals, herbs, levelsGained: expRes.ups, levelFrom: expRes.from, levelTo: expRes.to, names: B.enemies.map(e => e.name), contractNote });
    Sound.sfx(expRes.ups > 0 ? 'levelup' : 'victory');
    showVictoryOverlay(B);
  } else {
    Sound.sfx('defeat');
    showDefeatOverlay(B);
  }
}
function showVictoryOverlay(B) {
  const overlay = $('#battle-overlay', els.battleLayer); if (!overlay) return;
  const r = B.result, boss = B.encounter.boss;
  overlay.classList.remove('hidden');
  overlay.innerHTML = `<div class="battle-result victory pixel-panel">
    <div class="result-rays"></div>
    <div class="result-mark">✦</div>
    <div class="modal-eyebrow">${boss ? 'CHAPTER CLEARED' : 'VICTORY'}</div>
    <h2>${boss ? '首领击破' : '墨迹落定'}</h2>
    <p class="result-sub">${esc(r.names.join(' · '))}</p>
    <div class="result-rewards">
      <div><small>旅团经验</small><b>+${r.exp}</b></div>
      <div><small>墨晶</small><b>+${r.crystals}</b></div>
      ${r.herbs > 0 ? `<div><small>疗伤草</small><b>+${r.herbs}</b></div>` : ''}
    </div>
    ${r.levelsGained > 0 ? `<div class="result-levelup">✦ 旅团升级！Lv.${r.levelFrom} → Lv.${r.levelTo} <small>全体回声的生命、攻击、防御都已提升</small></div>` : `<div class="result-note">行旅团共享了这次成长。</div>`}
    ${r.contractNote ? `<div class="result-contract"><span>✦ 墨契</span>${esc(r.contractNote)}</div>` : ''}
    <button class="btn btn-gold result-btn" data-action="battle-continue">收下战利品 ▸</button>
  </div>`;
  renderBattleTop();
}
function showDefeatOverlay(B) {
  const overlay = $('#battle-overlay', els.battleLayer); if (!overlay) return;
  overlay.classList.remove('hidden');
  overlay.innerHTML = `<div class="battle-result defeat pixel-panel">
    <div class="result-mark">◇</div>
    <div class="modal-eyebrow">THE INK RUNS DRY</div>
    <h2>墨迹洇开了…</h2>
    <p class="result-sub">这不是结局。书页还在等你翻到下一页。</p>
    <div class="defeat-note">${B.encounter.boss ? '调整队伍、善用守备与疗伤草，或者去唤回更多回声再回来。' : '试着多利用属性克制与秘技，或者回镇上整备一下。'}</div>
    <div class="defeat-warmth">✦ 墨灯余温：下次挑战时，全队生命、攻击、防御提高 8%（可叠加至 10 层）</div>
    <div class="defeat-actions">
      <button class="btn btn-ghost" data-action="battle-retreat">暂作休整</button>
      <button class="btn btn-gold" data-action="battle-retry">再战一次 ▸</button>
    </div>
  </div>`;
  renderBattleTop();
}
function battleContinue() {
  if (!battle || !battle.result || !battle.result.victory) return;
  const B = battle, enc = B.encounter, wasBoss = enc.boss;
  battle = null; els.battleLayer.innerHTML = ''; els.battleLayer.dataset.phase = '';
  setMode('world'); updateHud(); updateInteractPrompt(true);
  world.contactLock = performance.now() + 1500;
  if (wasBoss) startBossOutro(enc);
  else { saveState(); Sound.setMusic(CHAPTERS[state.chapter].music); }
}
function startBossOutro(enc) {
  const id = enc.mapEnemyId, script = BOSS_OUTROS[id];
  Sound.setMusic(CHAPTERS[state.chapter].music);
  startDialogue(script, {
    onEnd: () => {
      if (id === 'c1_boss') {
        state.stage = 'c1_leave'; state.flags.bookmark1 = true; saveState(); updateHud();
        toast('获得书签「第一折：启程」 · 木桥上的墨雾散去了', 'reward', '✦');
      } else if (id === 'c2_boss') {
        state.stage = 'c2_leave'; state.flags.bookmark2 = true; saveState(); updateHud();
        toast('获得书签「第二折：迷途」 · 风车重新转动了', 'reward', '✦');
      } else if (id === 'c3_boss') {
        state.stage = 'c3_leave'; state.flags.bookmark3 = true; saveState(); updateHud();
        toast('获得书签「第三折：终章」 · 通往星台的阶梯已经开启', 'reward', '✦');
      } else if (id === 'c4_boss') {
        state.stage = 'c4_done'; state.flags.final_ending = state.flags.ending || 'home';
        saveState(); updateHud(); showEnding(state.flags.ending || 'home');
      }
    }
  });
}
function battleRetry() {
  if (!battle) return;
  const B = battle, enc = B.encounter;
  state.inventory.herb = B.herbsStart;
  state.flags.molanWarmth = Math.min(10, (parseInt(state.flags.molanWarmth, 10) || 0) + 1);
  battle = null; els.battleLayer.innerHTML = ''; els.battleLayer.dataset.phase = '';
  Sound.sfx('confirm');
  setTimeout(() => { if (state && mode !== 'ending') startBattle({ ...enc }); }, 30);
}
function battleRetreat() {
  if (!battle) return;
  const B = battle;
  state.inventory.herb = B.herbsStart;
  state.flags.molanWarmth = Math.min(10, (parseInt(state.flags.molanWarmth, 10) || 0) + 1);
  battle = null; els.battleLayer.innerHTML = ''; els.battleLayer.dataset.phase = '';
  if (world.safePos) { world.player.x = world.safePos.x; world.player.y = world.safePos.y; state.pos = { x: world.safePos.x, y: world.safePos.y }; }
  world.paper.x = world.player.x - 22; world.paper.y = world.player.y - 38;
  world.contactLock = performance.now() + 2200;
  setMode('world'); updateHud(); updateInteractPrompt(true); saveState();
  Sound.sfx('close');
}

/* ---------------- 敌人交互 ---------------- */
function engageRoamingEnemy(enemy) {
  if (!state || state.defeated[enemy.id] || mode !== 'world' || ui.transitioning) return;
  beginBattleFromMap(enemy, false);
}
function interactBoss(enemy) {
  if (!state || state.defeated[enemy.id]) return;
  const req = { c1_boss: 'c1_beast', c2_boss: 'c2_boss', c3_boss: 'c3_boss', c4_boss: 'c4_warden' }[enemy.id];
  if (req && state.stage !== req) {
    if (enemy.id === 'c3_boss') quickDialogue('xiaoye', '守卷人阿缇卡就在大厅里。先去问问她第三枚书签的事吧。');
    else quickDialogue('xiaoye', '现在还不到面对它的时候。先把眼前该做的事做好吧。');
    return;
  }
  const key = 'bossintro_' + enemy.id;
  if (!state.flags[key]) {
    state.flags[key] = true;
    startDialogue(BOSS_INTROS[enemy.id] || [say('xiaoye', '小心，它要攻过来了！')], {
      onEnd: () => { if (state && !state.defeated[enemy.id]) beginBattleFromMap(enemy, true); }
    });
  } else {
    beginBattleFromMap(enemy, true);
  }
}

/* ============================================================
 * 事件分发
 * ============================================================ */
function handleAction(action, el) {
  if (!action) return;
  const quiet = new Set(['gacha-pull', 'battle-act', 'battle-target', 'dialogue-choice', 'confirm-yes']);
  if (!quiet.has(action)) Sound.sfx('click');
  switch (action) {
    case 'title-continue': continueSavedGame(); break;
    case 'title-new':
      if (savedState) askConfirm({ title: '开始新的书旅？', text: '当前已经写下的书页会被新的故事覆盖。回声图鉴中未完成的冒险也会从头开始。接下来会先为新的旅人塑造模样。', yesLabel: '翻开新的一页', onYes: () => openNewGameCreator() });
      else openNewGameCreator();
      break;
    case 'creator-set': setCharacterCreatorOption(el.dataset.group, el.dataset.value); break;
    case 'creator-random': randomizeCharacterCreator(); break;
    case 'creator-reset': resetCharacterCreator(); break;
    case 'creator-cancel': closeCharacterCreator(true); break;
    case 'creator-start':
      if (isCharacterCreatorOpen()) startNewGameConfirmed(getCharacterCreatorLook());
      break;
    case 'title-archive': openMenu('roster', true); break;
    case 'title-guide': openMenu('guide', true); break;
    case 'title-sound': toggleSound(); break;
    case 'confirm-yes': {
      const c = pendingConfirm; pendingConfirm = null; renderConfirm();
      Sound.sfx('confirm'); if (c && c.onYes) c.onYes(); break;
    }
    case 'confirm-no': closeConfirm(); Sound.sfx('cancel'); break;
    case 'open-gacha': openGacha(); break;
    case 'open-menu': openMenu(el.dataset.tab || 'roster', false); break;
    case 'dialogue-choice': selectDialogueChoice(parseInt(el.dataset.index, 10)); break;
    case 'gacha-close': closeGacha(); break;
    case 'gacha-pull': startPull(parseInt(el.dataset.count, 10)); break;
    case 'gacha-rates': if (!gacha.busy) { gacha.sub = 'rates'; Sound.sfx('open'); renderGacha(); } break;
    case 'gacha-history': if (!gacha.busy) { gacha.sub = 'history'; Sound.sfx('open'); renderGacha(); } break;
    case 'gacha-sub-close': gacha.sub = null; Sound.sfx('close'); renderGacha(); break;
    case 'gacha-again': pullAgainGacha(parseInt(el.dataset.count, 10)); break;
    case 'gacha-accept': acceptGachaResults(); break;
    case 'menu-tab': menuCtx.tab = el.dataset.tab; renderMenu(); break;
    case 'menu-select-hero':
      if (HEROES[el.dataset.id]) { menuCtx.selected = el.dataset.id; menuCtx.tab = 'roster'; renderMenu(); }
      break;
    case 'menu-party-toggle': toggleMenuParty(el.dataset.id); break;
    case 'contract-pick-hero':
      if (!menuCtx.fromTitle && state && HEROES[el.dataset.id] && eligibleCompanionHeroes(state).includes(el.dataset.id)) {
        menuCtx.contractHero = el.dataset.id; Sound.sfx('click'); renderMenu();
      }
      break;
    case 'contract-sign-loan': signLoanContract(); break;
    case 'contract-sign-companion': signCompanionContract(); break;
    case 'contract-honor': {
      if (!state || !state.contract || !state.contract.active) break;
      const a = state.contract.active;
      if (a.type === 'loan') {
        if (state.crystals < a.repay) { honorContract(); break; }
        askConfirm({
          title: `履约 · 归还 ${a.repay} 墨晶？`,
          text: `归还后信誉 +${CONTRACT_HONOR_GAIN}，这份《${a.title}》将记为「履约」。`,
          yesLabel: '归还并履约', onYes: () => honorContract()
        });
      } else if (a.type === 'companion') {
        if ((a.progress || 0) < a.need) { honorContract(); break; }
        const hero = HEROES[a.heroId], payout = Math.round(a.rewardCrystals * contractRewardMult(state.contract.reputation || 0));
        askConfirm({
          title: '履约 · 完成同行契？',
          text: `${hero ? hero.name : '回声'} 已与你同行 ${a.need} 场。履约后获得 ${payout} 墨晶，信誉 +${CONTRACT_HONOR_GAIN}。`,
          yesLabel: '完成契约', onYes: () => honorContract()
        });
      }
      break;
    }
    case 'contract-betray': {
      if (!state || !state.contract || !state.contract.active) break;
      const a = state.contract.active;
      let title, text;
      if (a.type === 'loan') {
        title = '毁约 · 吞下借来的墨晶？';
        text = `你会留下 ${a.principal} 墨晶、不必归还 ${a.repay}，但信誉 −${CONTRACT_BETRAY_LOSS}，墨契司会公开记录这次毁约。`;
      } else {
        const hero = HEROES[a.heroId];
        title = '毁约 · 留下一份共鸣？';
        text = `你留下 ${hero ? hero.name : '回声'} 的共鸣 +1，结束同行契约，但信誉 −${CONTRACT_BETRAY_LOSS}，并会留下公开的毁约记录。`;
      }
      askConfirm({ title, text, yesLabel: '确认毁约', danger: true, onYes: () => betrayContract() });
      break;
    }
    case 'contract-repair-rep': repairContractReputation(); break;
    case 'close-menu': closeMenu(); break;
    case 'menu-goto-gacha': {
      const fromTitle = menuCtx.fromTitle;
      if (fromTitle) break;
      closeMenu(); setTimeout(() => { if (mode === 'world') openGacha(); }, 20);
      break;
    }
    case 'toggle-sound': toggleSound(); break;
    case 'menu-title':
      if (state) { saveState(); showTitle(); Sound.sfx('confirm'); }
      break;
    case 'menu-reset':
      askConfirm({
        title: '清除存档并重新开始？', text: '已经写下的书页、回声与旅途档案将全部清空，且无法恢复。', yesLabel: '清除并重新开始', danger: true,
        onYes: () => {
          deleteSave(); state = null; meta.endings = []; saveMeta(); renderTitleMenu();
          startNewGameConfirmed();
        }
      });
      break;
    case 'ending-continue': enterWorldAfterEnding(); break;
    case 'ending-title': endingToTitle(); break;
    case 'battle-act': chooseBattleAction(el.dataset.act); break;
    case 'battle-target': selectBattleTarget(parseInt(el.dataset.index, 10)); break;
    case 'battle-auto': toggleBattleAuto(); break;
    case 'battle-speed': toggleBattleSpeed(); break;
    case 'battle-continue': battleContinue(); break;
    case 'battle-retry': battleRetry(); break;
    case 'battle-retreat': battleRetreat(); break;
    default: break;
  }
}
function onClick(e) {
  const el = e.target.closest ? e.target.closest('[data-action]') : null;
  if (el) {
    e.preventDefault();
    const action = el.dataset.action;
    if (action === 'gacha-pull' && el.disabled) return;
    if (action === 'battle-act' && el.disabled) return;
    handleAction(action, el);
    return;
  }
  if (mode === 'dialogue' && e.target.closest && e.target.closest('#dialogue-layer')) {
    if (!e.target.closest('.dialogue-choice')) advanceDialogue();
  }
}

/* ============================================================
 * 主循环、布局与初始化
 * ============================================================ */
function resizeStage() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const scale = Math.min(vw / 1280, vh / 720);
  els.stage.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(5)})`;
}
function _frame(ts) {
  const rawDt = lastFrameTime ? (ts - lastFrameTime) / 1000 : 0;
  const dt = Math.min(.05, Math.max(0, rawDt));
  lastFrameTime = ts;
  sceneTime += dt;
  const ctx = els.ctx;
  if (!ctx) { requestAnimationFrame(_frame); return; }
  if (mode === 'title' || (mode === 'menu' && menuCtx.fromTitle)) {
    drawVoxelTitle(ctx, sceneTime);
  } else if (mode === 'battle') {
    drawVoxelBattle(ctx, state ? state.chapter : 1, sceneTime);
  } else if (mode === 'ending') {
    drawVoxelBattle(ctx, 4, sceneTime);
    ctx.save(); ctx.setTransform(ISO_SCALE, 0, 0, ISO_SCALE, 0, 0); ctx.fillStyle = 'rgba(5,8,22,.46)'; ctx.fillRect(0, 0, 480, 270); ctx.restore();
  } else if (state) {
    if (mode === 'world') updateWorld(dt);
    drawVoxelWorld(ctx, sceneTime);
  } else {
    drawVoxelTitle(ctx, sceneTime);
  }
  if (typeof isCharacterCreatorOpen === 'function' && isCharacterCreatorOpen()) drawCharacterCreatorPreview(sceneTime);
  requestAnimationFrame(_frame);
}

function initGame() {
  els = {
    stage: $('#stage'), scene: $('#scene'), titleScreen: $('#title-screen'), titleMenu: $('#title-menu'), titleSound: $('#title-sound'),
    titleSaveInfo: $('#title-save-info'), worldHud: $('#world-hud'), worldTone: $('#world-tone'), interactPrompt: $('#interact-prompt'),
    dialogueLayer: $('#dialogue-layer'), modalLayer: $('#modal-layer'), battleLayer: $('#battle-layer'), endingLayer: $('#ending-layer'),
    toastLayer: $('#toast-layer'), fadeLayer: $('#fade-layer'), confirmRoot: $('#confirm-root'), eventShield: null
  };
  els.scene.width = ISO_VIEW_W * ISO_SCALE;
  els.scene.height = ISO_VIEW_H * ISO_SCALE;
  els.ctx = els.scene.getContext('2d');
  els.ctx.imageSmoothingEnabled = true;
  meta = loadMeta();
  savedState = loadState();
  applyPlayerLook((savedState && savedState.look) || DEFAULT_PLAYER_LOOK);
  Sound.setMuted(!meta.sound);
  Sound.setMusic('title');
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearHeldKeys);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearHeldKeys(); });
  window.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('click', onClick);
  window.addEventListener('resize', resizeStage);
  window.addEventListener('pagehide', () => { if (state && ['world', 'dialogue', 'menu', 'gacha'].includes(mode)) saveState(); });
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('#stage')) e.preventDefault(); });
  renderTitleMenu();
  setMode('title');
  resizeStage();
  requestAnimationFrame(_frame);
  // 供调试与自动化试玩使用，不影响正常流程
  window.__UNWRITTEN__ = {
    getState: () => state, getMode: () => mode, getBattle: () => battle, getWorld: () => world, getDialogue: () => dialogue,
    getContract: () => state && state.contract,
    getLook: () => state && state.look, getCreator: () => ({ open: isCharacterCreatorOpen(), draft: characterCreator.draft }),
    getNpcs: () => npcWorld.list.map(n => ({ id: n.id, x: n.x, y: n.y, homeX: n.homeX, homeY: n.homeY, moving: n.moving, facing: n.facing, walkTime: n.walkTime })),
    getMeta: () => meta, getMaps: () => MAP_DEFS, getStages: () => STAGES, getEndings: () => ENDINGS,
    startNew: () => startNewGameConfirmed(), continueGame: () => continueSavedGame(), save: () => saveState(), load: () => loadState(),
    goToChapter, openMenu, openGacha, startBattle, beginBattleFromMap, setupChapterRuntime, updateHud, renderHud, renderGacha, renderMenu,
    talkNpc, interactAltar, showEnding, addCrystals: (n) => { if (state) { state.crystals += n; saveState(); updateHud(); } },
    teleport: (tx, ty) => { if (state) { const p = cellPos(tx, ty); world.player.x = p.x; world.player.y = p.y; state.pos = { x: p.x, y: p.y }; world.camera.x = clamp(p.x - CAM_X_BIAS, 0, Math.max(0, MAP_DEFS[state.chapter].w * 32 - 480)); world.camera.y = clamp(p.y - CAM_Y_BIAS, 0, Math.max(0, MAP_DEFS[state.chapter].h * 32 - 270)); world.paper.x = p.x - 24; world.paper.y = p.y - 38; world.promptTimer = 1; updateInteractPrompt(true); } },
    setBattleAuto: (v) => { if (battle) { if (!!v !== battle.auto) toggleBattleAuto(); } },
    forceWinBattle: () => { if (battle && !battle.ended) { battle.enemies.forEach(e => { e.hp = 0; e.alive = false; }); endBattle(battle, 'victory'); } },
    canStand: (x, y) => canStand(x, y), getMap: (ch) => getMap(ch), nearest: () => nearestInteractable(),
    clearAll: () => { deleteSave(); try { localStorage.removeItem(META_KEY); } catch (e) {} location.reload(); }
  };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGame);
else initGame();
