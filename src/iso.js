/* ============================================================
 * 未竟之页 · UNWRITTEN — 等距体素 3D 场景渲染器
 * 所有地形、方块、角色与建筑均由代码绘制，无外部图片依赖。
 * ============================================================ */
const ISO_UX = 0.625;
const ISO_UY = 0.3125;
const ISO_VIEW_W = 480;
const ISO_VIEW_H = 270;
const ISO_SCALE = 2;

const _isoSpriteCache = new Map();
const _isoGroundCache = new Map();
const _isoSkyCache = new Map();
const _isoSceneryCache = new Map();
const _isoCam = { x: 0, y: 0, init: false, chapter: 0, lastTime: 0 };

/* ============================================================
 * 等距投影与几何
 * ============================================================ */
function _isoProject(wx, wy, wz = 0, camX = 0, camY = 0) {
  return { x: (wx - wy) * ISO_UX - camX, y: (wx + wy) * ISO_UY - wz - camY };
}
function _isoHi(w, h) {
  const cv = _mc(Math.ceil(w * ISO_SCALE), Math.ceil(h * ISO_SCALE));
  const c = cv.getContext('2d');
  c.setTransform(ISO_SCALE, 0, 0, ISO_SCALE, 0, 0);
  c.imageSmoothingEnabled = true;
  return { cv, c };
}
function _isoSnap(v) { return Math.round(v * ISO_SCALE) / ISO_SCALE; }
function _isoCols(base) {
  return { top: _shade(base, .18), left: _shade(base, -.08), right: _shade(base, -.28) };
}
function _isoPath(c, pts) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
}
/**
 * 画一个等距投影的长方体。x,y 是地面中心点；w,d,h 是方块在等距空间里的宽、深、高。
 */
function _isoBox(c, x, y, w, d, h, colors, z = 0, alpha = 1) {
  const col = typeof colors === 'string' ? _isoCols(colors) : colors;
  if (w <= 0 || d <= 0 || h <= 0) return;
  const topY = y - z - h;
  const ae = (w + d) * 0.5 * ISO_UX, be = (w - d) * 0.5 * ISO_UY;
  const as = (w - d) * 0.5 * ISO_UX, bs = (w + d) * 0.5 * ISO_UY;
  const N = [x - as, topY - bs], E = [x + ae, topY + be];
  const S = [x + as, topY + bs], W = [x - ae, topY - be];
  const old = c.globalAlpha;
  if (alpha !== 1) c.globalAlpha = old * alpha;
  _poly(c, [W, S, [S[0], S[1] + h], [W[0], W[1] + h]], col.left);
  _poly(c, [E, S, [S[0], S[1] + h], [E[0], E[1] + h]], col.right);
  _poly(c, [N, E, S, W], col.top);
  c.globalAlpha = old;
}
function _isoBoxBase(c, x, y, w, d, h, base, z = 0, alpha = 1) {
  _isoBox(c, x, y, w, d, h, _isoCols(base), z, alpha);
}
function _isoFacePoint(x, baseY, w, d, h, side, u, v, z = 0) {
  const topY = baseY - z - h;
  const ae = (w + d) * 0.5 * ISO_UX, be = (w - d) * 0.5 * ISO_UY;
  const as = (w - d) * 0.5 * ISO_UX, bs = (w + d) * 0.5 * ISO_UY;
  const a = side === 'left' ? [x - ae, topY - be] : [x + ae, topY + be];
  const b2 = [x + as, topY + bs];
  return [a[0] + (b2[0] - a[0]) * u, a[1] + (b2[1] - a[1]) * u + h * v];
}
function _isoFaceQuad(c, x, baseY, w, d, h, side, u0, u1, v0, v1, color, z = 0, alpha = 1) {
  const p0 = _isoFacePoint(x, baseY, w, d, h, side, u0, v0, z);
  const p1 = _isoFacePoint(x, baseY, w, d, h, side, u1, v0, z);
  const p2 = _isoFacePoint(x, baseY, w, d, h, side, u1, v1, z);
  const p3 = _isoFacePoint(x, baseY, w, d, h, side, u0, v1, z);
  const old = c.globalAlpha;
  if (alpha !== 1) c.globalAlpha = old * alpha;
  _poly(c, [p0, p1, p2, p3], color);
  c.globalAlpha = old;
}
function _isoDiamond(c, cx, cy, rx, ry, color) {
  _poly(c, [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]], color);
}
function _isoShadow(c, cx, cy, rx, ry, alpha = .18) {
  c.save();
  c.translate(cx, cy); c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(7,11,18,${alpha})`);
  g.addColorStop(.52, `rgba(7,11,18,${alpha * .78})`);
  g.addColorStop(1, 'rgba(7,11,18,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill();
  c.restore();
}
function _isoMake(key, w, h, ax, ay, draw) {
  if (_isoSpriteCache.has(key)) return _isoSpriteCache.get(key);
  const { cv, c } = _isoHi(w, h);
  draw(c, ax, ay);
  const spr = { canvas: cv, ax, ay, w, h };
  _isoSpriteCache.set(key, spr);
  return spr;
}
function _isoDrawSprite(ctx, spr, x, y) {
  if (!spr) return;
  ctx.drawImage(spr.canvas, _isoSnap(x - spr.ax), _isoSnap(y - spr.ay), spr.w, spr.h);
}

/* ============================================================
 * 配色
 * ============================================================ */
const ISO_PAL = {
  town: {
    grass: ['#7bb65b', '#84bf62', '#73ad54', '#8ac367'], grassDk: '#5c9244', grassHi: '#a9d87d',
    path: ['#d3b27c', '#d8b883', '#caa872'], pathDk: '#a78356', pathHi: '#ecd3a2',
    water: ['#3f8d99', '#4798a2', '#398491'], waterDk: '#2b6c79', waterHi: '#90d8d2',
    bridge: ['#b48656', '#bd905f', '#aa7c4d'], bridgeDk: '#805b3d', bridgeHi: '#dbb180',
    cliff: '#59443a', cliffDk: '#3a2c2c'
  },
  field: {
    grass: ['#93b65e', '#9cbe66', '#8bae58', '#a4c36d'], grassDk: '#6f9146', grassHi: '#bedb83',
    path: ['#d6b17b', '#dcb984', '#cda873'], pathDk: '#ad875b', pathHi: '#ebd1a1',
    water: ['#448b9b', '#4c96a5', '#3d8092'], waterDk: '#2e6a78', waterHi: '#95d3d2',
    bridge: ['#b08256', '#b98c5f', '#a6794d'], bridgeDk: '#7f593d', bridgeHi: '#d7aa79',
    cliff: '#605044', cliffDk: '#403234'
  },
  library: {
    floor: ['#6b5964', '#705e69', '#665560', '#74616c'], floorDk: '#42343f', floorHi: '#8d7b87',
    carpet: ['#854552', '#8d4b57', '#7e3f4d'], carpetDk: '#5c2d39', carpetHi: '#b26b70',
    shelf: '#49342f', shelfDk: '#2b1f21', wood: '#5c3e32',
    cliff: '#3b2e35', cliffDk: '#241d25'
  },
  tower: {
    stone: ['#58628a', '#5e6993', '#525c82', '#636d98'], stoneDk: '#33395d', stoneHi: '#8790ba',
    bridge: ['#7773aa', '#7f7bb4', '#716ba2'], bridgeDk: '#484578', bridgeHi: '#b2abde',
    carpet: ['#8671b3', '#8f79bd', '#7d68a9'], carpetDk: '#51437b', carpetHi: '#b8a4e1',
    cliff: '#282d52', cliffDk: '#151a38'
  }
};
function _isoPal(theme) { return ISO_PAL[theme] || ISO_PAL.town; }
function _isoPick(arr, x, y, salt) {
  return arr[Math.floor(_hash(x, y, salt) * arr.length) % arr.length];
}
function _isoTileKind(theme, code) {
  if (theme === 'library') {
    if (code === 'W') return 'void';
    if (code === 'c') return 'carpet';
    if (code === '#') return 'shelfbase';
    return 'floor';
  }
  if (theme === 'tower') {
    if (code === 'x') return 'void';
    if (code === 'c') return 'bridge';
    return 'stone';
  }
  if (code === '~') return 'water';
  if (code === 'B') return 'bridge';
  if (code === '.') return 'path';
  if (code === 'f') return 'flower';
  return 'grass';
}
function _isoIsPlatform(theme, def, x, y) {
  if (x < 0 || y < 0 || x >= def.w || y >= def.h) return false;
  const code = def.terrain[y][x];
  if (theme === 'library') return code !== 'W';
  if (theme === 'tower') return code !== 'x';
  return true;
}

/* ============================================================
 * 远景天空
 * ============================================================ */
function _isoSky(theme) {
  theme = theme === 'field' || theme === 'library' || theme === 'tower' ? theme : 'town';
  if (_isoSkyCache.has(theme)) return _isoSkyCache.get(theme);
  const { cv, c } = _isoHi(ISO_VIEW_W, ISO_VIEW_H);
  const bands = {
    town: ['#172a4a', '#2c4566', '#5f6e8c', '#c48d7e', '#e8b18a'],
    field: ['#33294d', '#604a6a', '#a26475', '#db9279', '#f0b686'],
    library: ['#100f20', '#221c32', '#3a2940', '#52343d', '#3b2839'],
    tower: ['#050919', '#0d1530', '#1b2449', '#30305c', '#252a51']
  }[theme];
  const g = c.createLinearGradient(0, 0, 0, ISO_VIEW_H);
  bands.forEach((col, i) => g.addColorStop(i / (bands.length - 1), col));
  c.fillStyle = g; c.fillRect(0, 0, ISO_VIEW_W, ISO_VIEW_H);
  // 远景云层
  if (theme === 'town' || theme === 'field') {
    for (let i = 0; i < 18; i++) {
      const x = (_hash(i, 3, 2) * 600 - 40 + (i % 3) * 14) % 540;
      const y = 168 + _hash(i, 7, 4) * 86;
      const w = 28 + _hash(i, 2, 5) * 70, h = 3 + _hash(i, 6, 1) * 5;
      c.globalAlpha = .06 + _hash(i, 1, 7) * .08;
      _ell(c, x, y, w, h, theme === 'town' ? '#ffd4ac' : '#ffd1a3');
    }
    c.globalAlpha = 1;
  } else if (theme === 'tower') {
    for (let i = 0; i < 140; i++) {
      const x = _hash(i, 4, 2) * ISO_VIEW_W, y = _hash(i, 9, 5) * 230;
      const b = _hash(i, 2, 7);
      c.globalAlpha = .35 + b * .65;
      _px(c, x, y, b > .9 ? 2 : 1, b > .9 ? 2 : 1, b > .58 ? '#ffe6ac' : b > .22 ? '#9fb3e4' : '#6275a8');
    }
    c.globalAlpha = 1;
    _ell(c, 390, 62, 43, 43, '#7d86ad');
    _ell(c, 388, 60, 39, 39, '#d2d5e5');
    _ell(c, 405, 49, 31, 31, '#5d6a97');
  } else {
    for (let i = 0; i < 50; i++) {
      const x = _hash(i, 3, 2) * ISO_VIEW_W, y = 40 + _hash(i, 8, 5) * 180;
      c.globalAlpha = .12 + _hash(i, 1, 3) * .22;
      _px(c, x, y, 1, 1, i % 3 === 0 ? '#f1cf92' : '#9b8ba8');
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      const x = 70 + i * 140;
      const lg = c.createLinearGradient(x, 0, x + 40, ISO_VIEW_H);
      lg.addColorStop(0, 'rgba(244,196,128,.11)'); lg.addColorStop(1, 'rgba(244,196,128,0)');
      c.fillStyle = lg; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 48, 0); c.lineTo(x + 110, ISO_VIEW_H); c.lineTo(x + 30, ISO_VIEW_H); c.closePath(); c.fill();
    }
  }
  _isoSkyCache.set(theme, cv);
  return cv;
}

/* ============================================================
 * 地形与地面缓存
 * ============================================================ */
function _isoTileTopColor(theme, pal, kind, x, y) {
  if (theme === 'library') {
    if (kind === 'carpet') return _isoPick(pal.carpet, x, y, 21);
    if (kind === 'shelfbase') return '#4d3f45';
    return _isoPick(pal.floor, x, y, 21);
  }
  if (theme === 'tower') {
    if (kind === 'bridge') return _isoPick(pal.bridge, x, y, 21);
    return _isoPick(pal.stone, x, y, 21);
  }
  if (kind === 'water') return _isoPick(pal.water, x, y, 23);
  if (kind === 'bridge') return _isoPick(pal.bridge, x, y, 23);
  if (kind === 'path') return _isoPick(pal.path, x, y, 23);
  return _isoPick(pal.grass, x, y, 23);
}
function _isoTileDetails(c, theme, pal, kind, x, y, cx, cy) {
  const r1 = _hash(x, y, 31), r2 = _hash(x, y, 37), r3 = _hash(x, y, 41);
  if (kind === 'grass' || kind === 'flower') {
    for (let i = 0; i < 3; i++) {
      const h = _hash(x * 3 + i, y * 5 + i, 53);
      if (h < .34) {
        const px = cx + Math.round((_hash(x + i, y + 9, 57) - .5) * 24);
        const py = cy + Math.round((_hash(x + 5, y + i, 59) - .5) * 10);
        _px(c, px, py, 2, 1, h > .16 ? pal.grassDk : pal.grassHi);
        if (h > .24) _px(c, px + 1, py - 1, 1, 1, pal.grassHi);
      }
    }
    if (kind === 'flower' && r1 > .2) {
      const fx = cx + Math.round((r2 - .5) * 22), fy = cy + Math.round((r3 - .5) * 8);
      const cols = ['#fff2c4', '#f5b7a5', '#f3dc7f', '#d9c4f1'];
      _px(c, fx, fy, 2, 2, cols[Math.floor(r3 * cols.length) % cols.length]);
      _px(c, fx + 1, fy - 1, 1, 1, cols[Math.floor(r1 * cols.length) % cols.length]);
    }
  } else if (kind === 'path') {
    if (r1 > .35) _px(c, cx + Math.round((r2 - .5) * 22), cy + Math.round((r3 - .5) * 8), 2, 1, pal.pathDk);
    if (r2 > .48) _px(c, cx + Math.round((r3 - .5) * 20), cy + Math.round((r1 - .5) * 8), 3, 1, pal.pathHi);
  } else if (kind === 'water') {
    if (r1 > .28) {
      const px = cx + Math.round((r2 - .5) * 22), py = cy + Math.round((r3 - .5) * 8);
      _px(c, px, py, 5, 1, pal.waterHi);
      if (r2 > .54) _px(c, px + 2, py + 2, 4, 1, pal.waterDk);
    }
  } else if (kind === 'bridge') {
    // 木桥木板
    const L = 15;
    for (let k = -1; k <= 1; k++) {
      const yy = cy + k * 4;
      _line(c, cx - L + Math.abs(k) * 2, yy - 8 + k * 2 + 8, cx + L - Math.abs(k) * 2, yy - 8 + k * 2 + 8 + L * .5, pal.bridgeDk, 1);
    }
    _px(c, cx - 12, cy - 1, 4, 1, pal.bridgeHi);
    _px(c, cx + 5, cy + 3, 6, 1, pal.bridgeHi);
  } else if (kind === 'floor' || kind === 'shelfbase') {
    _isoDiamond(c, cx, cy, 17, 8, 'rgba(255,255,255,.035)');
    _line(c, cx - 20, cy, cx, cy + 10, theme === 'tower' ? pal.stoneDk : pal.floorDk, 1);
    _line(c, cx, cy + 10, cx + 20, cy, theme === 'tower' ? pal.stoneDk : pal.floorDk, 1);
    if (r1 > .78) _px(c, cx - 5, cy - 2, 2, 1, theme === 'tower' ? pal.stoneHi : pal.floorHi);
  } else if (kind === 'stone') {
    _isoDiamond(c, cx, cy, 17, 8, 'rgba(255,255,255,.035)');
    _line(c, cx - 20, cy, cx, cy + 10, pal.stoneDk, 1);
    _line(c, cx, cy + 10, cx + 20, cy, pal.stoneDk, 1);
    if (r1 > .82) _px(c, cx - 5, cy - 2, 2, 2, r2 > .5 ? pal.stoneHi : '#f2dfac');
  } else if (kind === 'carpet' && theme === 'library') {
    _line(c, cx - 15, cy, cx, cy + 7, pal.carpetHi, 1);
    _line(c, cx, cy + 7, cx + 15, cy, pal.carpetHi, 1);
    if (r2 > .7) _px(c, cx - 1, cy, 2, 2, pal.carpetDk);
  } else if (kind === 'bridge' && theme === 'tower') {
    _line(c, cx - 17, cy, cx, cy + 8, pal.bridgeHi, 1);
    _line(c, cx, cy + 8, cx + 17, cy, pal.bridgeDk, 1);
    if (r1 > .7) _px(c, cx - 2, cy, 3, 1, pal.bridgeHi);
  }
}
function _isoGroundSide(c, cx, cy, drop, topCol, leftCol, rightCol) {
  const E = [cx + 20, cy], S = [cx, cy + 10], W = [cx - 20, cy];
  _poly(c, [W, S, [S[0], S[1] + drop], [W[0], W[1] + drop]], leftCol);
  _poly(c, [E, S, [S[0], S[1] + drop], [E[0], E[1] + drop]], rightCol);
  _poly(c, [W, S, [S[0], S[1] + 3], [W[0], W[1] + 3]], _shade(topCol, -.14));
  _poly(c, [E, S, [S[0], S[1] + 3], [E[0], E[1] + 3]], _shade(topCol, -.22));
}
function _isoScenery(ch) {
  if (_isoSceneryCache.has(ch)) return _isoSceneryCache.get(ch);
  const def = MAP_DEFS[ch], theme = def.theme, pal = _isoPal(theme);
  const statics = [], waterTiles = [], lights = [];
  for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
    const t = def.terrain[y][x];
    if (t === '#') {
      const kind = theme === 'library' ? 'bookshelf' : theme === 'tower' ? 'crystal' : 'tree';
      statics.push({ type: 'prop', kind, variant: (x * 7 + y * 3) % 3, x: x * 32 + 16, y: y * 32 + 24, sort: x * 32 + y * 32 + 40 });
    } else if (t === 'R') {
      statics.push({ type: 'prop', kind: theme === 'tower' ? 'pillar' : 'rock', variant: (x + y) % 2, x: x * 32 + 16, y: y * 32 + 24, sort: x * 32 + y * 32 + 41 });
    }
    if (t === '~') waterTiles.push({ x, y });
  }
  for (const b of (def.buildings || [])) {
    const cx = (b.x + b.w / 2) * 32, cy = (b.y + b.h / 2) * 32;
    statics.push({ type: 'building', d: b, x: cx, y: cy, sort: cx + cy + Math.min(b.w, b.h) * 16 });
  }
  for (const d of (def.decor || [])) {
    statics.push({ type: 'decor', d, x: d.x * 32, y: d.y * 32, sort: d.x * 32 + d.y * 32 + 2 });
    lights.push({ x: d.x * 32, y: d.y * 32, type: d.type, big: !!d.big, glow: d.glow || 64 });
  }
  statics.sort((a, b) => a.sort - b.sort);
  const sc = { ch, def, theme, pal, statics, waterTiles, lights };
  _isoSceneryCache.set(ch, sc);
  return sc;
}
function _isoGroundShadows(c, sc, originX, originY) {
  for (const it of sc.statics) {
    const sx = (it.x - it.y) * ISO_UX - originX, sy = (it.x + it.y) * ISO_UY - originY;
    if (it.type === 'prop') {
      if (it.kind === 'tree') _isoShadow(c, sx + 2, sy + 3, 17, 7, .17);
      else if (it.kind === 'bookshelf') _isoShadow(c, sx + 2, sy + 2, 15, 7, .2);
      else if (it.kind === 'crystal') _isoShadow(c, sx, sy + 3, 15, 6, .16);
      else if (it.kind === 'pillar') _isoShadow(c, sx, sy + 2, 13, 6, .2);
      else _isoShadow(c, sx, sy + 2, 12, 5, .16);
    } else if (it.type === 'building') {
      const half = (it.d.w + it.d.h) / 2 * 32;
      _isoShadow(c, sx, sy + 7, half * ISO_UX * .95, half * ISO_UY * .8, .18);
    } else if (it.type === 'decor') {
      if (it.d.glow || it.d.solid || it.d.type === 'altar') _isoShadow(c, sx, sy + 2, 12, 5, .16);
    }
  }
}
function _isoBuildGround(ch) {
  if (_isoGroundCache.has(ch)) return _isoGroundCache.get(ch);
  const sc = _isoScenery(ch), def = sc.def, theme = sc.theme, pal = sc.pal;
  const padX = 26, padTop = 26, padBottom = 34;
  const minX = -def.h * 32 * ISO_UX, maxX = def.w * 32 * ISO_UX;
  const maxY = (def.w + def.h) * 32 * ISO_UY;
  const originX = minX - padX, originY = -padTop;
  const cw = Math.ceil(maxX - minX + padX * 2);
  const chh = Math.ceil(maxY + padTop + padBottom + 30);
  const { cv, c } = _isoHi(cw, chh);
  const drop = theme === 'town' || theme === 'field' ? 27 : theme === 'library' ? 12 : 16;
  for (let d = 0; d < def.w + def.h - 1; d++) {
    for (let x = Math.max(0, d - (def.h - 1)); x <= Math.min(def.w - 1, d); x++) {
      const y = d - x, code = def.terrain[y][x];
      const kind = _isoTileKind(theme, code);
      if (kind === 'void') continue;
      const wp = { x: x * 32 + 16, y: y * 32 + 16 };
      const cx = (wp.x - wp.y) * ISO_UX - originX;
      const cy = (wp.x + wp.y) * ISO_UY - originY;
      const topCol = _isoTileTopColor(theme, pal, kind, x, y);
      let openX = false, openY = false;
      if (theme === 'town' || theme === 'field') {
        openX = x + 1 >= def.w; openY = y + 1 >= def.h;
      } else {
        openX = !_isoIsPlatform(theme, def, x + 1, y);
        openY = !_isoIsPlatform(theme, def, x, y + 1);
      }
      if (openX || openY) {
        let leftCol, rightCol;
        if (theme === 'town' || theme === 'field') {
          const sideBase = kind === 'water' ? pal.waterDk : kind === 'bridge' ? pal.bridgeDk : kind === 'path' ? pal.pathDk : pal.cliff;
          leftCol = _shade(sideBase, -.08); rightCol = _shade(sideBase, -.25);
          if (kind === 'grass' || kind === 'flower') { leftCol = _shade(pal.cliff, -.08); rightCol = _shade(pal.cliff, -.26); }
        } else {
          leftCol = _shade(topCol, -.32); rightCol = _shade(topCol, -.5);
        }
        // 仅绘制朝前的侧面
        if (openY) _poly(c, [[cx - 20, cy], [cx, cy + 10], [cx, cy + 10 + drop], [cx - 20, cy + drop]], leftCol);
        if (openX) _poly(c, [[cx + 20, cy], [cx, cy + 10], [cx, cy + 10 + drop], [cx + 20, cy + drop]], rightCol);
        if (openY) _poly(c, [[cx - 20, cy], [cx, cy + 10], [cx, cy + 13], [cx - 20, cy + 3]], _shade(topCol, -.18));
        if (openX) _poly(c, [[cx + 20, cy], [cx, cy + 10], [cx, cy + 13], [cx + 20, cy + 3]], _shade(topCol, -.27));
      }
      _isoDiamond(c, cx, cy, 20.55, 10.28, topCol);
      _isoTileDetails(c, theme, pal, kind, x, y, cx, cy);
    }
  }
  _isoGroundShadows(c, sc, originX, originY);
  const g = { canvas: cv, originX, originY, w: cw, h: chh };
  _isoGroundCache.set(ch, g);
  return g;
}
function _isoBlitGround(ctx, g, camX, camY) {
  const sx = camX - g.originX, sy = camY - g.originY;
  const x0 = Math.max(0, Math.floor(sx)), y0 = Math.max(0, Math.floor(sy));
  const x1 = Math.min(g.w, Math.ceil(sx + ISO_VIEW_W)), y1 = Math.min(g.h, Math.ceil(sy + ISO_VIEW_H));
  if (x1 <= x0 || y1 <= y0) return;
  ctx.drawImage(g.canvas,
    x0 * ISO_SCALE, y0 * ISO_SCALE, (x1 - x0) * ISO_SCALE, (y1 - y0) * ISO_SCALE,
    x0 - sx, y0 - sy, x1 - x0, y1 - y0);
}

/* ============================================================
 * 地形摆件
 * ============================================================ */
function _isoPropSprite(theme, kind, variant) {
  const key = `prop|${theme}|${kind}|${variant}`;
  if (kind === 'tree') {
    return _isoMake(key, 92, 102, 46, 84, (c, x, y) => {
      const pal = _isoPal(theme);
      const bases = theme === 'field' ? ['#6e9b4b', '#7ba752', '#89ae58'] : ['#5d9a4e', '#68a557', '#568e47'];
      const base = bases[variant % bases.length];
      _isoBoxBase(c, x, y, 9, 9, 17, '#77503a');
      _isoBoxBase(c, x, y, 12, 12, 4, '#684431', 15);
      const vx = [-2, 1, 2][variant % 3];
      if (variant === 2) {
        _isoBox(c, x, y, 21, 20, 14, _isoCols(_shade(base, -.05)), 16);
        _isoBox(c, x + 1, y, 17, 17, 12, _isoCols(_shade(base, .03)), 28);
        _isoBox(c, x - 1, y, 11, 12, 9, _isoCols(_shade(base, .12)), 38);
      } else {
        _isoBox(c, x + vx, y, 30, 27, 14, _isoCols(base), 16);
        _isoBox(c, x + 10, y + 1, 15, 14, 11, _isoCols(_shade(base, .02)), 22);
        _isoBox(c, x - 2, y, 24, 23, 12, _isoCols(_shade(base, .05)), 27);
        _isoBox(c, x - 1, y, 15, 16, 9, _isoCols(_shade(base, .12)), 37);
      }
      // 叶丛里的亮色小块
      const hi = _shade(base, .24), lo = _shade(base, -.16);
      _px(c, x - 8, y - 42, 3, 2, hi); _px(c, x + 5, y - 37, 2, 3, _shade(base, .17));
      _px(c, x - 14, y - 31, 2, 2, hi); _px(c, x + 13, y - 29, 3, 2, _shade(base, .1));
      _px(c, x + 1, y - 26, 3, 1, lo); _px(c, x - 5, y - 22, 2, 2, lo);
      _px(c, x + 15, y - 21, 2, 1, hi);
      if (theme === 'field' && variant === 1) {
        _px(c, x - 10, y - 35, 2, 2, '#e6c66d'); _px(c, x + 8, y - 28, 2, 2, '#e6c66d');
      }
    });
  }
  if (kind === 'bookshelf') {
    return _isoMake(key, 52, 78, 26, 66, (c, x, y) => {
      const ww = 26, dd = 14, hh = 43;
      _isoBoxBase(c, x, y, ww, dd, hh, '#4a332d');
      _isoBoxBase(c, x, y, ww + 3, dd + 3, 3, '#5e4035', hh);
      _isoFaceQuad(c, x, y, ww, dd, hh, 'right', .08, .92, .06, .94, '#281b1d');
      const bookCols = ['#d8a478', '#95b6a1', '#bf7a6a', '#d8c185', '#8197b8', '#b38cbf', '#e1d4b5'];
      for (let row = 0; row < 3; row++) {
        const v0 = .1 + row * .29, v1 = v0 + .2;
        _isoFaceQuad(c, x, y, ww, dd, hh, 'right', .12, .88, v0, v1, '#352527');
        let u = .13;
        for (let i = 0; i < 8; i++) {
          const bw = .055 + _hash(x + row * 7, y + i, 71) * .04;
          const col = bookCols[(i + variant + row) % bookCols.length];
          _isoFaceQuad(c, x, y, ww, dd, hh, 'right', u, Math.min(.87, u + bw), v0 + .018, v1 - .012, col);
          u += bw + .017;
          if (u > .82) break;
        }
        _isoFaceQuad(c, x, y, ww, dd, hh, 'right', .12, .88, v0 + .2, v0 + .25, '#5d4035');
      }
      _isoFaceQuad(c, x, y, ww, dd, hh, 'left', .14, .86, .08, .9, '#352428');
      _isoFaceQuad(c, x, y, ww, dd, hh, 'left', .2, .26, .12, .82, '#d0ad7a');
      _isoFaceQuad(c, x, y, ww, dd, hh, 'left', .32, .45, .3, .72, '#b47763');
      _isoFaceQuad(c, x, y, ww, dd, hh, 'left', .5, .66, .18, .78, '#9db38a');
      _isoFaceQuad(c, x, y, ww, dd, hh, 'left', .72, .8, .2, .78, '#c9b386');
      _px(c, x - 2, y - 45, 3, 2, '#7d5b42');
    });
  }
  if (kind === 'crystal') {
    return _isoMake(key, 64, 88, 32, 76, (c, x, y) => {
      const cols = ['#62bcc9', '#7dd1d5', '#a79eea', '#6b82cd'];
      _isoBoxBase(c, x, y, 22, 18, 6, '#4d5076');
      const specs = [
        [-9, 6, 7, 24, cols[(variant + 1) % 4]],
        [7, 6, 8, 31, cols[variant % 4]],
        [0, 6, 10, 39, cols[(variant + 2) % 4]]
      ];
      for (const [ox, z, sz, hh, col] of specs) {
        _isoBox(c, x + ox, y, sz, sz, hh, _isoCols(col), z);
        _isoBox(c, x + ox, y, sz - 3, sz - 3, 5, _isoCols(_shade(col, .16)), z + hh);
      }
      _px(c, x - 3, y - 34, 2, 3, '#c9f5f3'); _px(c, x + 9, y - 25, 2, 2, '#e5dcff');
      _px(c, x - 11, y - 16, 2, 2, '#c2eef0'); _px(c, x + 13, y - 13, 2, 2, '#d8ccff');
    });
  }
  if (kind === 'pillar') {
    return _isoMake(key, 48, 90, 24, 78, (c, x, y) => {
      _isoBoxBase(c, x, y, 20, 20, 6, '#454d76');
      _isoBoxBase(c, x, y, 12, 12, 43, '#5c668d', 6);
      _isoBoxBase(c, x, y, 14, 14, 2, '#7c8ab4', 24);
      _isoBoxBase(c, x, y, 14, 14, 2, '#7766a6', 43);
      _isoBoxBase(c, x, y, 18, 18, 5, '#666f98', 49);
      _isoBoxBase(c, x, y, 10, 10, 4, '#3a4168', 54);
      _px(c, x - 5, y - 31, 2, 4, '#a6f0e7'); _px(c, x + 4, y - 17, 2, 3, '#a6f0e7');
      _px(c, x, y - 50, 2, 2, '#e8d7ff');
    });
  }
  return _isoMake(key, 48, 46, 24, 35, (c, x, y) => {
    const base = theme === 'library' ? '#766b78' : theme === 'tower' ? '#59638c' : '#82818a';
    _isoBoxBase(c, x, y, 23, 19, 9, base);
    _isoBoxBase(c, x - 5, y, 15, 14, 11, _shade(base, .1), 5);
    _isoBoxBase(c, x + 7, y, 11, 10, 7, _shade(base, -.08), 3);
    if (theme === 'town' || theme === 'field') _isoBoxBase(c, x - 2, y, 17, 13, 2, '#6a9b55', 15);
    _px(c, x - 9, y - 9, 2, 2, _shade(base, .26)); _px(c, x + 5, y - 14, 2, 1, _shade(base, .25));
  });
}

/* ============================================================
 * 房屋 / 风车
 * ============================================================ */
const ISO_HOUSE_ROOF_H = 27, ISO_HOUSE_WALL_H = 48;
function _isoHousePalette(variant) {
  return [
    { wall: '#d9c6a1', wallDark: '#b9a27d', roof: '#9b4e4d', roofDark: '#703d42', trim: '#6d4b38', door: '#5a4032', win: '#ffdf96' },
    { wall: '#cfbd9d', wallDark: '#aa9675', roof: '#4e5878', roofDark: '#363d59', trim: '#42465b', door: '#4e3c36', win: '#ffe3a5' },
    { wall: '#dec9a3', wallDark: '#bfa57e', roof: '#7a583e', roofDark: '#563c30', trim: '#593e30', door: '#5a3f2f', win: '#ffdc8d' }
  ][variant % 3];
}
function _isoHouseSprite(variant, bw, bh) {
  const w = bw * 32, d = bh * 32, wallH = ISO_HOUSE_WALL_H, roofH = ISO_HOUSE_ROOF_H;
  const pad = 34, halfW = (w + d) * 0.5 * ISO_UX, halfH = (w + d) * 0.5 * ISO_UY;
  const cw = Math.ceil(halfW * 2 + pad * 2), ch = Math.ceil(wallH + roofH + halfH * 2 + pad * 2);
  const ax = cw / 2, ay = ch - pad - halfH;
  return _isoMake(`house|${variant}|${bw}x${bh}`, cw, ch, ax, ay, (c, x, y) => {
    const P = _isoHousePalette(variant);
    const ww = w - 14, dd = d - 14;
    _isoBoxBase(c, x, y, ww + 4, dd + 4, 7, '#82746b');
    _isoBoxBase(c, x, y, ww, dd, wallH, P.wall);
    // 木构墙筋
    _isoFaceQuad(c, x, y, ww, dd, wallH, 'right', .02, .06, .02, .98, P.trim);
    _isoFaceQuad(c, x, y, ww, dd, wallH, 'right', .94, .98, .02, .98, P.trim);
    _isoFaceQuad(c, x, y, ww, dd, wallH, 'left', .02, .06, .02, .98, P.trim);
    _isoFaceQuad(c, x, y, ww, dd, wallH, 'left', .94, .98, .02, .98, P.trim);
    _isoFaceQuad(c, x, y, ww, dd, wallH, 'right', .06, .94, .0, .05, P.trim);
    _isoFaceQuad(c, x, y, ww, dd, wallH, 'left', .06, .94, .0, .05, P.trim);
    const windowQuad = (side, u0, u1, v0, v1) => {
      _isoFaceQuad(c, x, y, ww, dd, wallH, side, u0 - .025, u1 + .025, v0 - .04, v1 + .04, P.trim);
      _isoFaceQuad(c, x, y, ww, dd, wallH, side, u0, u1, v0, v1, P.win);
      _isoFaceQuad(c, x, y, ww, dd, wallH, side, u0, u1, (v0 + v1) / 2 - .012, (v0 + v1) / 2 + .012, P.trim);
      _isoFaceQuad(c, x, y, ww, dd, wallH, side, (u0 + u1) / 2 - .012, (u0 + u1) / 2 + .012, v0, v1, P.trim);
    };
    windowQuad('left', .2, .34, .27, .5);
    windowQuad('left', .62, .78, .27, .5);
    windowQuad('right', .15, .3, .27, .5);
    _isoFaceQuad(c, x, y, ww, dd, wallH, 'right', .53, .76, .41, .995, P.trim);
    _isoFaceQuad(c, x, y, ww, dd, wallH, 'right', .565, .725, .45, .995, P.door);
    _isoFaceQuad(c, x, y, ww, dd, wallH, 'right', .68, .7, .62, .68, '#e7bd6e');
    // 屋顶：层叠屋檐
    _isoBoxBase(c, x, y, w + 8, d + 8, 8, P.roof, wallH);
    _isoBoxBase(c, x, y, w - 16, d - 16, 8, _shade(P.roof, .03), wallH + 8);
    _isoBoxBase(c, x, y, w - 44, d - 44, 7, _shade(P.roof, -.04), wallH + 16);
    _isoBoxBase(c, x, y, Math.max(16, w - 72), Math.max(16, d - 72), 4, _shade(P.roof, .1), wallH + 23);
    // 烟囱
    _isoBoxBase(c, x + 22, y, 10, 10, 16, '#75635b', wallH + 14);
    _isoBoxBase(c, x + 22, y, 12, 12, 3, '#98847a', wallH + 30);
    _px(c, x - 22, y - wallH - 26, 3, 1, _shade(P.roof, .2));
  });
}
function _isoWindmillSprites() {
  if (_isoSpriteCache.has('windmill|body')) {
    return { body: _isoSpriteCache.get('windmill|body'), blades: _isoSpriteCache.get('windmill|blades'), hubY: -72 };
  }
  const halfW = 80, halfH = 40, pad = 40;
  const cw = Math.ceil(halfW * 2 + pad * 2), ch = 196;
  const ax = cw / 2, ay = ch - pad - halfH;
  const body = _isoMake('windmill|body', cw, ch, ax, ay, (c, x, y) => {
    _isoBoxBase(c, x, y, 148, 86, 7, '#746c6a');
    _isoBoxBase(c, x, y, 70, 62, 38, '#cdb993', 7);
    _isoBoxBase(c, x, y, 54, 48, 27, '#c5af8a', 45);
    _isoBoxBase(c, x, y, 64, 56, 6, '#77583f', 72);
    _isoBoxBase(c, x, y, 48, 42, 9, '#60483d', 78);
    _isoBoxBase(c, x, y, 28, 24, 5, '#4c3c36', 87);
    _isoFaceQuad(c, x, y, 70, 62, 38, 'right', .55, .77, .42, .995, '#5a3f31', 7);
    _isoFaceQuad(c, x, y, 70, 62, 38, 'right', .585, .735, .46, .995, '#4a332c', 7);
    _isoFaceQuad(c, x, y, 70, 62, 38, 'left', .23, .38, .25, .55, '#f3d68e', 7);
    _isoFaceQuad(c, x, y, 70, 62, 38, 'right', .15, .3, .25, .55, '#e9ca82', 7);
    _isoFaceQuad(c, x, y, 70, 62, 38, 'left', .64, .78, .25, .55, '#e6c37e', 7);
    for (let i = 0; i < 4; i++) _isoFaceQuad(c, x, y, 70, 62, 38, 'right', .08 + i * .22, .1 + i * .22, .05, .95, '#8f6b4e', 7);
    _px(c, x - 12, y - 31, 2, 4, '#a88b69'); _px(c, x + 10, y - 18, 2, 3, '#8f7658');
  });
  const blades = _isoMake('windmill|blades', 100, 100, 50, 50, (c) => {
    c.save(); c.translate(50, 50);
    for (let i = 0; i < 4; i++) {
      c.save(); c.rotate(i * Math.PI / 2);
      c.fillStyle = '#6a4b37'; c.fillRect(3, -3, 39, 6);
      c.fillStyle = '#8a674d'; c.fillRect(12, -12, 27, 4); c.fillRect(12, -12, 4, 24);
      c.fillStyle = '#eadcb9'; c.fillRect(16, -10, 21, 20);
      c.fillStyle = '#cdbb93'; c.fillRect(16, -10, 21, 3); c.fillRect(16, 7, 21, 3);
      for (let k = 0; k < 3; k++) c.fillRect(20 + k * 6, -10, 1, 20);
      c.restore();
    }
    c.fillStyle = '#3a2c2c'; c.fillRect(-6, -6, 12, 12);
    c.fillStyle = '#d8b06d'; c.fillRect(-3, -3, 6, 6);
    c.restore();
  });
  return { body, blades, hubY: -72 };
}

/* ============================================================
 * 摆件：灯、井、牌、船、风铃、石头、吊灯、钟、烛台、桌、祭台、雕像
 * ============================================================ */
function _isoDecorSprite(d, theme) {
  const type = d.type === 'lamp' && d.big ? 'lampBig' : d.type;
  const key = `decor|${theme}|${type}`;
  const wood = theme === 'library' ? '#4d372e' : '#684a37';
  const woodDk = _shade(wood, -.25), stone = theme === 'tower' ? '#5f6990' : '#8a8791', stoneDk = _shade(stone, -.25);
  const postCol = theme === 'tower' ? '#414b73' : theme === 'library' ? '#3a2b2c' : '#3f3d4a';
  if (type === 'lamp' || type === 'lampBig') {
    const big = type === 'lampBig';
    const dims = big ? { w: 84, h: 118, ax: 42, ay: 100 } : { w: 54, h: 98, ax: 27, ay: 84 };
    return _isoMake(key, dims.w, dims.h, dims.ax, dims.ay, (c, x, y) => {
      if (big) {
        _isoBoxBase(c, x, y, 14, 14, 6, stoneDk);
        _isoBoxBase(c, x, y, 6, 6, 36, postCol, 6);
        _isoBoxBase(c, x - 14, y, 8, 8, 3, postCol, 32);
        _isoBoxBase(c, x + 14, y, 8, 8, 3, postCol, 32);
        _isoBoxBase(c, x - 14, y, 9, 9, 10, '#ffd27a', 35);
        _isoBoxBase(c, x + 14, y, 9, 9, 10, '#ffd27a', 35);
        _isoBoxBase(c, x, y, 17, 17, 14, '#f2bd64', 42);
        _isoBoxBase(c, x, y, 21, 21, 3, postCol, 56);
        _isoBoxBase(c, x, y, 10, 10, 3, '#e8c37a', 59);
        _px(c, x - 3, y - 50, 3, 6, '#fff2bd'); _px(c, x + 2, y - 48, 2, 4, '#ffe6a0');
      } else {
        _isoBoxBase(c, x, y, 9, 9, 5, stoneDk);
        _isoBoxBase(c, x, y, 4, 4, 30, postCol, 5);
        _isoBoxBase(c, x, y, 11, 11, 11, '#f4be64', 35);
        _isoBoxBase(c, x, y, 13, 13, 3, postCol, 46);
        _isoBoxBase(c, x, y, 6, 6, 2, '#e8c786', 49);
        _px(c, x - 2, y - 42, 2, 4, '#fff0b8');
      }
    });
  }
  if (type === 'well') {
    return _isoMake(key, 80, 76, 40, 60, (c, x, y) => {
      _isoBoxBase(c, x, y, 30, 26, 10, stone);
      _isoBoxBase(c, x, y, 21, 17, 2, '#203d4d', 10);
      _isoBoxBase(c, x, y, 26, 22, 2, '#b7b3bd', 10);
      _isoBoxBase(c, x - 15, y, 5, 5, 26, wood, 8);
      _isoBoxBase(c, x + 15, y, 5, 5, 26, wood, 8);
      _isoBoxBase(c, x, y, 36, 6, 4, woodDk, 32);
      _isoBoxBase(c, x, y, 40, 28, 5, '#8b5b43', 38);
      _px(c, x - 4, y - 14, 3, 3, '#a8d8df'); _px(c, x + 3, y - 8, 2, 2, '#7dbec9');
    });
  }
  if (type === 'sign') {
    return _isoMake(key, 46, 62, 23, 52, (c, x, y) => {
      _isoBoxBase(c, x, y, 5, 5, 24, wood);
      _isoBoxBase(c, x, y, 25, 5, 12, '#c49a65', 19);
      _isoFaceQuad(c, x, y, 25, 5, 12, 'right', .12, .88, .2, .8, '#e5c58e', 19);
      _px(c, x - 10, y - 21, 12, 1, '#7b593c'); _px(c, x - 7, y - 17, 10, 1, '#8e6944');
    });
  }
  if (type === 'boat') {
    return _isoMake(key, 78, 66, 39, 52, (c, x, y) => {
      _isoBoxBase(c, x, y, 38, 16, 9, '#8a5c43');
      _isoBoxBase(c, x, y, 28, 10, 3, '#4f7f8c', 6);
      _isoBoxBase(c, x, y, 3, 3, 26, woodDk, 6);
      _isoBoxBase(c, x + 6, y, 20, 2, 12, '#ead9b5', 25);
      _isoBoxBase(c, x - 10, y, 12, 2, 2, woodDk, 8);
    });
  }
  if (type === 'chime') {
    return _isoMake(key, 56, 88, 28, 74, (c, x, y) => {
      _isoBoxBase(c, x, y, 6, 6, 42, wood);
      _isoBoxBase(c, x, y, 30, 5, 4, woodDk, 38);
      for (let i = -1; i <= 1; i++) {
        const bh = i === 0 ? 8 : 6;
        _isoBoxBase(c, x + i * 9, y, bh, bh, 7, '#e4c16f', 24 - Math.abs(i) * 3);
        _isoBoxBase(c, x + i * 9, y, 2, 2, 8, '#856340', 31 - Math.abs(i) * 3);
        _px(c, x + i * 9, y - 35 - Math.abs(i) * 3, 2, 2, '#fff1b4');
      }
      _px(c, x - 12, y - 49, 3, 2, '#7d5b3f');
    });
  }
  if (type === 'standingStone') {
    return _isoMake(key, 50, 84, 25, 72, (c, x, y) => {
      _isoBoxBase(c, x, y, 23, 17, 6, stoneDk);
      _isoBoxBase(c, x, y, 14, 10, 36, stone, 6);
      _isoBoxBase(c, x, y, 11, 9, 3, _shade(stone, .1), 42);
      _px(c, x - 4, y - 32, 2, 6, '#a9e2dd'); _px(c, x + 2, y - 25, 2, 2, '#a9e2dd');
      _line(c, x - 5, y - 19, x + 4, y - 15, '#b9e8e1', 1);
      _px(c, x + 4, y - 10, 2, 2, '#d5ede9');
    });
  }
  if (type === 'chandelier') {
    return _isoMake(key, 88, 106, 44, 96, (c, x, y) => {
      _line(c, x, y - 94, x, y - 52, '#5e514d', 2);
      _isoBoxBase(c, x, y, 10, 10, 9, '#f0b968', 44);
      _isoBoxBase(c, x - 16, y, 8, 8, 8, '#e6a65a', 38);
      _isoBoxBase(c, x + 16, y, 8, 8, 8, '#e6a65a', 38);
      _isoBoxBase(c, x - 16, y, 18, 4, 2, '#6d503a', 38);
      _isoBoxBase(c, x + 16, y, 18, 4, 2, '#6d503a', 38);
      _isoBoxBase(c, x, y, 24, 5, 2, '#6d503a', 44);
      _px(c, x - 2, y - 47, 4, 6, '#fff1b8'); _px(c, x - 18, y - 42, 2, 3, '#ffe4a3'); _px(c, x + 16, y - 42, 2, 3, '#ffe4a3');
    });
  }
  if (type === 'bell') {
    return _isoMake(key, 84, 96, 42, 84, (c, x, y) => {
      _isoBoxBase(c, x, y, 24, 18, 5, stoneDk);
      _isoBoxBase(c, x - 21, y, 6, 6, 48, woodDk);
      _isoBoxBase(c, x + 21, y, 6, 6, 48, woodDk);
      _isoBoxBase(c, x, y, 48, 6, 5, woodDk, 48);
      _isoBoxBase(c, x, y, 24, 19, 12, '#a77b42', 10);
      _isoBoxBase(c, x, y, 19, 16, 10, '#c0924f', 20);
      _isoBoxBase(c, x, y, 12, 10, 8, '#9b713d', 28);
      _isoBoxBase(c, x, y, 6, 6, 3, '#735331', 36);
      _line(c, x + 2, y - 33, x + 6, y - 22, '#3a2a2a', 2);
      _line(c, x + 6, y - 22, x + 3, y - 13, '#3a2a2a', 2);
      _px(c, x - 7, y - 27, 2, 5, '#e2b778'); _px(c, x + 10, y - 16, 2, 4, '#6e4c30');
    });
  }
  if (type === 'candelabra') {
    return _isoMake(key, 46, 84, 23, 76, (c, x, y) => {
      _isoBoxBase(c, x, y, 10, 10, 4, '#a58850');
      _isoBoxBase(c, x, y, 4, 4, 36, '#b99a63', 4);
      _isoBoxBase(c, x, y, 26, 4, 3, '#aa8b56', 38);
      for (let i = -1; i <= 1; i++) {
        _isoBoxBase(c, x + i * 11, y, 4, 4, 9, '#eadfc4', 40);
        _isoBoxBase(c, x + i * 11, y, 3, 3, 4, '#f2b85c', 49);
        _px(c, x + i * 11, y - 54, 2, 3, '#fff1b5');
      }
    });
  }
  if (type === 'table') {
    return _isoMake(key, 74, 58, 37, 44, (c, x, y) => {
      _isoBoxBase(c, x - 11, y + 3, 5, 5, 12, woodDk);
      _isoBoxBase(c, x + 11, y - 3, 5, 5, 12, woodDk);
      _isoBoxBase(c, x - 11, y - 3, 5, 5, 12, woodDk);
      _isoBoxBase(c, x + 11, y + 3, 5, 5, 12, woodDk);
      _isoBoxBase(c, x, y, 32, 18, 4, wood, 12);
      _isoBoxBase(c, x - 4, y, 11, 8, 2, '#8a4c55', 16);
      _isoBoxBase(c, x + 7, y, 8, 7, 2, '#d9c18e', 16);
      _px(c, x - 7, y - 25, 3, 2, '#f2d58e');
    });
  }
  if (type === 'altar') {
    return _isoMake(key, 94, 98, 47, 82, (c, x, y) => {
      _isoBoxBase(c, x, y, 36, 29, 5, '#8a847e');
      _isoBoxBase(c, x, y, 27, 22, 5, '#b2a38e', 5);
      _isoBoxBase(c, x, y, 13, 11, 15, '#c3b18d', 10);
      _isoBoxBase(c, x - 7, y, 12, 8, 2, '#f5ead1', 26);
      _isoBoxBase(c, x + 7, y, 12, 8, 2, '#e9dbbf', 26);
      _isoBoxBase(c, x, y, 3, 3, 4, '#ecc778', 28);
      _isoBoxBase(c, x, y, 1, 1, 18, '#f1d48b', 36);
      _px(c, x - 1, y - 58, 4, 4, '#fff4c5'); _px(c, x - 13, y - 39, 2, 3, '#fff3c1'); _px(c, x + 12, y - 37, 2, 3, '#fff3c1');
    });
  }
  if (type === 'starLamp') {
    return _isoMake(key, 54, 98, 27, 86, (c, x, y) => {
      _isoBoxBase(c, x, y, 10, 10, 5, '#454d73');
      _isoBoxBase(c, x, y, 4, 4, 35, '#495779', 5);
      _isoBoxBase(c, x, y, 14, 14, 4, '#5c6b98', 40);
      _isoBoxBase(c, x, y, 13, 13, 13, '#8ac8da', 44);
      _isoBoxBase(c, x, y, 17, 17, 2, '#c3b9e8', 57);
      _px(c, x - 3, y - 51, 3, 5, '#e0fbf8'); _px(c, x + 4, y - 60, 2, 2, '#fff1b8'); _px(c, x - 7, y - 63, 1, 1, '#e8e2ff');
    });
  }
  if (type === 'statue') {
    return _isoMake(key, 66, 104, 33, 88, (c, x, y) => {
      _isoBoxBase(c, x, y, 25, 21, 7, '#767887');
      _isoBoxBase(c, x, y, 19, 17, 6, '#8f92a0', 7);
      _isoBoxBase(c, x, y, 13, 11, 24, '#a9abb8', 13);
      _isoBoxBase(c, x, y, 11, 9, 13, '#969aa8', 37);
      _isoBoxBase(c, x, y, 13, 11, 4, '#bfc3d1', 50);
      _isoBoxBase(c, x - 9, y, 4, 4, 16, '#9599a8', 31);
      _isoBoxBase(c, x + 9, y, 4, 4, 16, '#9599a8', 31);
      _isoBoxBase(c, x + 10, y, 3, 3, 30, '#d7c082', 28);
      _px(c, x - 2, y - 46, 3, 2, '#e6d18f');
      _isoShadow(c, x, y + 3, 15, 6, .2);
    });
  }
  return _isoMake(key, 42, 42, 21, 32, (c, x, y) => {
    _isoBoxBase(c, x, y, 18, 16, 12, '#8a6a4d'); _isoBoxBase(c, x, y, 19, 17, 2, '#b18a61', 12);
  });
}

/* ============================================================
 * 光门、墨色屏障、宝箱、残响、小页
 * ============================================================ */
function _isoExitSprite(ch, open) {
  const cols = {
    1: { stone: '#607f7e', dark: '#3d565a', trim: '#edca7e', portal: '#67c6ba', glow: '#c4fff0' },
    2: { stone: '#93745b', dark: '#604c40', trim: '#f2cd85', portal: '#e0a36a', glow: '#ffe0a8' },
    3: { stone: '#655e8e', dark: '#443f65', trim: '#ebc878', portal: '#a68ee0', glow: '#e0cfff' }
  }[ch] || { stone: '#69708f', dark: '#454b6c', trim: '#ebc878', portal: '#8db9dc', glow: '#d7efff' };
  return _isoMake(`exit|${ch}|${open ? 1 : 0}`, 90, 116, 45, 100, (c, x, y) => {
    const st = open ? cols.stone : _shade(cols.stone, -.28);
    _isoBoxBase(c, x, y, 44, 22, 6, cols.dark);
    _isoBoxBase(c, x, y, 34, 18, 3, _shade(st, .08), 6);
    _isoBoxBase(c, x - 18, y, 11, 11, 42, st, 6);
    _isoBoxBase(c, x + 18, y, 11, 11, 42, st, 6);
    _isoBoxBase(c, x - 18, y, 13, 13, 4, cols.trim, 49);
    _isoBoxBase(c, x + 18, y, 13, 13, 4, cols.trim, 49);
    _isoBoxBase(c, x, y, 54, 14, 10, st, 44);
    _isoBoxBase(c, x, y, 12, 14, 7, open ? cols.trim : _shade(cols.trim, -.28), 53);
    _isoBoxBase(c, x, y, 4, 4, 5, open ? '#fff0b0' : '#77717c', 60);
    // 门内的墨色/星色涡流
    const py = y - 27;
    c.save();
    c.globalAlpha = open ? .93 : .48;
    const grad = c.createRadialGradient(x - 2, py - 6, 1, x, py, 24);
    grad.addColorStop(0, open ? cols.glow : '#5b586a');
    grad.addColorStop(.4, open ? cols.portal : '#393644');
    grad.addColorStop(1, open ? 'rgba(18,26,58,.05)' : 'rgba(28,24,40,.1)');
    c.fillStyle = grad;
    c.beginPath(); c.ellipse(x, py, 12, 21, 0, 0, Math.PI * 2); c.fill();
    c.globalAlpha = open ? .65 : .35;
    _ellRing(c, x, py, 10, 18, cols.trim, 1.2);
    c.globalAlpha = open ? .8 : .32;
    for (let i = 0; i < 3; i++) {
      const yy = py + 9 - i * 10;
      _line(c, x - 6 + i, yy, x + 5 - i, yy - 6, cols.glow, 1);
    }
    c.restore();
    _px(c, x - 21, y - 30, 2, 4, _shade(st, .26));
    _px(c, x + 19, y - 23, 2, 3, _shade(st, -.18));
  });
}
function _isoBarrierSprite() {
  return _isoMake('barrier|inkwall', 190, 170, 95, 126, (c, x, y) => {
    // 沿桥面排列的一堵墨色方碑墙
    for (let i = 0; i < 8; i++) {
      const yo = -56 + i * 16;
      const bx = x - yo * ISO_UX, by = y + yo * ISO_UY;
      const bh = 31 + (i % 3) * 6 + (i === 3 || i === 4 ? 5 : 0);
      _isoBox(c, bx, by, 17, 17, bh, { top: '#3b2c69', left: '#231b46', right: '#171331' }, 0, .95);
      _ell(c, bx, by + 2, 16, 7, 'rgba(20,15,41,.74)');
      _ell(c, bx - 3, by - bh - 2, 9 + (i % 2) * 2, 4, i % 3 === 1 ? '#3a2c68' : '#2a204f');
    }
    // 从碑顶溢出的墨雾与星点
    for (let i = 0; i < 22; i++) {
      const ox = -56 + _hash(i, 3, 5) * 112;
      const oy = -74 + _hash(i, 7, 2) * 76;
      const col = i % 3 === 0 ? '#a68be0' : i % 3 === 1 ? '#6c5ab8' : '#d5c4ff';
      c.globalAlpha = .36 + (i % 4) * .13;
      _px(c, x + ox, y + oy, 2, 2, col);
      if (i % 4 === 0) _line(c, x + ox, y + oy, x + ox + 6, y + oy - 9, col, 1);
    }
    c.globalAlpha = 1;
  });
}
function _isoChestSprite(open) {
  return _isoMake(`chest|${open ? 'open' : 'closed'}`, 58, 62, 29, 48, (c, x, y) => {
    _isoBoxBase(c, x, y, 20, 16, 12, '#855532');
    _isoFaceQuad(c, x, y, 20, 16, 12, 'right', .06, .94, .35, .45, '#e0b36b');
    _isoFaceQuad(c, x, y, 20, 16, 12, 'right', .06, .94, .8, .9, '#e0b36b');
    _isoFaceQuad(c, x, y, 20, 16, 12, 'right', .4, .55, .35, .64, '#f1cf82');
    _isoFaceQuad(c, x, y, 20, 16, 12, 'right', .45, .5, .55, .62, '#5a402a');
    if (open) {
      _isoFaceQuad(c, x, y, 20, 16, 12, 'right', .08, .92, .06, .28, '#20191c');
      _isoBoxBase(c, x, y, 22, 6, 16, '#744a2f', 12);
      _isoBoxBase(c, x, y, 17, 4, 2, '#d6ad67', 28);
      _px(c, x - 4, y - 34, 3, 3, '#ffe9a7'); _px(c, x + 4, y - 30, 2, 2, '#ffd273');
    } else {
      _isoBoxBase(c, x, y, 22, 18, 7, '#9a6238', 11);
      _isoBoxBase(c, x, y, 22, 18, 2, '#e0b36b', 18);
      _isoFaceQuad(c, x, y, 22, 18, 7, 'right', .4, .55, .32, .95, '#f1cf82', 11);
      _isoFaceQuad(c, x, y, 22, 18, 7, 'right', .45, .5, .55, .88, '#5a402a', 11);
    }
  });
}
function _isoMemorySprite() {
  return _isoMake('memory|crystal', 54, 70, 27, 58, (c, x, y) => {
    _isoBoxBase(c, x, y, 14, 12, 4, '#555177');
    _isoBoxBase(c, x, y, 8, 8, 20, '#8ecbd9', 4);
    _isoBoxBase(c, x, y, 6, 6, 5, '#c6eef0', 24);
    _isoBoxBase(c, x - 7, y, 6, 6, 17, '#aa98e7', 4);
    _isoBoxBase(c, x + 7, y, 6, 6, 23, '#70a9d7', 4);
    _px(c, x - 1, y - 28, 2, 6, '#e7fbff'); _px(c, x - 8, y - 17, 2, 2, '#e1d2ff'); _px(c, x + 9, y - 15, 2, 2, '#b5ecf1');
  });
}
function _isoPaperSprite(frame) {
  return _isoMake(`paper|${frame}`, 34, 30, 17, 18, (c, x, y) => {
    const f = frame ? 1 : 0;
    // 两片纸翼
    _poly(c, [[x - 1, y - 2], [x - 13, y - 7 - f * 3], [x - 11, y + 3 + f * 2], [x - 3, y + 4]], '#e9dcc0');
    _poly(c, [[x + 1, y - 2], [x + 14, y - 5 + f * 3], [x + 11, y + 5 - f * 2], [x + 3, y + 4]], '#f4e9cf');
    _poly(c, [[x - 13, y - 7 - f * 3], [x - 15, y - 8 - f * 3], [x - 13, y - 5 - f * 2]], '#c9b690');
    _poly(c, [[x + 14, y - 5 + f * 3], [x + 16, y - 6 + f * 3], [x + 14, y - 3 + f * 2]], '#c9b690');
    // 中央折纸
    _poly(c, [[x, y - 8], [x + 8, y], [x, y + 10], [x - 8, y]], '#f6ecd4');
    _poly(c, [[x, y - 8], [x + 8, y], [x, y + 1], [x - 2, y - 3]], '#fff8e7');
    _poly(c, [[x - 8, y], [x, y + 10], [x, y + 1], [x - 2, y - 3]], '#d9c8a6');
    _line(c, x, y - 8, x, y + 10, '#a99677', 1);
    _px(c, x - 3, y + 2, 2, 2, '#3a303c'); _px(c, x + 3, y + 2, 2, 2, '#3a303c');
    _px(c, x - 1, y + 5, 2, 1, '#c08a76');
    _px(c, x + 4, y - 5, 2, 2, '#f3cd7e');
  });
}

/* ============================================================
 * 墨兽 / 首领体素模型
 * ============================================================ */
function _isoEnemySprite(kind) {
  return _isoMake(`enemy|${kind}`, 104, 114, 52, 100, (c, x, y) => {
    if (kind === 'foam') {
      _isoBoxBase(c, x, y, 20, 18, 14, '#438f9e', 2);
      _isoBoxBase(c, x - 2, y, 13, 12, 10, '#74c3cc', 14);
      _isoBoxBase(c, x + 8, y, 5, 5, 6, '#92dadd', 19);
      _isoBoxBase(c, x - 10, y, 4, 4, 5, '#97dfe0', 25);
      _px(c, x - 4, y - 23, 2, 2, '#193642'); _px(c, x + 2, y - 21, 2, 2, '#193642');
    } else if (kind === 'crow') {
      _isoBoxBase(c, x, y, 13, 13, 12, '#303345', 20);
      _isoBoxBase(c, x - 12, y, 7, 8, 7, '#242737', 23);
      _isoBoxBase(c, x + 12, y, 7, 8, 7, '#242737', 23);
      _isoBoxBase(c, x + 2, y, 8, 8, 8, '#393c52', 27);
      _isoBoxBase(c, x + 10, y, 4, 5, 3, '#d7a660', 26);
      _isoBoxBase(c, x - 11, y, 4, 4, 5, '#1d1f2e', 17);
      _px(c, x + 3, y - 32, 2, 2, '#f0d278'); _px(c, x - 1, y - 28, 2, 2, '#e7bd6f');
    } else if (kind === 'pageworm') {
      _isoBoxBase(c, x - 22, y, 11, 10, 9, '#5d8f62', 3);
      _isoBoxBase(c, x - 12, y, 14, 13, 12, '#73a66e', 6);
      _isoBoxBase(c, x + 1, y, 16, 14, 15, '#8abd80', 11);
      _isoBoxBase(c, x + 11, y, 13, 12, 12, '#a9d59a', 22);
      _isoBoxBase(c, x - 1, y, 9, 9, 11, '#9dca8e', 22);
      _isoBoxBase(c, x - 18, y, 5, 12, 3, '#e6d8b8', 13);
      _isoBoxBase(c, x - 2, y, 5, 13, 3, '#ece0c0', 30);
      _px(c, x + 13, y - 32, 2, 2, '#25362f'); _px(c, x + 18, y - 29, 2, 2, '#25362f');
      _px(c, x + 15, y - 26, 3, 1, '#704b45');
    } else if (kind === 'bunny') {
      _isoBoxBase(c, x, y, 13, 12, 11, '#c3a97d', 2);
      _isoBoxBase(c, x, y, 10, 9, 9, '#dcc397', 13);
      _isoBoxBase(c, x - 4, y, 4, 4, 12, '#d1b58a', 21);
      _isoBoxBase(c, x + 4, y, 4, 4, 12, '#d1b58a', 21);
      _isoBoxBase(c, x - 4, y, 4, 4, 3, '#c49b50', 33);
      _isoBoxBase(c, x + 4, y, 4, 4, 3, '#c49b50', 33);
      _px(c, x - 3, y - 21, 2, 2, '#342a2f'); _px(c, x + 2, y - 19, 2, 2, '#342a2f');
    } else if (kind === 'wisp') {
      _isoBoxBase(c, x, y, 14, 14, 13, '#5ec1ca', 18);
      _isoBoxBase(c, x, y, 20, 20, 2, '#9fe7e0', 32);
      _isoBoxBase(c, x, y, 8, 8, 4, '#bdf2e9', 34);
      _isoBoxBase(c, x - 3, y, 5, 5, 5, '#4095a6', 12);
      _isoBoxBase(c, x + 4, y, 4, 4, 4, '#398b9e', 9);
      _px(c, x - 3, y - 26, 2, 3, '#273f4d'); _px(c, x + 3, y - 24, 2, 3, '#273f4d');
    } else if (kind === 'thorn') {
      _isoBoxBase(c, x, y, 18, 18, 15, '#4e6c45', 3);
      _isoBoxBase(c, x - 11, y, 6, 6, 11, '#6d8d52', 8);
      _isoBoxBase(c, x + 11, y, 6, 6, 11, '#6d8d52', 7);
      _isoBoxBase(c, x, y, 6, 6, 10, '#7c9a5b', 18);
      _isoBoxBase(c, x - 6, y + 2, 5, 5, 4, '#d4b676', 19);
      _isoBoxBase(c, x + 6, y + 2, 5, 5, 4, '#d4b676', 19);
      _px(c, x - 4, y - 19, 2, 3, '#402a2b'); _px(c, x + 2, y - 17, 2, 3, '#402a2b');
    } else if (kind === 'stalker') {
      _isoBoxBase(c, x, y, 18, 15, 26, '#28382e', 1);
      _isoBoxBase(c, x, y, 15, 12, 15, '#3d5646', 24);
      _isoBoxBase(c, x, y, 11, 10, 10, '#d8d5c5', 38);
      _isoFaceQuad(c, x, y, 11, 10, 10, 'right', .25, .76, .24, .62, '#f3f1e5', 38);
      _isoBoxBase(c, x - 11, y, 4, 4, 21, '#26362d', 26);
      _isoBoxBase(c, x + 11, y, 4, 4, 21, '#26362d', 26);
      _isoBoxBase(c, x - 17, y, 3, 3, 25, '#9b713c', 22);
      _isoBoxBase(c, x - 12, y, 5, 5, 6, '#b58b4c', 27);
      _px(c, x - 2, y - 45, 2, 1, '#655e70'); _px(c, x + 3, y - 44, 2, 1, '#655e70');
    } else if (kind === 'eye') {
      _isoBoxBase(c, x, y, 18, 16, 15, '#66547f', 14);
      _isoFaceQuad(c, x, y, 18, 16, 15, 'right', .21, .79, .2, .78, '#f2ecd9', 14);
      _isoFaceQuad(c, x, y, 18, 16, 15, 'right', .37, .63, .31, .67, '#b8454b', 14);
      _isoFaceQuad(c, x, y, 18, 16, 15, 'right', .44, .56, .4, .58, '#29242e', 14);
      _isoBoxBase(c, x - 4, y, 4, 4, 7, '#4e3e67', 29);
      _isoBoxBase(c, x + 5, y, 4, 4, 7, '#4e3e67', 29);
      _px(c, x - 13, y - 33, 2, 2, '#f4dc8f'); _px(c, x + 9, y - 31, 2, 2, '#f4dc8f');
    } else if (kind === 'candle') {
      _isoBoxBase(c, x, y, 12, 11, 19, '#e2cfa2', 1);
      _isoBoxBase(c, x, y, 9, 8, 3, '#f0ddb5', 20);
      _isoBoxBase(c, x, y, 5, 5, 8, '#f2b45c', 22);
      _isoBoxBase(c, x, y, 3, 3, 4, '#ffe29a', 29);
      _isoBoxBase(c, x - 6, y, 3, 3, 4, '#d6bd8f', 14);
      _px(c, x - 3, y - 16, 2, 2, '#362d36'); _px(c, x + 2, y - 14, 2, 2, '#362d36');
      _px(c, x - 2, y - 35, 2, 2, '#fff4b8');
    } else if (kind === 'golem') {
      _isoBoxBase(c, x - 9, y, 9, 9, 10, '#b08a58', 0);
      _isoBoxBase(c, x + 9, y, 9, 9, 10, '#b08a58', 0);
      _isoBoxBase(c, x, y, 27, 22, 21, '#d3ae73', 9);
      _isoBoxBase(c, x - 17, y, 11, 11, 13, '#c09a62', 28);
      _isoBoxBase(c, x + 17, y, 11, 11, 13, '#c09a62', 28);
      _isoBoxBase(c, x, y, 12, 11, 10, '#e0c28e', 32);
      _isoFaceQuad(c, x, y, 27, 22, 21, 'right', .35, .6, .25, .6, '#f3b75c', 9);
      _px(c, x - 4, y - 43, 2, 2, '#5f4732'); _px(c, x + 2, y - 41, 2, 2, '#5f4732');
      _px(c, x - 14, y - 41, 2, 4, '#f6c673'); _px(c, x + 13, y - 38, 2, 3, '#f6c673');
    } else if (kind === 'echo') {
      _isoBoxBase(c, x, y, 12, 10, 13, '#4b6b99', 10);
      _isoBoxBase(c, x, y, 10, 9, 9, '#7ea2c5', 23);
      _isoBoxBase(c, x - 8, y, 3, 3, 13, '#43638e', 12);
      _isoBoxBase(c, x + 8, y, 3, 3, 13, '#43638e', 12);
      _isoBoxBase(c, x - 3, y, 4, 4, 6, '#36557e', 4);
      _isoBoxBase(c, x + 3, y, 4, 4, 5, '#36557e', 5);
      _isoBoxBase(c, x, y, 13, 12, 2, '#89aed3', 32);
      _px(c, x - 3, y - 30, 2, 2, '#f2e7b2'); _px(c, x + 2, y - 28, 2, 2, '#f2e7b2');
    } else if (kind === 'seraph') {
      _isoBoxBase(c, x - 16, y, 9, 14, 20, '#e6dcc0', 17);
      _isoBoxBase(c, x + 16, y, 9, 14, 20, '#f0e7ce', 17);
      _isoBoxBase(c, x - 21, y, 7, 12, 14, '#cfbea0', 15);
      _isoBoxBase(c, x + 21, y, 7, 12, 14, '#d8c8a9', 15);
      _isoBoxBase(c, x, y, 12, 10, 15, '#e3d3b3', 14);
      _isoBoxBase(c, x, y, 10, 9, 9, '#f0e0c0', 28);
      _isoBoxBase(c, x, y, 20, 20, 2, '#f0cf85', 38);
      _px(c, x - 3, y - 35, 2, 2, '#504e5b'); _px(c, x + 2, y - 33, 2, 2, '#504e5b');
      _px(c, x + 11, y - 26, 2, 5, '#f6dd9c'); _px(c, x - 12, y - 22, 2, 4, '#f1d18a');
    } else if (kind === 'warden') {
      _isoBoxBase(c, x - 9, y, 10, 10, 11, '#303857', 0);
      _isoBoxBase(c, x + 9, y, 10, 10, 11, '#303857', 0);
      _isoBoxBase(c, x, y, 21, 16, 21, '#343c5e', 10);
      _isoBoxBase(c, x - 18, y, 12, 12, 11, '#414a73', 31);
      _isoBoxBase(c, x + 18, y, 12, 12, 11, '#414a73', 31);
      _isoBoxBase(c, x, y, 12, 11, 11, '#3f496f', 31);
      _isoBoxBase(c, x, y, 12, 4, 5, '#7e84aa', 42);
      _isoFaceQuad(c, x, y, 12, 11, 11, 'right', .28, .72, .3, .48, '#f1a98f', 31);
      _isoBoxBase(c, x + 22, y, 3, 3, 36, '#c4c9de', 12);
      _isoBoxBase(c, x + 22, y, 8, 4, 3, '#9da3c3', 45);
      _px(c, x - 5, y - 15, 2, 5, '#b7bbe0'); _px(c, x + 3, y - 9, 2, 4, '#6d76a4');
    } else {
      _isoBoxBase(c, x, y, 16, 15, 13, '#8a6d86', 3);
      _isoBoxBase(c, x, y, 10, 10, 9, '#b496b5', 15);
      _px(c, x - 3, y - 19, 2, 2, '#302a38'); _px(c, x + 2, y - 18, 2, 2, '#302a38');
    }
  });
}

/* ============================================================
 * 旅人与 NPC 的体素行走图
 * ============================================================ */
function _isoCatLegacy(ctx, sx, sy, time, scale = 1) {
  ctx.save(); ctx.translate(sx, sy); ctx.scale(scale, scale);
  _isoShadow(ctx, 0, 2, 12, 5, .24);
  const bob = Math.sin(time * 1.8) * .7;
  _isoBoxBase(ctx, 0, 0, 14, 12, 9, '#d6a063', 2 + bob);
  _isoBoxBase(ctx, 2, 0, 11, 10, 9, '#e6b77c', 11 + bob);
  _isoBoxBase(ctx, -2, 0, 4, 4, 5, '#c68e54', 20 + bob);
  _isoBoxBase(ctx, 5, 0, 4, 4, 5, '#c68e54', 20 + bob);
  _isoBoxBase(ctx, -8, 0, 4, 4, 6, '#cf985c', 6 + Math.sin(time * 1.2) * 1.5);
  _isoBoxBase(ctx, -11, 0, 3, 3, 4, '#bb824b', 11 + Math.sin(time * 1.2) * 1.5);
  _px(ctx, 3, -23, 2, 2, '#352a2d'); _px(ctx, 8, -22, 2, 2, '#352a2d');
  _px(ctx, 5, -19, 2, 1, '#bd806f');
  ctx.restore();
}
function _isoCharacterLegacy(ctx, sx, sy, artId, facing = 'down', frame = 0, time = 0, scale = 1) {
  if (artId === 'npc_tuanzi') { _isoCatLegacy(ctx, sx, sy, time, scale); return; }
  const look = ART_DEFS[artId] || ART_DEFS.you;
  const walk = frame || 0;
  const expr = look.expression || 'gentle', mark = look.faceMark || 'none';
  ctx.save(); ctx.translate(sx, sy); ctx.scale(scale, scale);
  _isoShadow(ctx, 0, 2, 14, 5.6, .26);
  // 长发/兜帽的后层
  if (look.hairStyle === 'long' || look.hairStyle === 'pony') {
    _isoBoxBase(ctx, artId.length % 2 ? -1 : 1, 0, 14.5, 13, 14, look.hair, 20.5);
  }
  if (look.hairStyle === 'hood') _isoBoxBase(ctx, 0, 0, 15.5, 14, 14, look.hood || look.hair, 21);
  // 双腿（走路时交替抬脚）
  for (let i = 0; i < 2; i++) {
    const lx = i === 0 ? -4 : 4;
    const lift = (walk === 1 && i === 0) || (walk === 2 && i === 1) ? 2 : 0;
    _isoBoxBase(ctx, lx, 0, 4.5, 5, 3, look.boots || '#4d3b36', lift);
    _isoBoxBase(ctx, lx, 0, 4.2, 4.7, 7.2, look.pants || '#343950', lift + 3);
  }
  if (look.robe) _isoBoxBase(ctx, 0, 0, 15, 12, 12.5, look.topShade || look.top, 2 + (walk ? 1 : 0));
  // 身体与肩部
  _isoBoxBase(ctx, 0, 0, 13, 11, 12, look.top, 10);
  _isoBoxBase(ctx, 0, 0, 13.5, 11.5, 2, look.belt || look.trim || look.topShade, 13);
  _isoBoxBase(ctx, 0, 0, 13.2, 11.2, 3, look.scarf || look.trim || look.cape, 20.3);
  _isoFaceQuad(ctx, 0, 0, 13, 11, 12, 'right', .3, .7, .08, .34, look.scarf || look.trim || look.top, 10);
  if (look.armor) {
    _isoBoxBase(ctx, -9.5, 0, 6.4, 6.4, 4, look.helm || look.trim, 21.5);
    _isoBoxBase(ctx, 9.5, 0, 6.4, 6.4, 4, look.helm || look.trim, 21.5);
  }
  // 手臂
  for (let i = 0; i < 2; i++) {
    const ax = i === 0 ? -8.6 : 8.6;
    const swing = walk && ((i === 0 && walk === 1) || (i === 1 && walk === 2)) ? 1 : 0;
    _isoBoxBase(ctx, ax, 0, 4.2, 4.4, 10, look.top, 12 + swing);
    _isoBoxBase(ctx, ax, 0, 4.3, 4.5, 2, look.trim || look.accent, 11.3 + swing);
  }
  // 手中的笔灯/乐器/药材
  const wx = 10.6;
  if (look.weapon === 'lantern') {
    _isoBoxBase(ctx, wx, 0, 6, 6, 6.5, '#e9b75f', 5.2);
    _isoBoxBase(ctx, wx, 0, 7, 7, 2, '#7a5c35', 11.7);
    _px(ctx, wx - 1, -13, 2, 3, '#fff0b5');
  } else if (look.weapon === 'brush') {
    _isoBoxBase(ctx, wx, 0, 1.8, 1.8, 16, '#584235', 11);
    _isoBoxBase(ctx, wx, 0, 2.6, 2.6, 4.5, look.accent || '#e9c76b', 27);
    _px(ctx, wx, -32, 1.5, 2, '#26324e');
  } else if (look.weapon === 'staff') {
    _isoBoxBase(ctx, wx, 0, 2, 2, 28, '#6d5438', 2);
    _isoBoxBase(ctx, wx, 0, 4.5, 4.5, 4, look.accent || '#e0c27a', 30);
  } else if (look.weapon === 'book') {
    _isoBoxBase(ctx, wx, 0, 7, 6, 3, look.cape || '#5b4c6b', 11.5);
    _isoBoxBase(ctx, wx, 0, 6, 5, 1.5, '#e9ddbd', 14.5);
  } else if (look.weapon === 'chime') {
    _isoBoxBase(ctx, wx, 0, 3, 3, 4, '#d9b35c', 10);
    _isoBoxBase(ctx, wx, 0, 5, 5, 2, '#b28e47', 14);
  }
  // 脖子与头部
  _isoBoxBase(ctx, 0, 0, 6, 6, 3, look.skinShade || look.skin, 21.5);
  _isoBoxBase(ctx, 0, 0, 12.5, 11.5, 11, look.skin, 22.5);
  // 脸部细节
  if (facing !== 'up') {
    const side = facing === 'left' ? 'left' : 'right';
    const eye = look.eye || '#2d2c3c';
    const blink = time > 0 && Math.sin(time * 1.27 + sx * .021 + sy * .007) > .985;
    const eyeTop = expr === 'bright' ? .23 : expr === 'calm' ? .3 : .27;
    const eyeBot = expr === 'bright' ? .44 : expr === 'calm' ? .39 : .41;
    const eyeW = expr === 'bright' ? .115 : .1;
    if (look.glasses) {
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .25, .75, .24, .48, look.glassesColor || '#e8c882', 22.5, .12);
    }
    if (!blink) {
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .3, .3 + eyeW, eyeTop, eyeBot, eye, 22.5);
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .6, .6 + eyeW, eyeTop, eyeBot, eye, 22.5);
      if (expr === 'bright') {
        _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .315, .34, .25, .29, '#fff8e6', 22.5);
        _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .615, .64, .25, .29, '#fff8e6', 22.5);
      }
    }
    if (expr === 'calm' || expr === 'sharp') {
      const brow = look.hair || '#3c3341';
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .25, .43, .16, .2, brow, 22.5);
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .55, .73, .16, .2, brow, 22.5);
    }
    if (look.glasses) {
      const gc = look.glassesColor || '#e8c882';
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .25, .75, .39, .43, gc, 22.5);
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .45, .55, .2, .43, gc, 22.5);
    }
    const mouthCol = _shade(look.skinShade || look.skin, -.15);
    if (expr === 'bright') {
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .42, .6, .56, .61, mouthCol, 22.5);
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .36, .41, .53, .58, mouthCol, 22.5);
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .61, .66, .53, .58, mouthCol, 22.5);
    } else if (expr === 'calm') {
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .45, .55, .57, .6, mouthCol, 22.5);
    } else if (expr === 'sharp') {
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .44, .57, .57, .6, mouthCol, 22.5);
    } else {
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .43, .58, .56, .6, mouthCol, 22.5);
    }
    if (mark === 'freckles') {
      const mk = _shade(look.skinShade || look.skin, -.22);
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .38, .42, .48, .52, mk, 22.5);
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .47, .51, .52, .56, mk, 22.5);
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .66, .7, .5, .54, mk, 22.5);
    } else if (mark === 'starmark') {
      const ac = look.accent || '#e9c76b';
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .62, .66, .48, .58, ac, 22.5);
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .58, .7, .52, .55, ac, 22.5);
    } else if (mark === 'mole') {
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .66, .7, .53, .57, '#5a403b', 22.5);
    }
    if (look.beard) {
      _isoFaceQuad(ctx, 0, 0, 12.5, 11.5, 11, side, .26, .72, .58, .95, look.beard, 22.5);
    }
  }
  // 发型 / 帽子
  const hat = look.hatWitch || look.strawHat || look.cap || look.hood;
  if (!hat) {
    _isoBoxBase(ctx, 0, 0, 13.4, 12.4, 4, look.hair, 31);
    if (look.hairStyle === 'bun') _isoBoxBase(ctx, -1, 0, 6, 6, 5, look.hair, 35);
    if (look.hairStyle === 'twinbun') {
      _isoBoxBase(ctx, -5, 0, 5, 5, 5, look.hair, 34.5);
      _isoBoxBase(ctx, 5, 0, 5, 5, 5, look.hair, 34.5);
    }
    if (look.hairStyle === 'spiky') {
      _isoBoxBase(ctx, -4, 0, 5, 5, 4, look.hair, 34.5);
      _isoBoxBase(ctx, 4, 0, 5, 5, 4, look.hair, 34.2);
    }
    if (look.hairStyle === 'pony') _isoBoxBase(ctx, -8, 0, 4, 4, 12, look.hair, 15);
    if (look.hairHi) _isoBoxBase(ctx, -1, 0, 5, 5, 1.2, look.hairHi, 35.25);
  } else if (look.hood) {
    _isoBoxBase(ctx, 0, 0, 15, 13, 4, look.hood, 32.5);
  } else if (look.strawHat) {
    _isoBoxBase(ctx, 0, 0, 21, 18, 3, look.hat || '#d9c17a', 33.2);
    _isoBoxBase(ctx, 0, 0, 11, 9, 5, look.hat || '#d9c17a', 35.7);
    _isoBoxBase(ctx, 0, 0, 12, 10, 1.5, look.trim || '#b08b50', 35.2);
  } else if (look.cap) {
    _isoBoxBase(ctx, 0, 0, 14, 12, 4, look.cap, 32.3);
    _isoBoxBase(ctx, 0, 0, 15, 6, 2, look.cap, 31.7);
  } else if (look.hatWitch) {
    _isoBoxBase(ctx, 0, 0, 17, 15, 4, look.hat, 32);
    _isoBoxBase(ctx, 0, 0, 12, 10, 5, look.hat, 36);
    _isoBoxBase(ctx, 0, 0, 7, 5, 5, look.hat, 41);
  }
  if (look.ears) {
    _isoBoxBase(ctx, -4.2, 0, 4.4, 5, 5.4, look.hair, 33.4);
    _isoBoxBase(ctx, 4.2, 0, 4.4, 5, 5.4, look.hair, 33.4);
    _isoBoxBase(ctx, -4.2, 0, 2.2, 2.8, 2.4, look.accent || '#f4ccb0', 37);
    _isoBoxBase(ctx, 4.2, 0, 2.2, 2.8, 2.4, look.accent || '#f4ccb0', 37);
  }
  if (look.starPin) {
    const ac = look.accent || '#efcf86';
    _px(ctx, 4, -38, 1.2, 3.4, ac); _px(ctx, 2.9, -36.9, 3.4, 1.2, ac);
    _px(ctx, 4.2, -37, 1, 1, '#fff5ca');
  }
  // 肩头的小饰件
  if (look.trim) _isoBoxBase(ctx, -7, 0, 4, 4, 2, look.trim, 20.5);
  ctx.restore();
}

/* ASI Game World 风格：大头短身、厚实四肢的四足小兽 */
function _isoCat(ctx, sx, sy, facing = 'down', frame = 0, time = 0, scale = 1) {
  ctx.save(); ctx.translate(sx, sy); ctx.scale(scale, scale);
  _isoShadow(ctx, 0, 2, 13.2, 5.6, .25);
  const walk = frame || 0;
  const bob = walk ? (walk === 1 ? -0.7 : 0.7) : 0;
  const dir = facing === 'left' ? -1 : 1;
  const headX = dir * 6.0;
  const tailSway = Math.sin(time * 2.1) * 1.2 + (walk ? Math.sin(time * 9) * 1.1 : 0);
  _isoBoxBase(ctx, -dir * 9.6 + tailSway * .35, 2.2, 4.2, 4.2, 6.6, '#c68e54', 9.2);
  _isoBoxBase(ctx, -dir * 10.2 + tailSway * .7, 1.2, 3.6, 3.6, 4.8, '#c68e54', 14.0);
  _isoBoxBase(ctx, -dir * 10.6 + tailSway, 0.3, 3.2, 3.2, 3.0, '#f0cf9b', 17.5);
  const legs = [
    [dir * 4.8 - 2.4, 1.25, 0], [dir * 4.8 + 2.4, -1.25, 1],
    [-dir * 4.8 - 2.4, 1.25, 1], [-dir * 4.8 + 2.4, -1.25, 0]
  ];
  for (const [lx, ly, pair] of legs) {
    const lift = (walk === 1 && pair === 0) || (walk === 2 && pair === 1) ? 2.3 : 0;
    _isoBoxBase(ctx, lx, ly, 4.4, 4.5, 4.2, '#cf985b', lift);
    _isoBoxBase(ctx, lx, ly, 4.5, 4.6, 1.2, '#b9824e', lift + 3.4);
  }
  _isoBoxBase(ctx, 0, bob, 21.0, 13.0, 9.2, '#d6a063', 4.2);
  _isoBoxBase(ctx, 1.2, bob, 12.0, 11.4, 1.0, '#e6b77c', 13.0);
  _isoBoxBase(ctx, headX, bob, 12.8, 11.6, 10.8, '#e6b77c', 11.3);
  _isoBoxBase(ctx, headX, bob, 9.6, 10.0, 1.0, '#f0c38c', 21.8);
  _isoBoxBase(ctx, headX - 4.1, bob, 4.2, 4.4, 5.4, '#d6a063', 21.3);
  _isoBoxBase(ctx, headX + 4.1, bob, 4.2, 4.4, 5.4, '#d6a063', 21.3);
  _isoBoxBase(ctx, headX - 4.1, bob, 2.3, 2.8, 2.6, '#c17d76', 24.3);
  _isoBoxBase(ctx, headX + 4.1, bob, 2.3, 2.8, 2.6, '#c17d76', 24.3);
  if (facing !== 'up') {
    const side = facing === 'left' ? 'left' : 'right';
    _isoFaceQuad(ctx, headX, bob, 12.8, 11.6, 10.8, side, .25, .37, .25, .43, '#2d2b2d', 11.3);
    _isoFaceQuad(ctx, headX, bob, 12.8, 11.6, 10.8, side, .63, .75, .25, .43, '#2d2b2d', 11.3);
    _isoFaceQuad(ctx, headX, bob, 12.8, 11.6, 10.8, side, .28, .32, .28, .34, '#e9e3a7', 11.3);
    _isoFaceQuad(ctx, headX, bob, 12.8, 11.6, 10.8, side, .66, .70, .28, .34, '#e9e3a7', 11.3);
    _isoFaceQuad(ctx, headX, bob, 12.8, 11.6, 10.8, side, .44, .56, .46, .53, '#b97d79', 11.3);
    _isoFaceQuad(ctx, headX, bob, 12.8, 11.6, 10.8, side, .40, .60, .59, .62, '#8f5d54', 11.3);
  }
  ctx.restore();
}

/* ASI Game World 风格：大头、短身、厚四肢的体素人物 */
function _isoCharacter(ctx, sx, sy, artId, facing = 'down', frame = 0, time = 0, scale = 1, shadow = true) {
  if (artId === 'npc_tuanzi') { _isoCat(ctx, sx, sy, facing, frame, time, scale); return; }
  const look = ART_DEFS[artId] || ART_DEFS.you;
  const walk = frame || 0;
  const expr = look.expression || 'gentle', mark = look.faceMark || 'none';
  const stride = walk === 1 ? 1 : walk === 2 ? -1 : 0;
  const bob = walk ? (walk === 1 ? -0.8 : 0.8) : 0;
  const trim = look.trim || look.accent || '#ecc878';
  const scarf = look.scarf || look.trim || look.cape || look.topShade || look.top;
  const skin = look.skin, skinLo = look.skinShade || _shade(skin, -.22);
  const cloth = (base, dark) => ({ top: _shade(base, .2), left: dark || _shade(base, -.08), right: _shade(base, -.3) });
  ctx.save(); ctx.translate(sx, sy); ctx.scale(scale, scale);
  if (shadow) _isoShadow(ctx, 0, 2.2, 16, 6.4, .28);

  // 长发与兜帽的后层
  if (look.hairStyle === 'long' || look.hairStyle === 'pony') {
    _isoBoxBase(ctx, artId.length % 2 ? -0.8 : 0.8, 0, 17.4, 15.4, 15.8, look.hair, 21.2);
  }
  if (look.hairStyle === 'hood' && look.hood) _isoBoxBase(ctx, 0, 0, 18.3, 16.4, 15.6, look.hood, 21.6);
  if (look.tail) {
    _isoBoxBase(ctx, -11.2, 4.0, 5.0, 4.8, 4.2, look.hair, 6.0);
    _isoBoxBase(ctx, -13.8, 6.2, 4.2, 4.0, 3.4, look.hair, 10.2);
    _isoBoxBase(ctx, -15.2, 8.0, 2.8, 3.0, 2.4, look.hairHi || look.hair, 13.4);
  }

  // 双腿：迈步时交替抬起、前后错开
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const lift = (walk === 1 && i === 0) || (walk === 2 && i === 1) ? 3.0 : 0;
    const lx = side * 4.55 + (i === 0 ? stride : -stride) * 1.9;
    _isoBoxBase(ctx, lx, 0, 5.4, 5.6, 3.4, look.boots || '#4d3b36', lift);
    _isoBoxBase(ctx, lx, 0, 5.0, 5.3, 6.3, look.pants || '#353a50', lift + 3.2);
    _isoBoxBase(ctx, lx, 0, 5.25, 5.45, 0.9, _shade(look.boots || '#4d3b36', -.2), lift + 3.1);
  }
  if (look.robe) {
    _isoBoxBase(ctx, 0, 0, 16.4, 12.8, 10.8, look.topShade || look.top, 2.9);
    _isoFaceQuad(ctx, 0, 0, 16.4, 12.8, 10.8, 'right', .02, .98, 0, .1, trim, 2.9);
    _isoFaceQuad(ctx, 0, 0, 16.4, 12.8, 10.8, 'left', .02, .98, 0, .1, trim, 2.9);
  }

  // 身体：随步伐轻微起伏
  ctx.save(); ctx.translate(0, bob);
  _isoBox(ctx, 0, 0, 14.2, 11.2, 12.8, cloth(look.top, look.topShade), 8.8);
  _isoFaceQuad(ctx, 0, 0, 14.2, 11.2, 12.8, 'right', .34, .66, .1, .36, scarf, 8.8);
  _isoFaceQuad(ctx, 0, 0, 14.2, 11.2, 12.8, 'right', .02, .98, .28, .42, look.belt || trim, 8.8);
  _isoFaceQuad(ctx, 0, 0, 14.2, 11.2, 12.8, 'left', .02, .98, .28, .42, look.belt || trim, 8.8);
  _isoFaceQuad(ctx, 0, 0, 14.2, 11.2, 12.8, 'right', 0, 1, .02, .075, trim, 8.8);
  _isoFaceQuad(ctx, 0, 0, 14.2, 11.2, 12.8, 'left', 0, 1, .02, .075, trim, 8.8);
  _isoBoxBase(ctx, 0, 0, 10.8, 9.2, 2.8, scarf, 20.5);

  // 手臂、袖口、手掌
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const swing = (i === 0 ? -stride : stride) * 2.0;
    const ax = side * 9.55 + swing;
    _isoBox(ctx, ax, 0, 4.8, 5.2, 11.0, cloth(look.top, look.topShade), 11.5);
    _isoBoxBase(ctx, ax, 0, 5.0, 5.4, 1.5, trim, 11.2);
    _isoBoxBase(ctx, ax, 0, 4.2, 4.5, 3.4, look.armor ? (look.helm || '#9aa0ad') : skin, 8.1);
  }
  if (look.armor) {
    _isoBoxBase(ctx, -10.0, 0, 6.4, 6.6, 4.0, look.helm || trim, 21.3);
    _isoBoxBase(ctx, 10.0, 0, 6.4, 6.6, 4.0, look.helm || trim, 21.3);
  }

  // 手持物
  const wx = 9.55 + stride * 2.0 + 1.6;
  if (look.weapon === 'lantern') {
    _isoBoxBase(ctx, wx, 0, 6.8, 6.8, 7.0, '#e9b75f', 3.9);
    _isoBoxBase(ctx, wx, 0, 7.8, 7.8, 2.0, '#7a5c35', 10.8);
    _isoBoxBase(ctx, wx, 0, 3.4, 3.4, 3.0, '#ffe4a3', 6.7);
    _isoBoxBase(ctx, wx, 0, 1.2, 1.2, 4.4, '#7a5c35', 11.4);
  } else if (look.weapon === 'brush') {
    _isoBoxBase(ctx, wx, 0, 2.0, 2.0, 18.5, '#584235', 9.4);
    _isoBoxBase(ctx, wx, 0, 2.8, 2.8, 5.0, look.accent || '#e9c76b', 27.7);
    _isoBoxBase(ctx, wx, 0, 1.6, 1.6, 2.8, '#273955', 32.5);
  } else if (look.weapon === 'staff') {
    _isoBoxBase(ctx, wx, 0, 2.2, 2.2, 31.0, '#6d5438', 2.0);
    _isoBoxBase(ctx, wx, 0, 4.8, 4.8, 4.6, look.accent || '#e0c27a', 32.6);
  } else if (look.weapon === 'book') {
    _isoBoxBase(ctx, wx, 0, 7.4, 6.2, 3.3, look.cape || '#5b4c6b', 10.0);
    _isoBoxBase(ctx, wx, 0, 6.4, 5.3, 1.6, '#e9ddbd', 13.2);
  } else if (look.weapon === 'chime') {
    _isoBoxBase(ctx, wx, 0, 3.2, 3.2, 4.2, '#d9b35c', 9.0);
    _isoBoxBase(ctx, wx, 0, 5.4, 5.4, 2.2, '#b28e47', 13.0);
  } else if (look.weapon === 'orb') {
    const ox = wx + 0.8;
    _isoBoxBase(ctx, ox, 0, 5.8, 5.8, 5.8, look.accent || '#e8c27c', 14.4);
    _isoBoxBase(ctx, ox, 0, 3.8, 3.8, 3.8, '#fff1c0', 16.0);
    _isoBoxBase(ctx, ox, 0, 2.0, 2.0, 2.0, '#ffffff', 17.6);
  } else if (look.weapon === 'shield') {
    const helm = look.helm || '#b8c1c5', dark = look.helmDark || look.topShade || '#7f8b92';
    _isoBoxBase(ctx, -12.2, 0, 9.2, 5.2, 13.0, helm, 4.6);
    _isoBoxBase(ctx, -12.2, 0, 7.2, 5.9, 10.6, dark, 5.6);
    _isoBoxBase(ctx, -12.2, 0, 1.8, 6.2, 8.2, trim, 6.8);
    _isoBoxBase(ctx, -12.2, 0, 5.6, 6.2, 1.5, trim, 9.3);
    _isoBoxBase(ctx, 13.0, 0, 1.7, 1.7, 5.2, '#6a4a40', 8.3);
    _isoBoxBase(ctx, 13.0, 0, 5.4, 2.8, 1.4, trim, 13.2);
    _isoBoxBase(ctx, 13.0, 0, 2.0, 1.7, 18.0, '#d7dfe4', 14.4);
    _isoBoxBase(ctx, 13.0, 0, 0.7, 2.0, 16.5, '#f7faf7', 15.4);
    ctx.fillStyle = '#eef4f5'; ctx.beginPath(); ctx.moveTo(12.0, -32.4); ctx.lineTo(13.0, -36.6); ctx.lineTo(14.0, -32.4); ctx.closePath(); ctx.fill();
  } else if (look.weapon === 'bow') {
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = '#6c4c43'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(12.2, -12.0); ctx.quadraticCurveTo(18.8, -22.5, 12.2, -33.0); ctx.stroke();
    ctx.strokeStyle = look.accent || '#87d2dd'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(12.2, -12.0); ctx.quadraticCurveTo(18.2, -22.5, 12.2, -33.0); ctx.stroke();
    ctx.strokeStyle = 'rgba(235,247,247,.8)'; ctx.lineWidth = .45;
    ctx.beginPath(); ctx.moveTo(12.2, -12.0); ctx.lineTo(12.2, -33.0); ctx.stroke();
    ctx.strokeStyle = '#f5edcf'; ctx.lineWidth = .7;
    ctx.beginPath(); ctx.moveTo(7.0, -22.2); ctx.lineTo(15.0, -23.6); ctx.stroke();
    ctx.fillStyle = look.accent || '#87d2dd';
    ctx.beginPath(); ctx.moveTo(15.2, -23.7); ctx.lineTo(18.1, -24.2); ctx.lineTo(15.8, -21.9); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (look.weapon === 'katana') {
    ctx.save(); ctx.translate(12.9, -9.0); ctx.rotate(-.17);
    ctx.fillStyle = '#e9eef0'; ctx.fillRect(-.8, -23.5, 1.6, 23.5);
    ctx.fillStyle = '#a8b8c6'; ctx.fillRect(0, -23.5, .7, 23.5);
    ctx.fillStyle = '#6c4c43'; ctx.fillRect(-1.1, 0, 2.2, 5.0);
    ctx.fillStyle = trim; ctx.fillRect(-2.5, -.5, 5.0, 1.4);
    ctx.restore();
    _px(ctx, 14.2, -27.4, .9, 2.6, look.accent || '#f1c87c');
    _px(ctx, 14.2, -30.0, .9, .9, '#fff0c4');
  } else if (look.weapon === 'greatsword') {
    ctx.save();
    ctx.fillStyle = '#9ba9b8'; ctx.beginPath(); ctx.moveTo(12.4, -6.5); ctx.lineTo(14.0, -35.0); ctx.lineTo(16.0, -43.5); ctx.lineTo(18.6, -35.0); ctx.lineTo(17.7, -6.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e3ebef'; ctx.beginPath(); ctx.moveTo(13.4, -7.0); ctx.lineTo(14.6, -34.6); ctx.lineTo(16.0, -42.0); ctx.lineTo(16.3, -34.6); ctx.lineTo(15.7, -7.0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8392a4'; ctx.beginPath(); ctx.moveTo(16.4, -7); ctx.lineTo(16.2, -35); ctx.lineTo(17.8, -34.5); ctx.lineTo(17.3, -7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = trim; ctx.fillRect(10.0, -7.6, 9.8, 2.0);
    ctx.fillStyle = '#4d3336'; ctx.fillRect(14.1, -5.8, 2.2, 6.0);
    ctx.fillStyle = trim; ctx.fillRect(13.5, 0, 3.4, 1.1);
    ctx.fillStyle = '#ffbf72'; ctx.beginPath(); ctx.moveTo(15.4, -39); ctx.lineTo(18.3, -40); ctx.lineTo(16.7, -37.2); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (look.weapon === 'hourglass') {
    const hx = wx + 0.8;
    _isoBoxBase(ctx, hx, 0, 2.0, 2.0, 23.0, '#392c50', 5.0);
    _isoBoxBase(ctx, hx, 0, 6.4, 4.8, 1.6, trim, 27.0);
    _isoBoxBase(ctx, hx, 0, 6.4, 4.8, 1.6, trim, 17.2);
    _isoBoxBase(ctx, hx, 0, 4.0, 3.2, 3.0, '#c7e7e3', 24.0);
    _isoBoxBase(ctx, hx, 0, 2.2, 2.2, 2.0, '#f2c97e', 24.6);
    _isoBoxBase(ctx, hx, 0, 4.0, 3.2, 3.2, '#b3d8db', 18.8);
    _isoBoxBase(ctx, hx, 0, 1.4, 2.2, 2.2, '#ddeeed', 22.0);
    _isoBoxBase(ctx, hx, 0, 2.4, 2.4, 2.2, '#f2c97e', 20.0);
    _isoBoxBase(ctx, hx, 0, 1.2, 1.2, 4.0, trim, 28.6);
  } else if (look.weapon === 'quill') {
    const qx = wx + 0.3;
    _isoBoxBase(ctx, qx, 0, 1.8, 1.8, 22.0, '#c9d5ec', 8.8);
    ctx.save(); ctx.fillStyle = '#edf2fc';
    ctx.beginPath(); ctx.moveTo(qx - 1.5, -16.8); ctx.quadraticCurveTo(qx - 5.5, -26.5, qx + .2, -39.0); ctx.quadraticCurveTo(qx + 5.5, -28.0, qx + 2.0, -16.8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7dbcc5'; ctx.beginPath(); ctx.moveTo(qx + .2, -37.0); ctx.lineTo(qx + 1.0, -18.0); ctx.lineTo(qx + 2.2, -18.0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (look.featherMantle) {
    const fm = look.cape || '#83423a', feather = look.hair || '#b54738';
    _isoBoxBase(ctx, -11.4, 2.2, 5.6, 5.0, 4.5, fm, 19.0);
    _isoBoxBase(ctx, 11.4, 2.2, 5.6, 5.0, 4.5, fm, 19.0);
    _isoBoxBase(ctx, -13.2, 3.0, 3.4, 4.2, 3.6, feather, 22.0);
    _isoBoxBase(ctx, 13.2, 3.0, 3.4, 4.2, 3.6, feather, 22.0);
    _isoBoxBase(ctx, -12.0, 4.4, 2.6, 3.2, 2.6, '#f2b36a', 24.0);
    _isoBoxBase(ctx, 12.0, 4.4, 2.6, 3.2, 2.6, '#f2b36a', 24.0);
  }

  if (look.halo) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,218,140,.35)'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(0, -41.4, 13.2, 4.1, -.05, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#f6d57c'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.ellipse(0, -41.4, 13.2, 4.1, -.05, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // 脖子、头部
  _isoBoxBase(ctx, 0, 0, 6.8, 6.4, 2.8, skinLo, 20.8);
  const HW = 15.8, HD = 14.2, HZ = 22.2, HH = 13.8;
  _isoBoxBase(ctx, 0, 0, HW, HD, HH, skin, HZ);

  // 脸部：表情、眼神、眼镜、面纹
  if (facing !== 'up') {
    const side = facing === 'left' ? 'left' : 'right';
    const eye = look.eye || '#283049';
    const blink = time > 0 && Math.sin(time * 1.27 + sx * .021 + sy * .007) > .985;
    const eyeW = expr === 'bright' ? .13 : .115;
    const eyeTop = expr === 'bright' ? .21 : expr === 'calm' ? .3 : .26;
    const eyeBot = expr === 'bright' ? .43 : expr === 'calm' ? .4 : .41;
    if (look.glasses) {
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .24, .46, .22, .48, look.glassesColor || '#e8c882', HZ, .09);
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .54, .76, .22, .48, look.glassesColor || '#e8c882', HZ, .09);
    }
    if (!blink) {
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .3, .3 + eyeW, eyeTop, eyeBot, eye, HZ);
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .58, .58 + eyeW, eyeTop, eyeBot, eye, HZ);
      if (expr === 'gentle' || expr === 'bright') {
        _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .318, .35, eyeTop + .015, eyeTop + .085, '#fff8e6', HZ, .9);
        _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .598, .63, eyeTop + .015, eyeTop + .085, '#fff8e6', HZ, .9);
      }
    }
    if (expr === 'calm' || expr === 'sharp') {
      const brow = _shade(look.hair || '#3c3341', -.12);
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .24, .43, .11, .15, brow, HZ);
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .56, .75, .11, .15, brow, HZ);
    }
    if (look.glasses) {
      const gc = look.glassesColor || '#e8c882';
      const gl = (u0, u1) => {
        _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, u0, u1, .21, .24, gc, HZ);
        _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, u0, u1, .46, .49, gc, HZ);
        _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, u0, u0 + .025, .21, .49, gc, HZ);
        _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, u1 - .025, u1, .21, .49, gc, HZ);
      };
      gl(.24, .47); gl(.53, .76);
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .47, .53, .3, .34, gc, HZ);
    }
    const mouthCol = _shade(skinLo, -.14);
    if (expr === 'bright') {
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .42, .6, .57, .62, mouthCol, HZ);
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .37, .42, .54, .58, mouthCol, HZ);
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .6, .65, .54, .58, mouthCol, HZ);
    } else if (expr === 'calm') {
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .45, .55, .58, .61, mouthCol, HZ);
    } else if (expr === 'sharp') {
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .43, .58, .58, .61, mouthCol, HZ);
    } else {
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .42, .59, .57, .61, mouthCol, HZ);
    }
    if (mark === 'freckles') {
      const mk = _shade(skinLo, -.2);
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .33, .37, .45, .49, mk, HZ);
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .42, .46, .49, .53, mk, HZ);
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .62, .66, .46, .5, mk, HZ);
    } else if (mark === 'starmark') {
      const ac = look.accent || '#e9c76b';
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .61, .65, .45, .57, ac, HZ);
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .57, .69, .49, .53, ac, HZ);
    } else if (mark === 'mole') {
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .61, .65, .49, .53, '#5a403b', HZ);
    }
    if (look.beard) {
      _isoFaceQuad(ctx, 0, 0, HW, HD, HH, side, .28, .72, .58, .95, look.beard, HZ);
    }
  }

  // 头发与帽子
  const hat = look.hatWitch || look.strawHat || look.cap || look.hood;
  if (!hat) {
    _isoBoxBase(ctx, 0, 0, 17.0, 15.4, 4.8, look.hair, 33.6);
    if (look.hairHi) _isoBoxBase(ctx, -1.0, 0, 4.8, 4.8, 1.2, look.hairHi, 38.2);
    if (look.hairStyle === 'bun') _isoBoxBase(ctx, -1.2, 0, 6.2, 6.2, 5.6, look.hair, 38.1);
    if (look.hairStyle === 'twinbun') {
      _isoBoxBase(ctx, -6.0, 0, 5.4, 5.4, 5.4, look.hair, 38.0);
      _isoBoxBase(ctx, 6.0, 0, 5.4, 5.4, 5.4, look.hair, 38.0);
    }
    if (look.hairStyle === 'spiky') {
      _isoBoxBase(ctx, -4.8, 0, 5.2, 5.2, 4.6, look.hair, 38.2);
      _isoBoxBase(ctx, 4.8, 0, 5.2, 5.2, 4.6, look.hair, 38.0);
    }
    if (look.hairStyle === 'pony') _isoBoxBase(ctx, -9.0, 0, 4.6, 4.8, 13.5, look.hair, 15.2);
  } else if (look.hood) {
    _isoBoxBase(ctx, 0, 0, 18.4, 16.8, 4.8, look.hood, 34.0);
  } else if (look.strawHat) {
    _isoBoxBase(ctx, 0, 0, 25.0, 21.0, 3.6, look.hat || '#d9c17a', 35.8);
    _isoBoxBase(ctx, 0, 0, 12.5, 10.5, 5.4, look.hat || '#d9c17a', 39.1);
    _isoBoxBase(ctx, 0, 0, 13.4, 11.4, 1.6, trim, 38.5);
  } else if (look.cap) {
    _isoBoxBase(ctx, 0, 0, 17.4, 15.6, 4.2, look.cap, 35.2);
    _isoBoxBase(ctx, 0, 0, 18.6, 8.0, 2.2, look.cap, 34.8);
  } else if (look.hatWitch) {
    _isoBoxBase(ctx, 0, 0, 20.6, 18.2, 4.6, look.hat, 35.8);
    _isoBoxBase(ctx, 0, 0, 15.0, 12.6, 5.6, look.hat, 40.0);
    _isoBoxBase(ctx, 0, 0, 8.6, 6.5, 5.6, look.hat, 45.2);
  }
  if (look.ears) {
    _isoBoxBase(ctx, -5.6, 0, 5.0, 5.2, 6.2, look.hair, 36.0);
    _isoBoxBase(ctx, 5.6, 0, 5.0, 5.2, 6.2, look.hair, 36.0);
    _isoBoxBase(ctx, -5.6, 0, 2.6, 3.0, 2.6, look.accent || '#f4ccb0', 40.5);
    _isoBoxBase(ctx, 5.6, 0, 2.6, 3.0, 2.6, look.accent || '#f4ccb0', 40.5);
  }
  if (look.starPin) {
    const ac = look.accent || '#efcf86';
    _px(ctx, 5.2, -42.2, 1.4, 3.8, ac); _px(ctx, 3.9, -41.0, 4.0, 1.4, ac);
    _px(ctx, 5.5, -41.0, 1.1, 1.1, '#fff5ca');
  }
  ctx.restore();
  ctx.restore();
}

/* ============================================================
 * 场景对象收集与绘制
 * ============================================================ */
function _isoGather(sc, time, opts) {
  const list = sc.statics.slice(), def = sc.def;
  if (opts.mode === 'world' && opts.state) {
    const st = opts.state, p = world.player;
    for (const n of (def.npcs || [])) {
      const live = typeof npcWalkInfo === 'function' ? npcWalkInfo(n) : null;
      const x = live ? live.x : n.tx * 32 + 16, y = live ? live.y : n.ty * 32 + 24;
      list.push({ type: 'npc', n, live, x, y, sort: x + y });
    }
    for (const c of (def.chests || [])) {
      const x = c.tx * 32 + 16, y = c.ty * 32 + 24;
      list.push({ type: 'chest', c, open: !!st.chests[c.id], x, y, sort: x + y });
    }
    for (const e of (def.enemies || [])) {
      if (st.defeated[e.id]) continue;
      const x = e.tx * 32 + 16, y = e.ty * 32 + 24;
      list.push({ type: 'enemy', e, x, y, sort: x + y });
    }
    for (const ex of (def.exits || [])) {
      const x = ex.tx * 32 + 16, y = ex.ty * 32 + 24;
      list.push({ type: 'exit', e: ex, open: st.stage === ex.needsStage, x, y, sort: x + y });
    }
    for (const mem of (def.memories || [])) {
      if (st.memories[mem.id]) continue;
      const x = mem.tx * 32 + 16, y = mem.ty * 32 + 24;
      list.push({ type: 'memory', m: mem, x, y, sort: x + y });
    }
    if (typeof isBarrierActive === 'function' && isBarrierActive()) {
      const x = 23 * 32, y = 11.5 * 32;
      list.push({ type: 'barrier', x, y, sort: x + y });
    }
    list.push({ type: 'player', x: p.x, y: p.y, facing: p.facing, sort: p.x + p.y });
    list.push({ type: 'paper', faceX: p.x, faceY: p.y, facing: p.facing, sort: p.x + p.y + 60 });
  } else if (opts.mode === 'title') {
    for (const n of (def.npcs || [])) {
      const x = n.tx * 32 + 16, y = n.ty * 32 + 24;
      list.push({ type: 'npc', n, x, y, sort: x + y });
    }
    const hx = 17 * 32 + 16, hy = 12 * 32 + 24;
    list.push({ type: 'hero', x: hx, y: hy, facing: 'down', sort: hx + hy });
    list.push({ type: 'paper', faceX: hx, faceY: hy, facing: 'down', sort: hx + hy + 60 });
  }
  return list;
}
function _isoCull(p) {
  return p.x < -125 || p.x > 605 || p.y < -175 || p.y > 430;
}
function _isoDrawItem(ctx, it, sc, time, camX, camY, opts) {
  const theme = sc.theme;
  if (it.type === 'prop') {
    const p = _isoProject(it.x, it.y, 0, camX, camY);
    if (_isoCull(p)) return;
    _isoDrawSprite(ctx, _isoPropSprite(theme, it.kind, it.variant), p.x, p.y);
  } else if (it.type === 'building') {
    const b = it.d, p = _isoProject(it.x, it.y, 0, camX, camY);
    if (_isoCull(p)) return;
    if (b.type === 'windmill') {
      const parts = _isoWindmillSprites();
      _isoDrawSprite(ctx, parts.body, p.x, p.y);
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y + parts.hubY));
      ctx.rotate(time * .46 + it.x * .001);
      ctx.drawImage(parts.blades.canvas, -parts.blades.ax, -parts.blades.ay, parts.blades.w, parts.blades.h);
      ctx.restore();
    } else {
      _isoDrawSprite(ctx, _isoHouseSprite(b.variant || 0, b.w, b.h), p.x, p.y);
      for (let i = 0; i < 3; i++) {
        const t = (time * .23 + i * .31) % 1;
        ctx.save(); ctx.globalAlpha = (1 - t) * .27;
        _ell(ctx, p.x + 22 + Math.sin(t * 7 + i * 2) * (2 + t * 5), p.y - 93 - t * 34, 3 + t * 5, 2 + t * 3, '#d4c9b7');
        ctx.restore();
      }
    }
  } else if (it.type === 'decor') {
    const d = it.d, p = _isoProject(it.x, it.y, 0, camX, camY);
    if (_isoCull(p)) return;
    let yy = p.y;
    if (d.type === 'boat') yy += Math.sin(time * 1.4 + p.x) * 1.5;
    if (d.type === 'starLamp') yy += Math.sin(time * 1.5 + p.x * .02) * 1.5;
    if (d.type === 'chandelier') yy += Math.sin(time * .7 + p.x) * .8;
    _isoDrawSprite(ctx, _isoDecorSprite(d, theme), p.x, yy);
    if (d.type === 'altar' && sc.ch === 4) {
      for (let i = 0; i < 3; i++) {
        const a = time * .8 + i * 2.1;
        _px(ctx, p.x + Math.cos(a) * (8 + i * 3), p.y - 42 + Math.sin(a * 1.2) * 5, 2, 2, i % 2 ? '#fff0b5' : '#c4e8f0');
      }
    }
  } else if (it.type === 'npc') {
    const p = _isoProject(it.x, it.y, 0, camX, camY);
    if (_isoCull(p)) return;
    const live = it.live;
    const frame = live && live.moving ? (Math.floor(live.walkTime * 8) % 2 === 0 ? 1 : 2) : 0;
    const facing = live ? live.facing : (it.n.facing || 'down');
    _isoCharacter(ctx, p.x, p.y, 'npc_' + it.n.id, facing, frame, time, 1);
  } else if (it.type === 'hero') {
    const p = _isoProject(it.x, it.y, 0, camX, camY);
    if (_isoCull(p)) return;
    _isoCharacter(ctx, p.x, p.y, 'you', it.facing || 'down', 0, time, 1);
    const xx = p.x + 9, yy = p.y - 23;
    _isoSparkle(ctx, xx, yy, '#ffe6a1', time * 2.1);
  } else if (it.type === 'chest') {
    const p = _isoProject(it.x, it.y, 0, camX, camY);
    if (_isoCull(p)) return;
    _isoDrawSprite(ctx, _isoChestSprite(it.open), p.x, p.y);
  } else if (it.type === 'enemy') {
    const def = ENEMY_DEFS[it.e.kind], p = _isoProject(it.x, it.y, 0, camX, camY);
    if (_isoCull(p)) return;
    const scale = Math.max(.82, (def.scale || 2.3) / 2.5);
    _isoShadow(ctx, p.x, p.y + 2, 17 * scale, 7 * scale, .27);
    const elem = ELEMENTS[def.element];
    if (elem) {
      const rgb = _hexRGB(elem.color).join(',');
      const g = ctx.createRadialGradient(p.x, p.y - 9 * scale, 0, p.x, p.y - 9 * scale, (def.boss ? 38 : 25) * scale);
      g.addColorStop(0, `rgba(${rgb},${def.boss ? .2 : .11})`); g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g;
      ctx.fillRect(p.x - 56, p.y - 70, 112, 110); ctx.restore();
    }
    const bob = Math.sin(time * 2 + p.x * .04) * (def.boss ? 2.6 : 1.6);
    ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y - bob)); ctx.scale(scale, scale);
    const spr = _isoEnemySprite(it.e.kind);
    ctx.drawImage(spr.canvas, -spr.ax, -spr.ay, spr.w, spr.h);
    ctx.restore();
    if (def.boss) {
      for (let i = 0; i < 4; i++) {
        const a = time * .7 + i * 1.57;
        _px(ctx, p.x + Math.cos(a) * (22 + i * 2), p.y - 30 + Math.sin(a * 1.2) * 12, 2, 2, i % 2 ? '#ffb48b' : '#a2e2db');
      }
    }
  } else if (it.type === 'exit') {
    const p = _isoProject(it.x, it.y, 0, camX, camY);
    if (_isoCull(p)) return;
    _isoDrawSprite(ctx, _isoExitSprite(sc.ch, it.open), p.x, p.y);
    if (it.open) {
      for (let i = 0; i < 7; i++) {
        const a = time * .8 + i * .9;
        const px = p.x + Math.cos(a) * (15 + 4 * Math.sin(i + time)), py = p.y - 27 + Math.sin(a * 1.3) * 22;
        _px(ctx, px, py, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, i % 2 ? '#ffe7a1' : '#b7efe7');
      }
    }
  } else if (it.type === 'memory') {
    const p = _isoProject(it.x, it.y, 0, camX, camY);
    if (_isoCull(p)) return;
    const bob = Math.sin(time * 2 + p.x * .04) * 2.2;
    _isoShadow(ctx, p.x, p.y + 2, 14, 5, .18);
    _isoDrawSprite(ctx, _isoMemorySprite(), p.x, p.y - 4 - bob);
  } else if (it.type === 'barrier') {
    const p = _isoProject(it.x, it.y, 0, camX, camY);
    if (_isoCull(p)) return;
    _isoDrawSprite(ctx, _isoBarrierSprite(), p.x, p.y);
  } else if (it.type === 'player') {
    const p = _isoProject(it.x, it.y, 0, camX, camY);
    if (_isoCull(p)) return;
    const pw = world.player;
    const frame = opts.animate && pw.moving ? (Math.floor(pw.walkTime * 8) % 2 === 0 ? 1 : 2) : 0;
    _isoCharacter(ctx, p.x, p.y, 'you', pw.facing || it.facing || 'down', frame, time, 1);
  } else if (it.type === 'paper') {
    const p = _isoProject(it.faceX, it.faceY, 31 + Math.sin(time * 2.3) * 2.6, camX, camY);
    if (_isoCull(p)) return;
    const spr = _isoPaperSprite(Math.floor(time * 2.2) % 2);
    _isoDrawSprite(ctx, spr, p.x + (it.facing === 'left' ? -17 : 17), p.y);
  }
}
function _isoSparkle(ctx, x, y, color, phase) {
  const a = .45 + .35 * Math.sin(phase);
  if (a < .35) return;
  _px(ctx, x - 3, y, 7, 1, color); _px(ctx, x, y - 3, 1, 7, color);
  _px(ctx, x - 1, y - 1, 3, 3, '#fff9dd');
  _px(ctx, x - 5, y, 3, 1, color); _px(ctx, x + 3, y, 3, 1, color);
}

/* ============================================================
 * 水面、光晕、氛围与目标指引
 * ============================================================ */
function _isoDrawWater(ctx, sc, camX, camY, time) {
  if (!sc.waterTiles.length) return;
  const hi = sc.pal.waterHi, dk = sc.pal.waterDk;
  for (const t of sc.waterTiles) {
    const wx = t.x * 32 + 16, wy = t.y * 32 + 16;
    const p = _isoProject(wx, wy, 0, camX, camY);
    if (p.x < -30 || p.x > 510 || p.y < -20 || p.y > 300) continue;
    const h = _hash(t.x, t.y, 91);
    for (let k = 0; k < 3; k++) {
      const ph = time * (1.08 + k * .27) + h * 8 + k * 2.1;
      if (Math.sin(ph) > .15) {
        const ox = -10 + ((h * 120 + k * 37) % 20) + Math.sin(ph) * 3;
        const py = p.y - 3 + k * 3 + Math.cos(ph * .7) * 1.6;
        _px(ctx, p.x + ox, py, 5 + (k % 2) * 2, 1, k === 0 ? hi : _shade(hi, -.12));
        if (k === 1 && Math.sin(ph + 1) > .5) _px(ctx, p.x + ox - 4, py + 2, 4, 1, dk);
      }
    }
  }
}
function _isoGlow(ctx, x, y, r, rgb, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(.42, `rgba(${rgb},${alpha * .42})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function _isoLights(ctx, sc, camX, camY, time, opts) {
  const def = sc.def, theme = sc.theme;
  const profiles = {
    lamp: { z: 43, rgb: '255,199,108', a: .22, k: .9 },
    lampBig: { z: 55, rgb: '255,214,130', a: .27, k: .9 },
    chandelier: { z: 50, rgb: '255,203,125', a: .23, k: .8 },
    candelabra: { z: 42, rgb: '255,189,103', a: .21, k: .86 },
    starLamp: { z: 51, rgb: '158,216,238', a: .23, k: .9 },
    altar: { z: 34, rgb: '255,232,164', a: .26, k: .95 }
  };
  const add = (wx, wy, wz, r, rgb, alpha, phase) => {
    const p = _isoProject(wx, wy, wz, camX, camY);
    if (p.x < -r || p.x > ISO_VIEW_W + r || p.y < -r || p.y > ISO_VIEW_H + r) return;
    _isoGlow(ctx, p.x, p.y, r, rgb, alpha * (.9 + .1 * Math.sin(time * 2.3 + phase)));
  };
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (const l of sc.lights) {
    const prof = profiles[l.big ? 'lampBig' : l.type]; if (!prof) continue;
    add(l.x, l.y, prof.z, Math.max(24, (l.glow || 64) * prof.k), prof.rgb, prof.a, l.x * .07);
  }
  for (const b of (def.buildings || [])) {
    if (b.type === 'windmill') add((b.x + b.w / 2) * 32, (b.y + b.h / 2) * 32, 33, 44, '255,205,120', .11, b.x);
    else add((b.x + b.w / 2) * 32, (b.y + b.h / 2) * 32, 30, 54, '255,201,116', .11, b.x);
  }
  // 提灯 NPC
  for (const n of (def.npcs || [])) {
    const look = ART_DEFS['npc_' + n.id];
    if (look && look.weapon === 'lantern') {
      const live = opts.mode === 'world' && typeof npcWalkInfo === 'function' ? npcWalkInfo(n) : null;
      const lx = live ? live.x : n.tx * 32 + 16, ly = live ? live.y : n.ty * 32 + 24;
      add(lx, ly, 8, 26, '255,206,120', .18, lx);
    }
  }
  // 主角的笔灯
  let hero = null;
  if (opts.mode === 'title') hero = { x: 17 * 32 + 16, y: 12 * 32 + 24, facing: 'down' };
  else if (opts.mode === 'world' && opts.state) hero = world.player;
  if (hero) {
    const p = _isoProject(hero.x + (hero.facing === 'left' ? -8 : 8), hero.y, 23, camX, camY);
    _isoGlow(ctx, p.x, p.y, 27, '255,221,148', .16 * (.92 + .08 * Math.sin(time * 4.1)));
  }
  if (opts.mode === 'world' && opts.state) {
    const st = opts.state;
    for (const ex of (def.exits || [])) {
      if (st.stage !== ex.needsStage) continue;
      const col = { 1: '162,231,211', 2: '255,215,155', 3: '204,181,239' }[sc.ch] || '201,216,238';
      add(ex.tx * 32 + 16, ex.ty * 32 + 24, 28, 42, col, .2, ex.tx);
    }
    for (const mem of (def.memories || [])) {
      if (!st.memories[mem.id]) add(mem.tx * 32 + 16, mem.ty * 32 + 24, 22, 27, '144,221,231', .18, mem.tx);
    }
    if (typeof isBarrierActive === 'function' && isBarrierActive()) add(23 * 32, 11.5 * 32, 34, 62, '171,130,239', .2, 4.1);
  }
  ctx.restore();
}
function _isoAmbient(ctx, theme, time) {
  if (theme === 'town' || theme === 'field') {
    const n = theme === 'town' ? 16 : 28;
    for (let i = 0; i < n; i++) {
      if (theme === 'town') {
        const x = (_hash(i, 3, 8) * 480 + Math.sin(time * .4 + i) * 22 + 480) % 480;
        const y = 150 + _hash(i, 7, 2) * 105 + Math.cos(time * .6 + i * 1.8) * 13;
        ctx.globalAlpha = .2 + .55 * (.5 + .5 * Math.sin(time * 1.4 + i * 2.2));
        _px(ctx, x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1, i % 3 === 0 ? '#ffe5a2' : '#b0e5d1');
      } else {
        const x = ((_hash(i, 1, 4) + time * (.022 + (i % 5) * .006)) % 1) * 540 - 30;
        const y = 142 + _hash(i, 6, 3) * 115 + Math.sin(time * 1.8 + i) * 9;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(time * 1.4 + i) * 1.3 + time * .5);
        _px(ctx, -4, -2, 7, 4, i % 3 === 0 ? '#e9b15f' : i % 3 === 1 ? '#c77a49' : '#d99a54');
        _px(ctx, -3, -2, 4, 1, '#f4cf85'); ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  } else if (theme === 'library') {
    for (let i = 0; i < 26; i++) {
      const x = (_hash(i, 3, 2) * 480 + Math.sin(time * .25 + i) * 24 + 480) % 480;
      const y = 35 + (_hash(i, 7, 5) * 210 - time * (2 + i % 4) + 800) % 220;
      ctx.globalAlpha = .22 + .34 * (.5 + .5 * Math.sin(time * .8 + i));
      _px(ctx, x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1, i % 3 === 0 ? '#f1d28b' : '#7caabe');
    }
    ctx.globalAlpha = 1;
  } else {
    for (let i = 0; i < 18; i++) {
      const x = (_hash(i, 4, 5) * 480 + Math.sin(time * .3 + i) * 20 + 480) % 480;
      const y = (300 - (time * (8 + (i % 5) * 3) + _hash(i, 2, 3) * 300) % 300);
      ctx.globalAlpha = .24 + .5 * (.5 + .5 * Math.sin(time * 1.6 + i * 2));
      _px(ctx, x, y, 2, 2, i % 3 === 0 ? '#ffe3a0' : '#adbfe6');
    }
    ctx.globalAlpha = 1;
  }
}
function _isoObjectiveMarker(ctx, camX, camY, time) {
  if (typeof objectiveWorldPos !== 'function') return;
  const wp = objectiveWorldPos(); if (!wp) return;
  const wpj = _isoProject(wp.x, wp.y, 58, camX, camY);
  let sx = wpj.x, sy = wpj.y;
  if (sx < 26 || sx > 454 || sy < 42 || sy > 224) {
    const ang = Math.atan2(wpj.y - 140, wpj.x - 240);
    sx = Math.max(24, Math.min(456, 240 + Math.cos(ang) * 194));
    sy = Math.max(40, Math.min(228, 140 + Math.sin(ang) * 98));
    ctx.save(); ctx.translate(Math.round(sx), Math.round(sy)); ctx.rotate(ang + Math.PI / 2);
    _poly(ctx, [[0, -11], [9, 5], [3, 3], [0, 7], [-3, 3], [-9, 5]], '#172038');
    _poly(ctx, [[0, -8], [6, 3], [2, 2], [0, 4], [-2, 2], [-6, 3]], '#f0c672');
    _px(ctx, -1, -3, 2, 3, '#fff3be');
    ctx.restore();
    return;
  }
  const bob = Math.sin(time * 3) * 3;
  ctx.save(); ctx.translate(Math.round(sx), Math.round(sy + bob));
  _poly(ctx, [[0, -15], [10, -4], [0, 8], [-10, -4]], '#172038');
  _poly(ctx, [[0, -12], [7, -4], [0, 5], [-7, -4]], '#f0c672');
  _poly(ctx, [[0, -9], [4, -4], [0, 1], [-4, -4]], '#fff5c8');
  _px(ctx, -1, -5, 2, 4, '#a36b3e'); _px(ctx, -1, 0, 2, 2, '#a36b3e');
  _line(ctx, 0, 9, 0, 16, '#f0c672', 1); _px(ctx, -3, 15, 7, 1, '#f0c672'); _px(ctx, -1, 18, 3, 2, '#f0c672');
  ctx.restore();
}
function _isoHudGradient(ctx) {
  const tg = ctx.createLinearGradient(0, 0, 0, 60);
  tg.addColorStop(0, 'rgba(5,9,22,.42)'); tg.addColorStop(1, 'rgba(5,9,22,0)');
  ctx.fillStyle = tg; ctx.fillRect(0, 0, ISO_VIEW_W, 60);
  const bg = ctx.createLinearGradient(0, 212, 0, 270);
  bg.addColorStop(0, 'rgba(5,9,22,0)'); bg.addColorStop(1, 'rgba(5,9,22,.42)');
  ctx.fillStyle = bg; ctx.fillRect(0, 212, ISO_VIEW_W, 58);
}

/* ============================================================
 * 相机与整体渲染入口
 * ============================================================ */
function _isoTitleCamera(sc, time) {
  const fx = 16.35 * 32, fy = 11.85 * 32;
  return {
    x: (fx - fy) * ISO_UX - 366 + Math.sin(time * .09) * 7,
    y: (fx + fy) * ISO_UY - 140 + Math.cos(time * .07) * 3
  };
}
function _isoBattleCamera(sc, time) {
  const f = { 1: [16.8, 11.7], 2: [23.8, 8.7], 3: [19.2, 10.4], 4: [16.3, 8.0] }[sc.ch] || [16, 11];
  const wx = f[0] * 32, wy = f[1] * 32;
  return {
    x: (wx - wy) * ISO_UX - 240 + Math.sin(time * .1) * 6,
    y: (wx + wy) * ISO_UY - 136 + Math.cos(time * .13) * 3
  };
}
function _isoWorldCamera(sc, time) {
  const p = world.player, def = sc.def;
  const px = (p.x - p.y) * ISO_UX, py = (p.x + p.y) * ISO_UY;
  const minX = -def.h * 32 * ISO_UX, maxX = def.w * 32 * ISO_UX;
  const maxY = (def.w + def.h) * 32 * ISO_UY;
  const tx = Math.max(minX - 20, Math.min(maxX - ISO_VIEW_W + 20, px - 240));
  const ty = Math.max(-18, Math.min(maxY - ISO_VIEW_H + 18, py - 144));
  const dt = Math.min(.05, Math.max(0, time - (_isoCam.lastTime || 0)));
  _isoCam.lastTime = time;
  const jump = Math.hypot(tx - _isoCam.x, ty - _isoCam.y);
  if (!_isoCam.init || _isoCam.chapter !== sc.ch || jump > 190) {
    _isoCam.x = tx; _isoCam.y = ty; _isoCam.init = true; _isoCam.chapter = sc.ch;
  } else {
    const k = 1 - Math.exp(-dt * 8.5);
    _isoCam.x += (tx - _isoCam.x) * k;
    _isoCam.y += (ty - _isoCam.y) * k;
  }
  return { x: _isoCam.x, y: _isoCam.y };
}
function _isoRenderChapter(ctx, ch, time, opts) {
  opts = opts || {};
  const sc = _isoScenery(ch);
  const cam = opts.mode === 'world' ? _isoWorldCamera(sc, time)
    : opts.mode === 'title' ? _isoTitleCamera(sc, time) : _isoBattleCamera(sc, time);
  ctx.save();
  ctx.setTransform(ISO_SCALE, 0, 0, ISO_SCALE, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(_isoSky(sc.theme), 0, 0, ISO_VIEW_W, ISO_VIEW_H);
  _isoBlitGround(ctx, _isoBuildGround(ch), cam.x, cam.y);
  _isoDrawWater(ctx, sc, cam.x, cam.y, time);
  const items = _isoGather(sc, time, opts);
  items.sort((a, b) => a.sort - b.sort);
  for (const it of items) _isoDrawItem(ctx, it, sc, time, cam.x, cam.y, opts);
  _isoLights(ctx, sc, cam.x, cam.y, time, opts);
  _isoAmbient(ctx, sc.theme, time);
  if (opts.mode === 'world') {
    _isoObjectiveMarker(ctx, cam.x, cam.y, time);
    _isoHudGradient(ctx);
  }
  ctx.restore();
}
function drawVoxelWorld(ctx, time) {
  if (!state) return;
  _isoRenderChapter(ctx, state.chapter, time, {
    mode: 'world', state, animate: typeof mode === 'string' && mode === 'world'
  });
}
function drawVoxelTitle(ctx, time) {
  _isoRenderChapter(ctx, 1, time, { mode: 'title', state: null });
}
function drawVoxelBattle(ctx, chapter, time) {
  _isoRenderChapter(ctx, MAP_DEFS[chapter] ? chapter : 1, time, { mode: 'battle', state: null });
}
