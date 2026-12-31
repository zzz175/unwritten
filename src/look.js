/* ============================================================
 * 未竟之页 · UNWRITTEN — 旅人外观与初始捏脸
 * 同一套外观数据驱动：体素场景角色、2D 画像、对话头像与战斗头像。
 * ============================================================ */

const PLAYER_BASE_ART = Object.assign({}, ART_DEFS.you);

const LOOK_HAIR_STYLES = [
  { id: 'short', name: '短发' }, { id: 'long', name: '长发' }, { id: 'spiky', name: '刺猬头' },
  { id: 'bun', name: '丸子头' }, { id: 'twinbun', name: '双丸子' }, { id: 'pony', name: '马尾' }
];
const LOOK_HAIR_COLORS = [
  { id: 'ink', name: '玄蓝', hex: '#27324f', hi: '#4a608f' },
  { id: 'chestnut', name: '栗棕', hex: '#6f4a38', hi: '#a87955' },
  { id: 'raven', name: '鸦黑', hex: '#222331', hi: '#575a70' },
  { id: 'silver', name: '霜银', hex: '#c6cbd6', hi: '#f1f3f8' },
  { id: 'honey', name: '蜜金', hex: '#c99a52', hi: '#f1d59d' },
  { id: 'coral', name: '赤茶', hex: '#a34e46', hi: '#d98570' },
  { id: 'sage', name: '苔绿', hex: '#577b63', hi: '#8eaf96' },
  { id: 'violet', name: '雾紫', hex: '#6d5c95', hi: '#a896d2' }
];
const LOOK_SKINS = [
  { id: 'porcelain', name: '瓷白', skin: '#f4d6be', shade: '#d4ad93' },
  { id: 'fair', name: '暖玉', skin: '#efc39d', shade: '#c18c74' },
  { id: 'honey', name: '蜜色', skin: '#d9a57d', shade: '#b07b62' },
  { id: 'wheat', name: '麦色', skin: '#bd8960', shade: '#94654c' },
  { id: 'bronze', name: '古铜', skin: '#9d6c4e', shade: '#744e3d' },
  { id: 'deep', name: '深褐', skin: '#76513f', shade: '#543a30' }
];
const LOOK_EYE_COLORS = [
  { id: 'ink', name: '墨黑', hex: '#29304a' }, { id: 'amber', name: '琥珀', hex: '#a36a34' },
  { id: 'teal', name: '青碧', hex: '#2b7a80' }, { id: 'sky', name: '天蓝', hex: '#3a6fa6' },
  { id: 'violet', name: '紫晶', hex: '#7154a2' }, { id: 'emerald', name: '翡翠', hex: '#3d7d59' },
  { id: 'crimson', name: '朱砂', hex: '#984652' }, { id: 'gold', name: '鎏金', hex: '#b78b3f' }
];
const LOOK_EXPRESSIONS = [
  { id: 'gentle', name: '温柔' }, { id: 'bright', name: '爽朗' },
  { id: 'calm', name: '沉静' }, { id: 'sharp', name: '英气' }
];
const LOOK_OUTFITS = [
  {
    id: 'teal', name: '墨青', top: '#297a79', topShade: '#1c4d5d', trim: '#efcf86', cape: '#183d58',
    pants: '#2d3d56', boots: '#5b453e', accent: '#e9be6b', scarf: '#f3deb5', belt: '#6a4e3d'
  },
  {
    id: 'ember', name: '烬红', top: '#a15349', topShade: '#703a3f', trim: '#efca86', cape: '#5b2f38',
    pants: '#453a42', boots: '#594144', accent: '#f0bb6e', scarf: '#f2dab7', belt: '#6b4a3a'
  },
  {
    id: 'moss', name: '苔绿', top: '#5f7d4c', topShade: '#3d563a', trim: '#e5c889', cape: '#2e4638',
    pants: '#404a3d', boots: '#53453b', accent: '#b8cd75', scarf: '#e8debc', belt: '#5b4936'
  },
  {
    id: 'dusk', name: '暮紫', top: '#6d5b97', topShade: '#473d68', trim: '#ead08e', cape: '#342e53',
    pants: '#413c59', boots: '#4f4357', accent: '#d9b6ee', scarf: '#eadfc7', belt: '#5a4657'
  },
  {
    id: 'sand', name: '暖砂', top: '#997750', topShade: '#6f543b', trim: '#eed294', cape: '#54463b',
    pants: '#464043', boots: '#5f493a', accent: '#e9c179', scarf: '#f2e4c3', belt: '#6d4e35'
  },
  {
    id: 'frost', name: '霜蓝', top: '#8c9ab5', topShade: '#5f6f8c', trim: '#f2ddb0', cape: '#465775',
    pants: '#404b5f', boots: '#565361', accent: '#e9d5a0', scarf: '#f1ead7', belt: '#5f5462'
  }
];
const LOOK_ACCESSORIES = [
  { id: 'none', name: '无' }, { id: 'glasses', name: '圆镜' },
  { id: 'foxEars', name: '狐耳' }, { id: 'starPin', name: '星羽' }
];
const LOOK_FACE_MARKS = [
  { id: 'none', name: '无' }, { id: 'freckles', name: '雀斑' },
  { id: 'starmark', name: '星印' }, { id: 'mole', name: '泪痣' }
];

const LOOK_GROUPS = [
  { key: 'hairStyle', label: '发型', en: 'HAIR', options: LOOK_HAIR_STYLES },
  { key: 'hairColor', label: '发色', en: 'HAIR TONE', options: LOOK_HAIR_COLORS, swatch: 'hex' },
  { key: 'skin', label: '肤色', en: 'SKIN', options: LOOK_SKINS, swatch: 'skin' },
  { key: 'eyeColor', label: '瞳色', en: 'EYES', options: LOOK_EYE_COLORS, swatch: 'hex' },
  { key: 'expression', label: '神情', en: 'EXPRESSION', options: LOOK_EXPRESSIONS },
  { key: 'outfit', label: '衣装', en: 'OUTFIT', options: LOOK_OUTFITS, swatch: 'outfit' },
  { key: 'accessory', label: '配饰', en: 'ACCESSORY', options: LOOK_ACCESSORIES },
  { key: 'faceMark', label: '面纹', en: 'MARK', options: LOOK_FACE_MARKS }
];

const DEFAULT_PLAYER_LOOK = Object.freeze({
  hairStyle: 'short', hairColor: 'ink', skin: 'fair', eyeColor: 'ink',
  expression: 'gentle', outfit: 'teal', accessory: 'none', faceMark: 'none'
});

const characterCreator = { open: false, baseLook: null, draft: null };

/* ---------------- 外观数据 ---------------- */
function _lookGroup(key) { return LOOK_GROUPS.find(g => g.key === key) || null; }
function _lookOption(key, id) {
  const group = _lookGroup(key);
  return group ? group.options.find(o => o.id === id) || null : null;
}
function normalizePlayerLook(look) {
  const src = look && typeof look === 'object' ? look : {};
  const out = {};
  for (const group of LOOK_GROUPS) {
    const fallback = DEFAULT_PLAYER_LOOK[group.key];
    out[group.key] = group.options.some(o => o.id === src[group.key]) ? src[group.key] : fallback;
  }
  return out;
}
function lookToArtConfig(look) {
  const l = normalizePlayerLook(look);
  const hair = _lookOption('hairColor', l.hairColor), skin = _lookOption('skin', l.skin);
  const eye = _lookOption('eyeColor', l.eyeColor), outfit = _lookOption('outfit', l.outfit);
  return Object.assign({}, PLAYER_BASE_ART, {
    skin: skin.skin, skinShade: skin.shade, eye: eye.hex,
    hairStyle: l.hairStyle, hair: hair.hex, hairHi: hair.hi,
    expression: l.expression, accessory: l.accessory, faceMark: l.faceMark,
    glasses: l.accessory === 'glasses', ears: l.accessory === 'foxEars', starPin: l.accessory === 'starPin',
    glassesColor: l.accessory === 'glasses' ? '#e8c882' : undefined,
    top: outfit.top, topShade: outfit.topShade, trim: outfit.trim, cape: outfit.cape,
    pants: outfit.pants, boots: outfit.boots, accent: outfit.accent, scarf: outfit.scarf, belt: outfit.belt
  });
}
function randomPlayerLook() {
  const pick = arr => arr[Math.floor(Math.random() * arr.length)].id;
  const look = {
    hairStyle: pick(LOOK_HAIR_STYLES), hairColor: pick(LOOK_HAIR_COLORS),
    skin: pick(LOOK_SKINS), eyeColor: pick(LOOK_EYE_COLORS),
    expression: pick(LOOK_EXPRESSIONS), outfit: pick(LOOK_OUTFITS),
    accessory: Math.random() < .4 ? 'none' : pick(LOOK_ACCESSORIES),
    faceMark: Math.random() < .52 ? 'none' : pick(LOOK_FACE_MARKS)
  };
  return normalizePlayerLook(look);
}

/* ---------------- 将外观应用到角色美术缓存 ---------------- */
function invalidatePlayerArtCaches() {
  if (typeof _figFrameCache !== 'undefined') {
    for (const key of Array.from(_figFrameCache.keys())) {
      if (key.startsWith('you|') || key === 'sheet|you') _figFrameCache.delete(key);
    }
  }
  if (typeof _artCache !== 'undefined') {
    for (const key of Array.from(_artCache.keys())) {
      if (key.startsWith('art|you|')) _artCache.delete(key);
    }
  }
  if (typeof _imgUrlCache !== 'undefined') {
    _imgUrlCache.delete('portrait|you');
  }
}
function applyPlayerLook(look) {
  const normalized = normalizePlayerLook(look);
  ART_DEFS.you = lookToArtConfig(normalized);
  invalidatePlayerArtCaches();
  return normalized;
}

/* ---------------- 捏脸界面 ---------------- */
function _creatorSwatchStyle(group, option) {
  if (group.swatch === 'outfit') {
    return `background:linear-gradient(135deg, ${option.top} 0 48%, ${option.accent} 48% 68%, ${option.cape} 68% 100%)`;
  }
  if (group.swatch === 'skin') return `background:${option.skin}`;
  return `background:${option.hex}`;
}
function _creatorOptionsMarkup() {
  return LOOK_GROUPS.map(group => {
    const opts = group.options.map(opt => {
      const selected = characterCreator.draft[group.key] === opt.id;
      const style = group.swatch ? _creatorSwatchStyle(group, opt) : '';
      return `<button type="button" class="creator-opt${group.swatch ? ' has-swatch' : ''}${selected ? ' selected' : ''}" data-action="creator-set" data-group="${group.key}" data-value="${opt.id}" aria-pressed="${selected}" title="${opt.name}">${group.swatch ? `<i class="creator-swatch" style="${style}"></i>` : ''}<span>${opt.name}</span></button>`;
    }).join('');
    return `<div class="creator-row"><div class="creator-row-label"><b>${group.label}</b><small>${group.en}</small></div><div class="creator-row-opts">${opts}</div></div>`;
  }).join('');
}
function _creatorMarkup() {
  return `<div class="creator-scrim"></div>
    <div class="creator-window pixel-panel" role="dialog" aria-modal="true" aria-labelledby="creator-title">
      <header class="creator-head">
        <div>
          <div class="modal-eyebrow">YOUR FIRST LINE · 初始捏脸</div>
          <h2 id="creator-title">写下你的模样</h2>
          <p>在翻开第一页之前，先让墨弥亚记住你的样子。所有选择都会跟随存档，也会出现在旅行途中。</p>
        </div>
        <button class="icon-close creator-close" type="button" data-action="creator-cancel" title="返回 (Esc)" aria-label="返回标题">×</button>
      </header>
      <div class="creator-body">
        <aside class="creator-preview">
          <div class="creator-preview-card creator-voxel-card">
            <canvas id="creator-voxel" width="680" height="640" aria-label="体素旅人预览"></canvas>
            <span class="creator-preview-tag">旅途造型 · VOXEL</span>
            <div class="creator-identity"><b>旅人</b><small>无页的补页人 · 星</small></div>
          </div>
          <div class="creator-preview-card creator-portrait-card">
            <canvas id="creator-portrait" width="680" height="500" aria-label="旅人画像预览"></canvas>
            <span class="creator-preview-tag">画像 · PORTRAIT</span>
          </div>
        </aside>
        <section class="creator-options" id="creator-options" aria-label="外观选项">${_creatorOptionsMarkup()}</section>
      </div>
      <footer class="creator-foot">
        <span class="creator-hint">✦ 每一笔都会随存档保留</span>
        <div class="creator-foot-actions">
          <button class="btn btn-ghost creator-btn" type="button" data-action="creator-random">随机造型</button>
          <button class="btn btn-ghost creator-btn" type="button" data-action="creator-reset">恢复默认</button>
          <button class="btn btn-dark creator-btn" type="button" data-action="creator-cancel">返回</button>
          <button class="btn btn-gold creator-btn creator-start-btn" type="button" data-action="creator-start">开始书旅 ▸</button>
        </div>
      </footer>
    </div>`;
}
function _refreshCreatorOptionState() {
  const root = document.getElementById('creator-options');
  if (!root) return;
  for (const btn of root.querySelectorAll('.creator-opt')) {
    const on = characterCreator.draft[btn.dataset.group] === btn.dataset.value;
    btn.classList.toggle('selected', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}
function _refreshCreatorVisuals() {
  if (!characterCreator.open) return;
  applyPlayerLook(characterCreator.draft);
  _refreshCreatorOptionState();
  drawCharacterCreatorPortrait();
  drawCharacterCreatorPreview(0);
}

function openCharacterCreator(baseLook) {
  if (characterCreator.open) return;
  const layer = document.getElementById('creator-layer');
  if (!layer) return;
  characterCreator.open = true;
  characterCreator.baseLook = normalizePlayerLook(baseLook || DEFAULT_PLAYER_LOOK);
  characterCreator.draft = Object.assign({}, characterCreator.baseLook);
  layer.innerHTML = _creatorMarkup();
  layer.classList.remove('hidden');
  const stage = document.getElementById('stage');
  if (stage) stage.classList.add('creator-open');
  applyPlayerLook(characterCreator.draft);
  drawCharacterCreatorPortrait();
  drawCharacterCreatorPreview(0);
  if (typeof Sound !== 'undefined' && Sound.sfx) Sound.sfx('open');
}
function closeCharacterCreator(restore = true) {
  const layer = document.getElementById('creator-layer');
  const stage = document.getElementById('stage');
  const wasOpen = characterCreator.open;
  characterCreator.open = false;
  if (layer) { layer.classList.add('hidden'); layer.innerHTML = ''; }
  if (stage) stage.classList.remove('creator-open');
  if (wasOpen && restore) applyPlayerLook(characterCreator.baseLook || DEFAULT_PLAYER_LOOK);
  characterCreator.draft = null;
  characterCreator.baseLook = null;
}
function isCharacterCreatorOpen() { return characterCreator.open; }
function getCharacterCreatorLook() {
  return normalizePlayerLook(characterCreator.draft || characterCreator.baseLook || DEFAULT_PLAYER_LOOK);
}
function setCharacterCreatorOption(group, value) {
  if (!characterCreator.open) return;
  const g = _lookGroup(group);
  if (!g || !g.options.some(o => o.id === value) || characterCreator.draft[group] === value) return;
  characterCreator.draft[group] = value;
  _refreshCreatorVisuals();
}
function randomizeCharacterCreator() {
  if (!characterCreator.open) return;
  characterCreator.draft = randomPlayerLook();
  _refreshCreatorVisuals();
}
function resetCharacterCreator() {
  if (!characterCreator.open) return;
  characterCreator.draft = normalizePlayerLook(DEFAULT_PLAYER_LOOK);
  _refreshCreatorVisuals();
}

/* ---------------- 捏脸预览 ---------------- */
function drawCharacterCreatorPortrait() {
  const cv = document.getElementById('creator-portrait');
  if (!cv) return;
  const c = cv.getContext('2d'), K = 2, W = cv.width / K, H = cv.height / K;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  c.setTransform(K, 0, 0, K, 0, 0);
  c.imageSmoothingEnabled = false;
  _bandGradient(c, 0, 0, W, H, ['#11162f', '#1d2748', '#3c3a66', '#755a82', '#b89194']);
  for (let i = 0; i < 46; i++) {
    const sx = _hash(i, 3, 8) * W, sy = _hash(i, 7, 2) * H * .72;
    _px(c, sx, sy, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1, i % 4 === 0 ? '#f6dfa7' : i % 3 === 0 ? '#cfd7f5' : '#8398c7');
  }
  _ell(c, W * .73, H * .29, 41, 41, '#4f507c'); _ellRing(c, W * .73, H * .29, 43, 43, '#e6cf99', 1);
  _ell(c, W * .73, H * .29, 37, 37, '#cbcedf'); _ell(c, W * .73 - 8, H * .29 - 8, 22, 22, '#e9e7ee');
  // 柔和的星辉与地面
  const glow = c.createRadialGradient(W / 2, H * .48, 8, W / 2, H * .48, 148);
  glow.addColorStop(0, 'rgba(255,224,170,.22)'); glow.addColorStop(1, 'rgba(255,224,170,0)');
  c.fillStyle = glow; c.fillRect(0, 0, W, H);
  _ell(c, W / 2, H - 18, 92, 15, 'rgba(10,14,30,.34)');
  // 职业化的正面画像：直接使用游戏内同一份人物素材
  const frame = _getFigureFrame('you', 'down', 0);
  const scale = 6, fw = frame.width * scale, fh = frame.height * scale;
  c.drawImage(frame, Math.round((W - fw) / 2), Math.round(H - fh - 5), fw, fh);
  for (let i = 0; i < 16; i++) {
    const sx = 22 + _hash(i, 5, 3) * (W - 44), sy = 16 + _hash(i, 2, 9) * (H - 58);
    if (i % 3 === 0) { _px(c, sx, sy, 2, 1, '#ffe8ae'); _px(c, sx, sy - 1, 1, 3, '#ffe8ae'); }
    else _px(c, sx, sy, 1, 1, i % 2 ? '#f1d18f' : '#b4c3e2');
  }
  c.strokeStyle = 'rgba(255,236,188,.34)'; c.lineWidth = 1;
  c.strokeRect(10.5, 10.5, W - 21, H - 21);
}
const _creatorVoxelBgCache = new Map();
function _creatorVoxelBackground(W, H) {
  const key = `${W}x${H}`;
  if (_creatorVoxelBgCache.has(key)) return _creatorVoxelBgCache.get(key);
  const cv = _mc(W * 2, H * 2), c = cv.getContext('2d');
  c.setTransform(2, 0, 0, 2, 0, 0);
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0f1932'); bg.addColorStop(.52, '#1e2a4c'); bg.addColorStop(1, '#4d3f60');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) {
    const sx = _hash(i, 3, 6) * W, sy = _hash(i, 9, 2) * H * .76;
    _px(c, sx, sy, i % 8 === 0 ? 2 : 1, i % 8 === 0 ? 2 : 1, i % 4 === 0 ? '#ffe4a5' : '#b8c9eb');
  }
  _ell(c, W * .78, 35, 23, 23, '#303a63'); _ell(c, W * .78, 35, 20, 20, '#d9d6e8'); _ell(c, W * .78 + 8, 29, 16, 16, '#1c2a4c');
  const glow = c.createRadialGradient(W / 2, H * .53, 10, W / 2, H * .53, 135);
  glow.addColorStop(0, 'rgba(253,221,156,.2)'); glow.addColorStop(1, 'rgba(253,221,156,0)');
  c.fillStyle = glow; c.fillRect(0, 0, W, H);
  _creatorVoxelBgCache.set(key, cv);
  return cv;
}
function drawCharacterCreatorPreview(time) {
  if (!characterCreator.open) return;
  const cv = document.getElementById('creator-voxel');
  if (!cv) return;
  const c = cv.getContext('2d'), K = 2, W = cv.width / K, H = cv.height / K;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  c.setTransform(K, 0, 0, K, 0, 0);
  c.imageSmoothingEnabled = true;
  c.drawImage(_creatorVoxelBackground(W, H), 0, 0, W, H);
  // 两层浮石台
  _isoBoxBase(c, W / 2, H * .89, 86, 62, 10, '#454d70');
  _isoBoxBase(c, W / 2, H * .86, 64, 48, 5, '#6a668d', 10);
  const feet = H * .86 - 15;
  _isoCharacter(c, W / 2, feet, 'you', 'down', 0, time || 0, 4.2);
  // 漂浮的小页与光点
  const p = _isoPaperSprite(Math.floor((time || 0) * 2.2) % 2);
  _isoDrawSprite(c, p, W * .75, H * .32 + Math.sin((time || 0) * 2.2) * 4);
  for (let i = 0; i < 9; i++) {
    const a = (time || 0) * .45 + i * 1.77;
    const px = W * .5 + Math.cos(a) * (58 + (i % 3) * 18), py = H * .54 + Math.sin(a * 1.3) * 46;
    _px(c, px, py, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, i % 2 ? '#ffe4a5' : '#baa8e5');
  }
  c.strokeStyle = 'rgba(255,236,188,.24)'; c.lineWidth = 1;
  c.strokeRect(8.5, 8.5, W - 17, H - 17);
}
