/* ============================================================
 * 未竟之页 · UNWRITTEN — 像素美术生成器
 * 所有画面均由代码在本地绘制，不依赖外部图片或字体。
 * ============================================================ */

/* ---------------- 基础绘制工具 ---------------- */
function _mc(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  return c;
}
function _px(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }
function _ell(c, cx, cy, rx, ry, col) {
  c.fillStyle = col;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const t = 1 - Math.pow((y + 0.5 - cy) / ry, 2);
    if (t <= 0) continue;
    const half = Math.sqrt(t) * rx;
    const x0 = Math.ceil(cx - half - 0.5), x1 = Math.floor(cx + half - 0.5);
    if (x1 >= x0) c.fillRect(x0, y, x1 - x0 + 1, 1);
  }
}
function _ellRing(c, cx, cy, rx, ry, col, thick = 1) {
  c.fillStyle = col;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const d = Math.pow((x + 0.5 - cx) / rx, 2) + Math.pow((y + 0.5 - cy) / ry, 2);
      if (d <= 1 && d >= Math.pow(1 - thick / Math.max(rx, ry), 2)) c.fillRect(x, y, 1, 1);
    }
  }
}
function _line(c, x0, y0, x1, y1, col, thick = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  c.fillStyle = col;
  for (let guard = 0; guard < 300; guard++) {
    c.fillRect(x0 - (thick > 1 ? 1 : 0), y0 - (thick > 1 ? 1 : 0), thick, thick);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
function _poly(c, pts, col) {
  c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fill();
}
function _outline(src, color = '#141426') {
  const w = src.width, h = src.height;
  const dst = _mc(w + 2, h + 2), sctx = src.getContext('2d'), dctx = dst.getContext('2d');
  const data = sctx.getImageData(0, 0, w, h).data;
  const d = dctx.createImageData(w + 2, h + 2);
  const [r, g, b] = [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 24;
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    const di = ((y + 1) * (w + 2) + (x + 1)) * 4;
    if (solid(x, y)) {
      const si = (y * w + x) * 4;
      d.data[di] = data[si]; d.data[di + 1] = data[si + 1]; d.data[di + 2] = data[si + 2]; d.data[di + 3] = data[si + 3];
    } else if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
      d.data[di] = r; d.data[di + 1] = g; d.data[di + 2] = b; d.data[di + 3] = 255;
    }
  }
  dctx.putImageData(d, 0, 0);
  return dst;
}
const _imgUrlCache = new Map();
function _url(canvas, key) {
  if (key && _imgUrlCache.has(key)) return _imgUrlCache.get(key);
  const u = canvas.toDataURL('image/png');
  if (key) _imgUrlCache.set(key, u);
  return u;
}
function _shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

/* ============================================================
 * 人物立绘生成（立绘 / 行走图共用）
 * ============================================================ */
const ART_DEFS = {
  you: {
    skin: '#efc39d', skinShade: '#c18c74', hair: '#27324f', hairHi: '#48608e', hairStyle: 'short', eye: '#29304a',
    top: '#297a79', topShade: '#1c4d5d', trim: '#efcf86', cape: '#183d58', pants: '#2d3d56', boots: '#5b453e',
    accent: '#e9be6b', scarf: '#f3deb5', weapon: 'brush', belt: '#6a4e3d'
  },
  milo: {
    skin: '#f0c8a4', skinShade: '#c59278', hair: '#b7dfb3', hairHi: '#e5f6ce', hairStyle: 'hood', hood: '#3b8a73', eye: '#2b3d4b',
    top: '#397c69', topShade: '#285749', trim: '#e7c779', cape: '#1e504e', pants: '#394c58', boots: '#705143',
    accent: '#8be1b6', scarf: '#e7d39d', weapon: 'orb', glasses: true
  },
  ron: {
    skin: '#dca77e', skinShade: '#ae745e', hair: '#9b6547', hairHi: '#c69268', hairStyle: 'short', eye: '#342c36',
    top: '#7b8992', topShade: '#4b565f', trim: '#e4ad64', cape: '#7a4b3c', pants: '#44424a', boots: '#3b363d',
    accent: '#e88457', scarf: '#e28352', weapon: 'shield', beard: '#bab2a3', helm: '#8f9ca4', helmHi: '#c9d2cc', helmDark: '#58616a', helmPlume: '#d7684d', armor: true
  },
  eve: {
    skin: '#f1c7a0', skinShade: '#c38e77', hair: '#e6c781', hairHi: '#fff0b8', hairStyle: 'long', eye: '#31536c',
    top: '#4c8aa7', topShade: '#2f5d7d', trim: '#f3dfb0', cape: '#28567a', pants: '#3d5771', boots: '#64524c',
    accent: '#f4d37d', scarf: '#f3e5bf', weapon: 'lantern', robe: true
  },
  flo: {
    skin: '#efc29d', skinShade: '#bf8b74', hair: '#c6d9e0', hairHi: '#eef7f4', hairStyle: 'pony', eye: '#214c63',
    top: '#274f73', topShade: '#18354f', trim: '#7dced7', cape: '#1d3851', pants: '#2d3e55', boots: '#4c454d',
    accent: '#87d2dd', scarf: '#83b9c5', weapon: 'bow'
  },
  xian: {
    skin: '#f0c39e', skinShade: '#c08a74', hair: '#b84c43', hairHi: '#ee7e59', hairStyle: 'short', eye: '#3f2739', ears: true,
    top: '#8e3441', topShade: '#5e2737', trim: '#f0c675', cape: '#392a3d', pants: '#3e2f3f', boots: '#4c3335',
    accent: '#f1c87c', scarf: '#e9cd99', tail: true, weapon: 'katana'
  },
  zhen: {
    skin: '#e9b78f', skinShade: '#ba856e', hair: '#79543e', hairHi: '#b48258', hairStyle: 'bun', eye: '#34423a',
    top: '#477b5d', topShade: '#2f5748', trim: '#dfc680', cape: '#234f43', pants: '#3f4d45', boots: '#5c443b',
    accent: '#a5cd75', scarf: '#e3d1a0', weapon: 'staff', robe: true
  },
  noa: {
    skin: '#efc7a6', skinShade: '#bf907c', hair: '#d8d2f0', hairHi: '#f5f0ff', hairStyle: 'hood', hood: '#655a9b', eye: '#3c3b64',
    top: '#514a82', topShade: '#35315b', trim: '#e7c982', cape: '#2c2d56', pants: '#373657', boots: '#4c3e59',
    accent: '#d6bdf2', scarf: '#e8d6a2', weapon: 'orb'
  },
  selene: {
    skin: '#f2c6a1', skinShade: '#c49179', hair: '#ead28f', hairHi: '#fff0ba', hairStyle: 'long', eye: '#5f5b65',
    top: '#cdd0cf', topShade: '#8e979e', trim: '#edc665', cape: '#e9e0c8', capeShade: '#b7ac92', pants: '#87929e', boots: '#b4b6af',
    accent: '#f4d477', scarf: '#f2c663', weapon: 'shield', halo: true, helmWings: true, armor: true,
    helm: '#d7d8d3', helmHi: '#fff7df', helmDark: '#91948f'
  },
  artis: {
    skin: '#edcdbb', skinShade: '#bc9b92', hair: '#d8d1dd', hairHi: '#fff6f7', hairStyle: 'long', hatWitch: true, hat: '#3c2d59', eye: '#704b7f',
    top: '#4a335f', topShade: '#2e2442', trim: '#edc573', cape: '#28243f', pants: '#3b2d4b', boots: '#4b3746',
    accent: '#e8b471', scarf: '#d2b392', weapon: 'hourglass', robe: true
  },
  hale: {
    skin: '#b87d5b', skinShade: '#864e40', hair: '#bd4434', hairHi: '#f18b52', hairStyle: 'spiky', eye: '#422b33',
    top: '#47333c', topShade: '#2e242e', trim: '#e3a461', cape: '#83423a', capeShade: '#422d32', pants: '#40393b', boots: '#4a3535',
    accent: '#f6b466', scarf: '#c3533d', weapon: 'greatsword', featherMantle: true
  },
  npc_azhu: {
    skin: '#e6b995', skinShade: '#b98a76', hair: '#c8c6c5', hairHi: '#f0efea', hairStyle: 'bun', eye: '#4d3b47',
    top: '#7d4c58', topShade: '#533745', trim: '#e4b470', cape: '#a25a4a', pants: '#503e4c', boots: '#46373e',
    accent: '#f1cc85', scarf: '#edcf94', weapon: 'lantern', robe: true, glasses: true
  },
  npc_ali: {
    skin: '#eec19c', skinShade: '#bf8f77', hair: '#7d5340', hairHi: '#b18456', hairStyle: 'short', eye: '#3b303b',
    top: '#aa6d3e', topShade: '#74482d', trim: '#ebc575', cape: '#384f61', pants: '#3e4652', boots: '#5a4237',
    accent: '#f4c76e', scarf: '#d9895e', weapon: 'lantern', cap: '#a65e35'
  },
  npc_wend: {
    skin: '#d6a27d', skinShade: '#aa7b64', hair: '#b7b0a2', hairHi: '#e3dfd1', hairStyle: 'short', eye: '#3f3c39',
    top: '#706448', topShade: '#4d4738', trim: '#d8b574', cape: '#8c7447', pants: '#4d473a', boots: '#514034',
    accent: '#e5c981', scarf: '#d5ab5b', weapon: 'staff', beard: '#d6d0c3', strawHat: true
  },
  npc_lizi: {
    skin: '#f0c29d', skinShade: '#c08e77', hair: '#725445', hairHi: '#a47b5e', hairStyle: 'twinbun', eye: '#453539',
    top: '#bd6e66', topShade: '#81474e', trim: '#f0d18b', cape: '#3e6573', pants: '#435467', boots: '#5a423c',
    accent: '#f4d185', scarf: '#f2dfb9', weapon: 'chime', robe: true
  },
  npc_atika: {
    skin: '#ecc3a1', skinShade: '#be917c', hair: '#3e6c72', hairHi: '#7bb1a8', hairStyle: 'long', eye: '#304751',
    top: '#e1d1ab', topShade: '#ad9b80', trim: '#c5945e', cape: '#6a4b3d', pants: '#3c4450', boots: '#4d3b37',
    accent: '#e4b86a', scarf: '#2f686d', weapon: 'book', glasses: true, vest: '#6b4a3a'
  },
  npc_zhuzhu: {
    skin: '#f0c09a', skinShade: '#c08d75', hair: '#dd7a45', hairHi: '#ffc071', hairStyle: 'spiky', eye: '#4b333e',
    top: '#8e3e4e', topShade: '#5e2e42', trim: '#efca7c', cape: '#45334e', pants: '#3e3b50', boots: '#584138',
    accent: '#f7c66c', scarf: '#e4a768', weapon: 'lantern'
  },
  npc_yilan: {
    skin: '#e9c5af', skinShade: '#b99a90', hair: '#b9c8e2', hairHi: '#eef3ff', hairStyle: 'long', eye: '#6f80ad',
    top: '#2e385b', topShade: '#1b213b', trim: '#d4b474', cape: '#161d36', pants: '#252c45', boots: '#3e3e53',
    accent: '#e5bd75', scarf: '#a73e48', weapon: 'quill', armor: true
  }
};

const _figFrameCache = new Map();
function _getFigureFrame(artId, facing, frame) {
  const key = `${artId}|${facing}|${frame}`;
  if (_figFrameCache.has(key)) return _figFrameCache.get(key);
  const src = _mc(26, 38);
  _drawFigure(src.getContext('2d'), ART_DEFS[artId], facing, frame);
  const out = _outline(src, '#141426');
  _figFrameCache.set(key, out);
  return out;
}
function _getFigureSheet(artId) {
  const key = `sheet|${artId}`;
  if (_figFrameCache.has(key)) return _figFrameCache.get(key);
  const sheet = { down: [], up: [], side: [] };
  for (const f of ['down', 'up', 'side']) for (let i = 0; i < 3; i++) sheet[f].push(_getFigureFrame(artId, f, i));
  _figFrameCache.set(key, sheet);
  return sheet;
}

function _drawFigure(c, cfg, facing, frame) {
  const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
  const side = facing === 'side', up = facing === 'up';
  const step = frame === 1 ? -1 : frame === 2 ? 1 : 0;
  const hs = cfg.hairStyle || 'short';
  const hair = cfg.hair, hairHi = cfg.hairHi || _shade(hair, .28), hairLo = _shade(hair, -.25);
  const top = cfg.top, topLo = cfg.topShade || _shade(top, -.28), topHi = _shade(top, .18);
  const trim = cfg.trim || '#ecc878', skin = cfg.skin, skinLo = cfg.skinShade || _shade(skin, -.25);
  const cape = cfg.cape || topLo, pants = cfg.pants || '#34384c', boots = cfg.boots || '#51413f';
  const eye = cfg.eye || '#25263b', accent = cfg.accent || trim;
  const expr = cfg.expression || 'gentle';
  const bodyX = side ? 10 : 8, bodyW = side ? 9 : 10, bodyY = 20;

  /* 尾巴（绯弦） */
  if (cfg.tail) {
    const tx = side ? 3 : 4, ty = 25;
    _ell(c, tx + 4, ty + 5, 5, 5, hair);
    _ell(c, tx + 2, ty + 3, 3, 4, _shade(hair, .08));
    R(tx + 2, ty + 1, 3, 3, '#f4dfba'); R(tx + 1, ty + 2, 2, 2, '#f9ead0');
    R(tx + 5, ty + 8, 2, 2, hairLo);
  }
  /* 光环（瑟兰） */
  if (cfg.halo) {
    _ellRing(c, 13, 7, 9, 3.3, '#f8d87f', 1);
    R(3, 4, 1, 1, '#fff1b2'); R(22, 4, 1, 1, '#fff1b2');
  }
  /* 披风（在身体后面） */
  if (cape && !up) {
    if (side) {
      _poly(c, [[10, 20], [8, 34], [15, 34], [16, 24]], cape);
      R(8, 32, 6, 2, _shade(cape, -.2));
    } else {
      _poly(c, [[8, 20], [5, 33], [10, 32], [13, 30], [17, 32], [21, 33], [18, 20]], cape);
      if (cfg.capeShade) R(16, 24, 4, 8, cfg.capeShade);
      R(6, 31, 4, 2, _shade(cape, -.22)); R(17, 31, 4, 2, _shade(cape, -.22));
    }
  }
  /* 背后的巨剑 */
  if (cfg.weapon === 'greatsword' && (up || side)) {
    _line(c, side ? 8 : 9, 12, side ? 9 : 20, 32, '#aeb8c3', 2);
    _line(c, side ? 9 : 10, 14, side ? 9 : 20, 31, '#687486', 1);
    R(side ? 7 : 18, 30, 4, 2, accent);
  }
  /* 腿与靴子 */
  if (side) {
    const a = step > 0 ? 1 : 0, b = step < 0 ? 1 : 0;
    R(11 - a, 29, 4, 5, pants); R(13 + b, 29, 4, 5, _shade(pants, -.2));
    R(10 - a, 33, 6, 3, boots); R(10 - a, 35, 7, 1, _shade(boots, -.25));
    R(14 + b, 33, 5, 3, _shade(boots, -.12)); R(14 + b, 35, 6, 1, _shade(boots, -.32));
    R(16 - a, 34, 1, 1, _shade(boots, .25));
  } else {
    const ly = step < 0 ? 1 : 0, ry = step > 0 ? 1 : 0;
    R(10, 29, 3, 5, pants); R(14, 29, 3, 5, _shade(pants, -.2));
    R(9, 33 + ly, 4, 3 - ly, boots); R(14, 33 + ry, 4, 3 - ry, _shade(boots, -.13));
    if (!up) { R(9, 33 + ly, 4, 1, _shade(boots, .25)); R(14, 33 + ry, 4, 1, _shade(boots, .12)); }
  }
  /* 长袍下摆 */
  if (cfg.robe) {
    if (side) {
      _poly(c, [[10, 25], [8, 34], [19, 34], [19, 25]], top);
      R(8, 32, 11, 2, trim); R(17, 26, 2, 7, topLo);
    } else {
      _poly(c, [[8, 25], [6, 34], [20, 34], [18, 25]], top);
      R(7, 32, 13, 2, trim); R(16, 26, 2, 6, topLo); R(13, 28, 1, 6, _shade(top, -.15));
      if (up) R(9, 26, 8, 6, topLo);
    }
  }
  /* 披风在背面时覆盖身体 */
  if (up) {
    if (side) {
      _poly(c, [[10, 19], [7, 34], [16, 34], [18, 22]], cape);
      R(8, 32, 7, 2, _shade(cape, -.22)); R(11, 23, 2, 8, _shade(cape, .14));
    } else {
      _poly(c, [[8, 19], [5, 34], [21, 34], [18, 19]], cape);
      R(12, 21, 3, 11, _shade(cape, .12)); R(6, 32, 5, 2, _shade(cape, -.22)); R(16, 32, 5, 2, _shade(cape, -.22));
      if (cfg.capeShade) R(16, 23, 3, 9, cfg.capeShade);
    }
  }
  /* 躯干 */
  if (!up) {
    R(bodyX, bodyY, bodyW, 9, top);
    R(bodyX, bodyY, 2, 9, _shade(top, .14));
    R(bodyX + bodyW - 2, bodyY, 2, 9, topLo);
    R(bodyX - 1, bodyY + 1, 2, 4, top); R(bodyX + bodyW - 1, bodyY + 1, 2, 4, topLo);
    // 衣领与胸口
    if (cfg.armor) {
      R(11, 21, 4, 1, cfg.helmHi || topHi); R(12, 22, 2, 4, trim);
      R(bodyX, 24, bodyW, 1, topLo);
    } else if (cfg.vest) {
      R(10, 21, 6, 6, cfg.vest); R(12, 21, 2, 6, top); R(10, 25, 6, 1, trim);
    } else if (!cfg.robe) {
      R(12, 21, 1, 5, trim); R(15, 22, 1, 1, trim); R(15, 24, 1, 1, trim);
    } else {
      R(12, 21, 2, 5, trim); R(15, 21, 1, 4, _shade(top, -.14));
    }
    R(bodyX + 1, 26, bodyW - 2, 2, cfg.belt || '#5d463d');
    R(12, 26, 2, 2, trim);
    // 手臂
    R(side ? 16 : 5, 21 + Math.max(0, -step), 3, 7, top);
    R(side ? 19 : 18, 21 + Math.max(0, step), 3, 7, topLo);
    R(side ? 17 : 5, 28, 2, 2, skin); R(side ? 20 : 19, 28, 2, 2, skin);
    R(side ? 17 : 5, 29, 2, 1, skinLo); R(side ? 20 : 19, 29, 2, 1, skinLo);
  } else {
    // 背面的衣领
    R(8, 19, 10, 2, _shade(top, .1));
  }

  /* 围巾 */
  if (cfg.scarf) {
    R(8, 18, 10, 3, cfg.scarf);
    R(9, 20, 8, 1, _shade(cfg.scarf, -.25));
    if (side) { R(10, 19, 10, 2, cfg.scarf); R(8, 21, 3, 5, cfg.scarf); R(8, 25, 2, 2, _shade(cfg.scarf, -.22)); }
    else if (!up) { R(17, 20, 2, 5, cfg.scarf); R(18, 24, 1, 2, _shade(cfg.scarf, -.22)); }
    else { R(9, 20, 3, 2, _shade(cfg.scarf, -.15)); }
  }

  /* 后发 */
  if (hs === 'long') {
    if (side) { R(8, 10, 7, 13, hair); R(8, 22, 5, 3, hairLo); }
    else { R(7, 10, 12, 13, hair); R(7, 21, 4, 4, hairLo); R(16, 20, 4, 5, _shade(hair, -.12)); }
  } else if (hs === 'pony' && !up) {
    _ell(c, side ? 8 : 21, 15, 3.2, 5.5, hair);
    R(side ? 6 : 21, 19, 3, 4, hairHi);
    R(side ? 7 : 20, 12, 2, 2, accent);
  } else if (hs === 'bun') {
    _ell(c, side ? 9 : 13, 6, 3.2, 2.8, hair);
    R(11, 4, 2, 1, hairHi); R(12, 7, 2, 1, hairLo);
  } else if (hs === 'twinbun') {
    _ell(c, 7, 10, 3, 3, hair); _ell(c, 19, 10, 3, 3, hair);
    R(6, 8, 2, 1, hairHi); R(18, 8, 2, 1, hairHi);
  }

  /* 头部 */
  const hx = side ? 11 : 9, hy = 10;
  if (side) {
    _ell(c, 15.5, 14, 5, 4.5, skin);
    R(12, 10, 7, 8, skin);
    R(12, 17, 6, 2, skinLo); R(20, 14, 2, 2, skin); R(19, 16, 1, 1, skinLo);
    R(12, 12, 1, 4, skinLo); // 耳朵
    R(14, 18, 3, 2, skinLo);
  } else {
    R(9, 10, 10, 8, skin);
    R(9, 10, 1, 1, 'transparent'); R(18, 10, 1, 1, 'transparent'); R(9, 17, 1, 1, 'transparent'); R(18, 17, 1, 1, 'transparent');
    R(8, 14, 1, 2, skin); R(19, 14, 1, 2, skin);
    R(10, 17, 8, 1, skinLo);
    R(9, 15, 1, 3, skinLo); R(18, 15, 1, 2, _shade(skin, -.12));
  }

  /* 前发 */
  if (hs === 'hood' && cfg.hood) {
    // 头巾的帽檐先画
  } else if (cfg.helm) {
    // 头盔稍后和帽子一起画
  } else {
    if (side) {
      R(10, 8, 9, 4, hair); R(9, 10, 4, 7, hair); R(12, 8, 4, 2, hairHi); R(10, 13, 2, 3, hairLo);
      R(16, 10, 3, 2, hair);
    } else {
      R(8, 8, 10, 4, hair); R(8, 11, 3, 2, hair); R(17, 11, 2, 3, hair);
      R(10, 9, 4, 2, hairHi); R(8, 13, 2, 4, hairLo); R(18, 12, 1, 4, hairLo);
      if (hs === 'spiky') {
        R(7, 6, 3, 3, hair); R(12, 5, 3, 3, hair); R(17, 6, 3, 3, hair); R(10, 8, 2, 2, hairHi);
      }
      if (up) R(9, 10, 8, 3, hairLo);
    }
  }
  /* 狐耳 */
  if (cfg.ears) {
    _poly(c, [[7, 10], [8, 3], [12, 8]], hair); _poly(c, [[17, 8], [20, 3], [21, 11]], hair);
    R(9, 6, 1, 2, '#f4ccb0'); R(19, 6, 1, 2, '#f4ccb0');
    R(8, 3, 1, 1, hairHi); R(19, 3, 1, 1, hairHi);
  }

  /* 脸部 */
  if (!up) {
    if (side) {
      R(17, 14, 2, 2, eye); R(18, 14, 1, 1, '#fff7e2');
      if (expr === 'bright') {
        R(17, 15, 1, 1, '#fff3d7'); R(16, 16, 3, 1, '#e6a297');
        R(18, 17, 3, 1, '#9e6061'); R(19, 16, 1, 1, '#9e6061');
      } else if (expr === 'calm') {
        R(16, 12, 3, 1, hairLo); R(18, 17, 1, 1, '#9e6061');
      } else if (expr === 'sharp') {
        R(16, 12, 1, 1, hairLo); R(17, 11, 3, 1, hairLo); R(18, 17, 2, 1, '#9e6061');
      } else {
        R(16, 16, 3, 1, '#e6a297'); R(18, 17, 2, 1, '#9e6061');
      }
    } else {
      R(11, 14, 2, 2, eye); R(16, 14, 2, 2, eye);
      R(11, 14, 1, 1, '#fff8e8'); R(16, 14, 1, 1, '#fff8e8');
      if (expr === 'bright') {
        R(11, 15, 1, 1, '#fff1d2'); R(16, 15, 1, 1, '#fff1d2');
        R(12, 16, 1, 1, '#e9a89a'); R(16, 16, 1, 1, '#e9a89a');
        R(11, 16, 1, 1, '#9e6061'); R(12, 17, 4, 1, '#9e6061'); R(16, 16, 1, 1, '#9e6061');
      } else if (expr === 'calm') {
        R(11, 12, 2, 1, hairLo); R(16, 12, 2, 1, hairLo);
        R(13, 17, 2, 1, '#9e6061');
      } else if (expr === 'sharp') {
        R(10, 12, 2, 1, hairLo); R(12, 11, 1, 1, hairLo);
        R(16, 11, 1, 1, hairLo); R(17, 12, 2, 1, hairLo);
        R(13, 17, 2, 1, '#9e6061');
      } else {
        R(12, 16, 1, 1, '#e9a89a'); R(16, 16, 1, 1, '#e9a89a');
        R(13, 17, 2, 1, '#9e6061');
      }
    }
  }

  /* 面纹 */
  if (cfg.faceMark && cfg.faceMark !== 'none' && !up) {
    const mark = cfg.faceMark, mk = _shade(skin, -.32);
    if (side) {
      if (mark === 'freckles') { R(17, 16, 1, 1, mk); R(19, 17, 1, 1, mk); R(16, 15, 1, 1, mk); }
      else if (mark === 'starmark') { R(18, 15, 1, 1, accent); R(17, 16, 1, 1, accent); R(19, 16, 1, 1, accent); R(18, 17, 1, 1, accent); }
      else if (mark === 'mole') R(17, 16, 1, 1, '#5a403b');
    } else {
      if (mark === 'freckles') {
        R(10, 16, 1, 1, mk); R(14, 16, 1, 1, mk); R(18, 16, 1, 1, mk); R(12, 15, 1, 1, mk); R(16, 15, 1, 1, mk);
      } else if (mark === 'starmark') {
        R(15, 15, 1, 1, accent); R(14, 16, 1, 1, accent); R(16, 16, 1, 1, accent); R(15, 17, 1, 1, accent);
      } else if (mark === 'mole') {
        R(16, 16, 1, 1, '#5a403b');
      }
    }
  }

  /* 胡须 */
  if (cfg.beard) {
    if (side) { R(15, 17, 5, 3, cfg.beard); R(16, 19, 3, 2, cfg.beard); R(17, 18, 2, 1, '#8d7465'); }
    else if (!up) {
      R(10, 17, 8, 2, cfg.beard); R(11, 19, 6, 2, cfg.beard); R(12, 21, 4, 1, _shade(cfg.beard, -.15));
      R(12, 17, 4, 1, '#9e6d64');
    }
  }
  /* 眼镜 */
  if (cfg.glasses && !up) {
    const gc = cfg.glassesColor || '#e8c882';
    if (side) { R(16, 13, 4, 1, gc); R(16, 16, 4, 1, gc); R(16, 13, 1, 4, gc); R(19, 13, 1, 4, gc); }
    else {
      R(10, 13, 4, 1, gc); R(10, 16, 4, 1, gc); R(10, 13, 1, 4, gc); R(13, 13, 1, 4, gc);
      R(15, 13, 4, 1, gc); R(15, 16, 4, 1, gc); R(15, 13, 1, 4, gc); R(18, 13, 1, 4, gc);
      R(14, 14, 1, 1, gc);
    }
  }

  /* 头饰 */
  if (hs === 'hood' && cfg.hood) {
    const hood = cfg.hood, hhi = _shade(hood, .2), hlo = _shade(hood, -.25);
    if (side) {
      _ell(c, 12, 12, 6, 6.5, hood); R(6, 13, 4, 6, hood); R(8, 8, 5, 2, hhi); R(7, 15, 2, 5, hlo);
      R(13, 9, 5, 2, hood); R(9, 18, 3, 2, hlo);
    } else {
      _ell(c, 13, 12, 7, 6.5, hood);
      R(8, 7, 10, 2, hood); R(9, 6, 5, 2, hhi);
      if (up) { R(9, 10, 8, 6, hood); R(9, 12, 8, 2, hlo); R(8, 18, 10, 2, hood); }
      else { R(7, 11, 3, 7, hood); R(17, 11, 3, 7, hlo); R(9, 8, 3, 2, hhi); R(8, 13, 2, 4, hlo); }
    }
  }
  if (cfg.helm) {
    const hm = cfg.helm, hhi = cfg.helmHi || _shade(hm, .35), hlo = cfg.helmDark || _shade(hm, -.28);
    if (side) {
      R(9, 7, 11, 5, hm); R(10, 6, 7, 2, hm); R(10, 7, 4, 1, hhi); R(10, 11, 3, 5, hm); R(18, 11, 2, 2, hlo);
      R(12, 12, 8, 1, trim); R(20, 13, 1, 2, hm);
    } else {
      R(8, 6, 10, 5, hm); R(9, 5, 8, 2, hm); R(10, 6, 4, 2, hhi); R(18, 7, 1, 4, hlo);
      R(8, 11, 10, 1, trim); R(8, 12, 2, 3, hm); R(18, 12, 2, 3, hlo); R(13, 12, 1, 3, hhi);
      if (up) { R(9, 11, 8, 2, hlo); R(8, 13, 10, 2, hm); }
    }
    if (cfg.helmPlume) {
      _poly(c, [[12, 6], [11, 2], [15, 4], [16, 7]], cfg.helmPlume);
      R(12, 3, 2, 2, _shade(cfg.helmPlume, .25));
    }
    if (cfg.helmWings) {
      _poly(c, side ? [[9, 11], [3, 6], [5, 10], [3, 12], [9, 13]] : [[8, 11], [3, 6], [5, 10], [4, 12], [8, 13]], trim);
      _poly(c, side ? [[19, 11], [25, 6], [23, 10], [25, 12], [19, 13]] : [[18, 11], [23, 6], [21, 10], [22, 12], [18, 13]], trim);
      R(side ? 4 : 4, 8, 2, 1, '#fff0b4'); R(side ? 22 : 20, 8, 2, 1, '#fff0b4');
    }
  }
  if (cfg.hatWitch) {
    const hat = cfg.hat || '#3c2d59';
    _poly(c, [[2, 11], [23, 11], [25, 13], [1, 13]], hat);
    _poly(c, [[10, 11], [12, 5], [14, 2], [17, 6], [18, 11]], hat);
    _poly(c, [[11, 10], [13, 5], [14, 3], [15, 7]], _shade(hat, .2));
    R(9, 10, 10, 2, cfg.hatBand || trim); R(18, 8, 2, 3, _shade(hat, .2));
    R(15, 7, 1, 3, accent); R(6, 11, 2, 1, _shade(hat, .25));
  }
  if (cfg.strawHat) {
    R(3, 9, 21, 2, '#c59a58'); R(5, 8, 17, 2, '#dfb874'); R(8, 4, 11, 5, '#d4ad6a');
    R(9, 4, 5, 1, '#f0d28e'); R(8, 7, 11, 2, cfg.scarf || '#cc6d50'); R(15, 5, 3, 2, '#b68a4f');
  }
  if (cfg.cap) {
    R(8, 7, 11, 4, cfg.cap); R(9, 6, 7, 2, _shade(cfg.cap, .18)); R(18, 10, 4, 1, cfg.cap);
    R(8, 10, 10, 1, _shade(cfg.cap, -.25));
  }
  if (cfg.starPin) {
    const sx = side ? 7 : 17, sy = side ? 7 : 8;
    R(sx, sy - 1, 1, 4, accent); R(sx - 2, sy + 1, 5, 1, accent);
    R(sx, sy + 1, 1, 1, '#fff4cf'); R(sx - 1, sy + 1, 1, 1, _shade(accent, .3));
  }

  /* 手持武器 / 道具（正面与侧面） */
  if (!up) _drawWeapon(c, cfg, facing, step, 'front');
  else if (cfg.weapon === 'shield') {
    R(19, 21, 3, 7, trim); R(20, 22, 2, 5, topLo); R(20, 24, 1, 1, accent);
  }
}

function _drawWeapon(c, cfg, facing, step, layer) {
  const side = facing === 'side', w = cfg.weapon, accent = cfg.accent || cfg.trim;
  const R = (x, y, ww, hh, col) => _px(c, x, y, ww, hh, col);
  const px = side ? 21 : 21;
  if (w === 'brush') {
    R(px, 11, 2, 20, '#8d6948'); R(px, 11, 1, 19, '#d8ad6f'); R(px + 1, 28, 1, 3, '#4b3b39');
    R(px - 1, 6, 5, 5, '#27485e'); R(px, 4, 3, 4, '#4f9ca2'); R(px + 1, 3, 2, 2, '#90e0ce'); R(px + 2, 7, 1, 3, accent);
    R(px - 1, 10, 4, 1, accent); R(px - 2, 5, 1, 1, '#fff2b3');
  } else if (w === 'orb') {
    const ox = side ? 22 : 22, oy = 19 + Math.min(0, step);
    _ell(c, ox + 0.5, oy + 0.5, 3, 3, _shade(accent, -.25));
    _ell(c, ox + 0.5, oy + 0.5, 2.2, 2.2, accent);
    R(ox - 1, oy - 2, 2, 1, '#fffbe6'); R(ox - 1, oy - 1, 1, 1, '#fffbe6');
    R(ox + 3, oy - 4, 1, 1, '#f9e8a7'); R(ox - 4, oy + 2, 1, 1, '#f9e8a7'); R(ox + 1, oy + 4, 1, 1, _shade(accent, .3));
  } else if (w === 'lantern') {
    const lx = side ? 21 : 19, ly = side ? 15 : 15;
    R(px + 1, 17, 1, 15, '#62483d'); R(px + 1, 17, 2, 1, '#ba8c56');
    R(lx, 12, 4, 1, '#3b333d'); R(lx - 1, 13, 6, 1, accent); R(lx, 14, 4, 5, '#f3bd66');
    R(lx + 1, 15, 2, 3, '#fff0b0'); R(lx, 19, 4, 1, accent); R(lx + 1, 20, 2, 1, '#4b3b3f'); R(lx + 2, 13, 1, 6, '#d98f4c');
    R(lx + 1, 11, 2, 1, '#4b3b3f'); R(lx - 2, 16, 1, 1, '#ffe596'); R(lx + 5, 16, 1, 1, '#ffe596');
  } else if (w === 'shield') {
    // 盾牌（左手）
    const sx = side ? 16 : 2, sy = 20;
    R(sx + 1, sy, 5, 2, accent); R(sx, sy + 2, 7, 7, cfg.helm || '#9da7a5'); R(sx + 1, sy + 9, 5, 2, accent);
    R(sx + 2, sy + 11, 3, 1, accent);
    R(sx + 2, sy + 2, 3, 7, cfg.topShade || '#53616b'); R(sx + 3, sy + 4, 1, 4, accent); R(sx + 2, sy + 5, 3, 1, accent);
    R(sx + 1, sy + 3, 1, 5, '#eef1e3');
    // 剑（右手）
    R(px + 1, 11, 2, 15, '#d0d8de'); R(px + 2, 13, 1, 12, '#7c8b98'); R(px, 25, 4, 2, accent);
    R(px + 1, 27, 2, 4, '#56413e'); R(px + 1, 29, 2, 1, accent); R(px + 1, 9, 2, 2, '#f5f1dd');
  } else if (w === 'bow') {
    const bx = side ? 21 : 21;
    const pts = [[bx + 1, 11], [bx + 3, 14], [bx + 4, 18], [bx + 4, 22], [bx + 3, 26], [bx + 1, 29]];
    for (let i = 0; i < pts.length - 1; i++) _line(c, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], '#6c4c43', 2);
    _line(c, bx + 1, 12, bx + 1, 28, '#cde7e4', 1);
    R(bx + 1, 18, 2, 3, accent); _line(c, bx - 3, 21, bx + 1, 20, '#f5edcf', 1);
    R(bx + 2, 14, 1, 1, '#a8e6e3'); R(bx + 4, 18, 1, 2, accent); R(bx + 2, 26, 1, 1, '#a8e6e3');
  } else if (w === 'katana') {
    _line(c, 22, 12, 21, 29, '#e5ebec', 2); _line(c, 23, 14, 22, 27, '#9aa9b7', 1);
    R(20, 27, 4, 2, accent); R(21, 29, 2, 4, '#50383f'); R(21, 32, 2, 1, accent);
    R(21, 30, 1, 1, '#e9c779'); R(22, 10, 1, 2, '#ffffff');
  } else if (w === 'staff') {
    R(px, 9, 2, 22, '#795a42'); R(px, 9, 1, 22, '#b48b5e'); R(px + 1, 28, 1, 3, '#493b38');
    _ell(c, px - 1, 9, 3.5, 3, '#56876a'); _ell(c, px + 3, 7, 3, 2.5, '#76aa73');
    R(px - 2, 7, 3, 2, accent); R(px + 1, 4, 2, 3, '#b8dd83'); R(px + 3, 8, 2, 1, '#d1e5a1');
    R(px - 1, 12, 2, 2, accent);
  } else if (w === 'hourglass') {
    R(px, 10, 2, 21, '#332846'); R(px, 10, 1, 21, '#71558f'); R(px, 28, 3, 2, accent);
    R(px - 2, 4, 6, 1, accent); R(px - 2, 11, 6, 1, accent); R(px - 2, 4, 1, 8, accent); R(px + 3, 4, 1, 8, accent);
    _poly(c, [[px + 0.5, 5], [px + 2.5, 7], [px + 0.5, 9], [px - 1.5, 7]], '#b9e1e0');
    _poly(c, [[px - 1.5, 9], [px + 2.5, 9], [px + 0.5, 11]], accent);
    R(px - 3, 3, 1, 1, '#fff0b2'); R(px + 4, 12, 1, 1, accent);
  } else if (w === 'greatsword') {
    _poly(c, [[20, 29], [19, 13], [22, 7], [25, 14], [24, 29]], '#a9b4c0');
    _line(c, 22, 10, 22, 28, '#657487', 1); _line(c, 21, 14, 21, 27, '#eef0df', 1);
    R(18, 26, 9, 2, accent); R(20, 28, 4, 1, '#3d2e38'); R(21, 29, 2, 5, '#5a3b3d'); R(21, 32, 2, 1, accent);
    R(22, 5, 1, 3, '#f9d38a'); R(23, 8, 2, 1, '#e28150'); R(19, 18, 1, 2, '#e28150');
  } else if (w === 'quill') {
    R(px, 10, 2, 21, '#c9d5ec'); R(px, 10, 1, 20, '#7182aa');
    _poly(c, [[px - 1, 11], [px - 4, 6], [px, 3], [px + 4, 6], [px + 2, 12]], '#e9effa');
    R(px - 1, 6, 2, 6, '#72b9c4'); R(px, 2, 2, 2, '#ffffff'); R(px - 3, 7, 1, 2, '#bfd7e9');
    R(px - 1, 12, 3, 1, accent); R(px + 1, 29, 2, 2, accent);
  } else if (w === 'book') {
    const bx = side ? 20 : 20, by = 21;
    R(bx, by, 5, 6, '#2e686b'); R(bx, by, 1, 6, accent); R(bx + 1, by + 1, 4, 4, '#e8ddbf');
    R(bx + 2, by + 2, 2, 1, '#a49272'); R(bx + 2, by + 3, 2, 1, '#a49272'); R(bx + 4, by + 5, 1, 1, accent);
  } else if (w === 'chime') {
    const bx = side ? 22 : 21, by = 21;
    R(bx, by - 3, 1, 5, '#c7a762'); _ell(c, bx + 0.5, by + 4, 2.5, 3, '#e9c46f'); R(bx - 1, by + 2, 2, 1, '#fff0b2');
    R(bx, by + 7, 2, 1, '#9c6d49'); R(bx + 3, by + 3, 1, 1, '#fff2bd');
  }
}

/* 行走图绘制：facing 可为 down/up/left/right */
function drawFigureSprite(ctx, artId, cx, feetY, facing = 'down', frame = 0, scale = 2, shadow = true) {
  const sheet = _getFigureSheet(artId);
  const dir = facing === 'left' || facing === 'right' ? 'side' : facing === 'up' ? 'up' : 'down';
  const img = sheet[dir][Math.max(0, Math.min(2, frame))];
  if (shadow) {
    ctx.save(); ctx.fillStyle = 'rgba(8,11,24,.36)';
    ctx.beginPath(); ctx.ellipse(cx, feetY - 1.5, 15, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  const w = img.width * scale, h = img.height * scale;
  if (facing === 'left') {
    ctx.save(); ctx.translate(cx, 0); ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, feetY - 37 * scale, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(img, Math.round(cx - w / 2), Math.round(feetY - 37 * scale), w, h);
  }
}

/* ============================================================
 * 人物肖像与唤墨卡面
 * ============================================================ */
const ELEM_BG = {
  '焰': { top: '#392437', mid: '#793e46', low: '#d47b59', glow: '#ffd08a', cloud: '#4e2d3d', ink: '#281c32' },
  '潮': { top: '#10293f', mid: '#24556e', low: '#5a9cab', glow: '#c1eee2', cloud: '#1b405b', ink: '#0f1c32' },
  '森': { top: '#1a3638', mid: '#32604e', low: '#8b995e', glow: '#e5e29a', cloud: '#274c43', ink: '#142630' },
  '星': { top: '#1c2142', mid: '#423e6e', low: '#9a7b9f', glow: '#f7df9e', cloud: '#343560', ink: '#151832' }
};

function _bandGradient(c, x, y, w, h, colors) {
  const n = colors.length;
  for (let i = 0; i < h; i++) {
    const k = i / Math.max(1, h - 1) * (n - 1);
    const a = Math.floor(k), b = Math.min(n - 1, a + 1), t = k - a;
    _px(c, x, y + i, w, 1, t < 0.5 ? colors[a] : colors[b]);
  }
}
function _pixelArtBackdrop(c, w, h, element, motif, rare) {
  const p = ELEM_BG[element] || ELEM_BG['星'];
  _bandGradient(c, 0, 0, w, h, [p.top, p.top, p.mid, p.mid, p.low]);
  // 星点
  for (let i = 0; i < Math.floor(w * h / 90); i++) {
    const x = Math.floor(_hash(i, 3, 7) * w), y = Math.floor(_hash(i, 9, 4) * h * 0.72);
    _px(c, x, y, _hash(i, 5, 2) > 0.8 ? 2 : 1, 1, _hash(i, 1, 4) > 0.5 ? p.glow : '#e6e1ef');
  }
  // 巨大的月/日轮
  const cx = Math.floor(w * 0.5), cy = Math.floor(h * 0.31), r = Math.floor(Math.min(w, h) * 0.27);
  _ell(c, cx, cy, r + 2, r + 2, _shade(p.glow, -.25)); _ell(c, cx, cy, r, r, p.glow);
  _ell(c, cx - 2, cy - 2, r - 3, r - 3, _shade(p.glow, .25));
  _px(c, cx - Math.floor(r * .5), cy - 1, 2, 2, _shade(p.glow, -.10)); _px(c, cx + Math.floor(r * .35), cy + Math.floor(r * .35), 3, 2, _shade(p.glow, -.12));
  // 远山
  c.fillStyle = p.cloud;
  c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= w; x += 4) c.lineTo(x, h * 0.62 + Math.sin(x * 0.17 + 1) * h * 0.045 + Math.sin(x * 0.05) * h * 0.07);
  c.lineTo(w, h); c.closePath(); c.fill();
  if (rare >= 5) {
    // 高级卡面的金环与光芒
    _ellRing(c, cx, cy, r + 5, r + 5, '#f5d486', 1);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + 0.15;
      _px(c, cx + Math.cos(a) * (r + 8), cy + Math.sin(a) * (r + 8), 2, 2, '#f9e8b4');
    }
  }
  if (motif === 'flame') {
    for (let i = 0; i < 7; i++) {
      const fx = Math.floor(_hash(i, 8, 1) * w), fy = Math.floor(h * 0.58 + _hash(i, 2, 5) * h * 0.26);
      _poly(c, [[fx, fy + 5], [fx + 3, fy - 3], [fx + 4, fy + 2], [fx + 7, fy - 1], [fx + 8, fy + 6]], _shade(p.low, .18));
      _px(c, fx + 3, fy + 1, 2, 3, p.glow);
    }
  } else if (motif === 'wave') {
    for (let yy = Math.floor(h * 0.66); yy < h * 0.8; yy += 4) {
      for (let x = 0; x < w; x++) if (_hash(x >> 1, yy, 5) > 0.62) _px(c, x, yy + Math.round(Math.sin(x * 0.28) * 1.5), 1, 1, _shade(p.low, .3));
    }
    _ell(c, cx, h * 0.93, w * 0.6, h * 0.10, p.cloud);
  } else if (motif === 'forest') {
    for (let i = 0; i < 8; i++) {
      const tx = Math.floor(_hash(i, 6, 8) * w), th = 10 + _hash(i, 2, 9) * 10, ty = h * 0.7 + _hash(i, 4, 1) * h * 0.12;
      _poly(c, [[tx - 4, ty], [tx, ty - th], [tx + 4, ty]], _shade(p.cloud, -.05)); _px(c, tx - 1, ty, 2, 4, p.ink);
    }
  } else if (motif === 'star') {
    for (let i = 0; i < 3; i++) {
      const sx = Math.floor(w * (0.18 + i * 0.3)), sy = Math.floor(h * (0.16 + (i % 2) * 0.13));
      _px(c, sx, sy - 2, 1, 5, p.glow); _px(c, sx - 2, sy, 5, 1, p.glow); _px(c, sx, sy, 1, 1, '#ffffff');
    }
  }
  // 地面
  _ell(c, cx, h + 5, w * 0.68, h * 0.22, p.ink);
  _px(c, 0, h - 2, w, 2, _shade(p.ink, .08));
}

const _artCache = new Map();
function _makeHeroArtCanvas(artId, rare, element, motif) {
  const key = `art|${artId}|${rare}|${element}|${motif}`;
  if (_artCache.has(key)) return _artCache.get(key);
  const W = 84, H = 104;
  const c = _mc(W, H), x = c.getContext('2d');
  x.save(); x.scale(2, 2);
  _pixelArtBackdrop(x, W / 2, H / 2, element, motif, rare);
  x.restore();
  // 光点
  for (let i = 0; i < 9; i++) {
    const px = Math.floor(6 + _hash(i, 5, 2) * (W - 12)), py = Math.floor(8 + _hash(i, 2, 8) * (H - 22));
    _px(x, px, py, 2, 2, i % 3 === 0 ? '#fff5c9' : ELEM_BG[element].glow);
  }
  // 人物（2 倍像素尺寸，与 2 倍背景像素一致）
  const frame = _getFigureFrame(artId, 'side', 0);
  x.drawImage(frame, Math.round(W / 2 - frame.width * 2 / 2 + 2), H - 80, frame.width * 2, frame.height * 2);
  // 前景暗角
  x.fillStyle = 'rgba(9,11,25,.12)'; x.fillRect(0, H - 22, W, 22);
  const out = { canvas: c, url: _url(c) };
  _artCache.set(key, out);
  return out;
}

/* ============================================================
 * 唤墨 · 高清回声绘卷
 * 与探索场景共用新版体素角色，以高分辨率 Canvas 绘制卡面与立绘。
 * ============================================================ */
const _gachaArtCache = new Map();
const _gachaStandeeCache = new Map();

function _gachaRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
function _gachaGlowSet(rare) {
  if (rare >= 5) return { aura: '#ffe2a1', deep: '#d49a4b', white: '#fff9e9', alpha: .52 };
  if (rare === 4) return { aura: '#d7c1ff', deep: '#8967bf', white: '#f5edff', alpha: .42 };
  return { aura: '#b8e3ed', deep: '#5d95ad', white: '#effcff', alpha: .32 };
}
function _gachaSpark(x, cx, cy, r, color, alpha = 1, rot = 0) {
  x.save();
  x.translate(cx, cy); x.rotate(rot); x.globalAlpha *= alpha; x.fillStyle = color;
  x.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 ? r * .2 : r, a = i * Math.PI / 4 - Math.PI / 2;
    if (i === 0) x.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  x.closePath(); x.fill();
  x.restore();
}
function _gachaFlame(x, cx, cy, w, h, color, alpha = 1) {
  x.save(); x.globalAlpha *= alpha; x.fillStyle = color;
  x.beginPath();
  x.moveTo(cx, cy - h);
  x.bezierCurveTo(cx + w * .3, cy - h * .55, cx + w * .52, cy - h * .2, cx + w * .38, cy + h * .12);
  x.bezierCurveTo(cx + w * .25, cy + h * .5, cx - w * .2, cy + h * .48, cx - w * .4, cy + h * .14);
  x.bezierCurveTo(cx - w * .55, cy - h * .12, cx - w * .12, cy - h * .35, cx, cy - h);
  x.fill(); x.restore();
}
function _gachaMotif(x, W, H, p, motif, rare) {
  x.save();
  if (motif === 'flame') {
    _gachaFlame(x, W * .11, H * .7, W * .105, H * .23, p.low, .34);
    _gachaFlame(x, W * .89, H * .64, W * .085, H * .2, p.glow, .26);
    _gachaFlame(x, W * .19, H * .82, W * .06, H * .15, p.glow, .2);
    for (let i = 0; i < 13; i++) {
      const fx = _hash(i, 6, 3) * W, fy = H * (.28 + _hash(i, 4, 8) * .5);
      x.fillStyle = _gachaRgba(i % 2 ? p.glow : '#ffbd7d', .35 + _hash(i, 2, 1) * .5);
      x.beginPath(); x.arc(fx, fy, 1 + _hash(i, 5, 2) * 2.6, 0, Math.PI * 2); x.fill();
    }
  } else if (motif === 'wave') {
    for (let k = 0; k < 3; k++) {
      x.beginPath();
      const base = H * (.6 + k * .07);
      x.moveTo(-10, base);
      x.bezierCurveTo(W * .2, base - H * .05, W * .32, base + H * .06, W * .52, base);
      x.bezierCurveTo(W * .7, base - H * .045, W * .84, base + H * .045, W + 10, base - H * .01);
      x.strokeStyle = _gachaRgba(k === 1 ? p.glow : p.low, .16 + k * .05);
      x.lineWidth = 2.2 - k * .35; x.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const bx = _hash(i, 3, 9) * W, by = H * (.27 + _hash(i, 7, 2) * .4);
      x.strokeStyle = _gachaRgba(p.glow, .3 + _hash(i, 2, 6) * .35);
      x.lineWidth = 1.4;
      x.beginPath(); x.arc(bx, by, 3 + _hash(i, 6, 1) * 5, 0, Math.PI * 2); x.stroke();
    }
  } else if (motif === 'forest') {
    for (let i = 0; i < 10; i++) {
      const lx = _hash(i, 4, 2) * W, ly = H * (.27 + _hash(i, 9, 1) * .47);
      x.save(); x.translate(lx, ly); x.rotate(_hash(i, 7, 5) * Math.PI * 2);
      x.fillStyle = _gachaRgba(i % 3 ? p.low : p.glow, .24 + _hash(i, 3, 7) * .25);
      x.beginPath(); x.ellipse(0, 0, 12 + _hash(i, 2, 9) * 10, 4 + _hash(i, 1, 5) * 3, 0, 0, Math.PI * 2); x.fill();
      x.restore();
    }
    for (let i = 0; i < 5; i++) {
      const tx = i < 3 ? W * (.08 + i * .045) : W * (.9 - (i - 3) * .04), ty = H * .6;
      x.strokeStyle = _gachaRgba(p.glow, .26); x.lineWidth = 2;
      x.beginPath(); x.moveTo(tx, ty + H * .27); x.lineTo(tx, ty); x.stroke();
      x.fillStyle = _gachaRgba(p.cloud, .55);
      x.beginPath(); x.ellipse(tx, ty - 6, 22, 48, 0, 0, Math.PI * 2); x.fill();
    }
  } else {
    const nodes = [[.11, .24], [.22, .16], [.3, .29], [.83, .18], [.91, .29], [.77, .34]];
    x.strokeStyle = _gachaRgba(p.glow, .26); x.lineWidth = 1.1;
    x.beginPath();
    x.moveTo(nodes[0][0] * W, nodes[0][1] * H); x.lineTo(nodes[1][0] * W, nodes[1][1] * H); x.lineTo(nodes[2][0] * W, nodes[2][1] * H);
    x.moveTo(nodes[3][0] * W, nodes[3][1] * H); x.lineTo(nodes[4][0] * W, nodes[4][1] * H); x.lineTo(nodes[5][0] * W, nodes[5][1] * H);
    x.stroke();
    nodes.forEach(([u, v], i) => _gachaSpark(x, u * W, v * H, i % 2 ? 5 : 7, i % 2 ? p.glow : '#fff4d6', .82, .2));
  }
  // 四散的书页与星尘
  for (let i = 0; i < 9; i++) {
    const sx = W * (.08 + _hash(i, 2, 4) * .84), sy = H * (.22 + _hash(i, 7, 3) * .42);
    const sz = 3 + _hash(i, 5, 8) * 5;
    x.save(); x.translate(sx, sy); x.rotate(_hash(i, 4, 6) * 1.2 - .6 + (i % 2 ? .7 : -.6));
    x.fillStyle = _gachaRgba(p.glow, .25 + _hash(i, 1, 7) * .35);
    x.beginPath(); x.moveTo(-sz, 0); x.lineTo(0, -sz * .5); x.lineTo(sz, 0); x.lineTo(0, sz * .5); x.closePath(); x.fill();
    x.restore();
  }
  x.restore();
}
function _gachaStage(x, cx, cy, p, glow) {
  x.save();
  x.translate(cx, cy); x.scale(1, .27);
  const disc = x.createRadialGradient(0, 0, 0, 0, 0, 172);
  disc.addColorStop(0, _gachaRgba(glow.aura, glow.alpha * .8));
  disc.addColorStop(.55, _gachaRgba(glow.aura, glow.alpha * .25));
  disc.addColorStop(1, _gachaRgba(glow.aura, 0));
  x.fillStyle = disc; x.beginPath(); x.arc(0, 0, 172, 0, Math.PI * 2); x.fill();
  x.restore();
  x.save(); x.translate(cx, cy);
  const rings = [[148, 38, 2, .45], [158, 41, 1, .26], [119, 31, 1.2, .3], [92, 23, 1, .2]];
  rings.forEach(([rx, ry, lw, a], i) => {
    x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    x.lineWidth = lw; x.strokeStyle = _gachaRgba(i === 0 ? glow.white : glow.aura, a); x.stroke();
  });
  x.lineWidth = 1;
  for (let i = 0; i < 28; i++) {
    const a = i * Math.PI * 2 / 28, r = i % 2 ? 135 : 150;
    x.beginPath();
    x.moveTo(Math.cos(a) * (r - 5), Math.sin(a) * ((r - 5) * .26));
    x.lineTo(Math.cos(a) * (r + 5), Math.sin(a) * ((r + 5) * .26));
    x.strokeStyle = _gachaRgba(glow.aura, i % 2 ? .28 : .5); x.stroke();
  }
  x.restore();
}
function _drawGachaBackdrop(x, W, H, p, motif, rare, seed, glow) {
  const cx = W / 2, cy = H * .35;
  const bg = x.createLinearGradient(W * .12, 0, W * .84, H);
  bg.addColorStop(0, '#070b19'); bg.addColorStop(.28, p.top); bg.addColorStop(.66, p.mid); bg.addColorStop(1, '#060a17');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const halo = x.createRadialGradient(cx, cy, 8, cx, cy, W * .64);
  halo.addColorStop(0, _gachaRgba(p.glow, rare >= 5 ? .57 : .41));
  halo.addColorStop(.34, _gachaRgba(p.glow, .18));
  halo.addColorStop(1, _gachaRgba(p.glow, 0));
  x.fillStyle = halo; x.fillRect(0, 0, W, H);
  // 星海
  for (let i = 0; i < 150; i++) {
    const sx = _hash(i, 3, 7) * W, sy = _hash(i, 8, 5) * H * .8;
    const r = .55 + _hash(i, 5, 1) * 1.9;
    x.globalAlpha = .18 + _hash(i, 7, 4) * .72;
    x.fillStyle = i % 8 === 0 ? glow.white : i % 3 === 0 ? p.glow : '#e5e8ff';
    x.beginPath(); x.arc(sx, sy, r, 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 1;
  for (let i = 0; i < 7; i++) {
    const sx = W * (.12 + _hash(i, 6, 2) * .76), sy = H * (.09 + _hash(i, 4, 6) * .29);
    _gachaSpark(x, sx, sy, i % 3 === 0 ? 8 : 4, i % 2 ? p.glow : glow.white, .62, .15 * i);
  }
  // 旋转光束，被角色与前景遮住中段
  x.save(); x.translate(cx, cy + 6); x.rotate(seed);
  const ray = x.createLinearGradient(0, 24, 0, H * .92);
  ray.addColorStop(0, _gachaRgba(glow.aura, rare >= 5 ? .22 : .15));
  ray.addColorStop(.52, _gachaRgba(glow.aura, .055));
  ray.addColorStop(1, _gachaRgba(glow.aura, 0));
  x.fillStyle = ray;
  const count = rare >= 5 ? 28 : rare === 4 ? 22 : 18;
  for (let i = 0; i < count; i++) {
    x.save(); x.rotate(i * Math.PI * 2 / count);
    x.beginPath(); x.moveTo(0, 18); x.lineTo(-11, H * .94); x.lineTo(11, H * .94); x.closePath(); x.fill();
    x.restore();
  }
  x.restore();
  // 天球环与刻度
  x.save(); x.translate(cx, cy);
  const ringSpec = [[W * .32, 2, .33], [W * .345, 1, .24], [W * .255, 1.3, .17]];
  ringSpec.forEach(([r, lw, a], i) => {
    x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2);
    x.lineWidth = lw; x.strokeStyle = _gachaRgba(i === 1 ? glow.white : glow.aura, a); x.stroke();
  });
  for (let i = 0; i < 40; i++) {
    const a = i * Math.PI * 2 / 40, r1 = W * .345, r2 = r1 + (i % 4 === 0 ? 11 : 5);
    x.beginPath();
    x.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); x.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
    x.lineWidth = i % 4 === 0 ? 1.7 : 1; x.strokeStyle = _gachaRgba(glow.aura, i % 4 === 0 ? .48 : .26); x.stroke();
  }
  x.restore();
  _gachaMotif(x, W, H, p, motif, rare);
}
function _makeGachaArtCanvas(artId, rare, element, motif) {
  const key = `gacha-art|${artId}|${rare}|${element}|${motif}`;
  if (_gachaArtCache.has(key)) return _gachaArtCache.get(key);
  const W = 480, H = 600;
  const c = _mc(W, H), x = c.getContext('2d');
  x.imageSmoothingEnabled = true;
  const p = ELEM_BG[element] || ELEM_BG['星'], glow = _gachaGlowSet(rare);
  const seed = (artId.charCodeAt(0) * .37 + artId.length * .53) % (Math.PI * 2);
  _drawGachaBackdrop(x, W, H, p, motif, rare, seed, glow);
  _gachaStage(x, W / 2, H - 92, p, glow);
  // 角色用新版等距体素模型，按 9 倍分辨率绘制，并叠加柔和轮廓光
  _gachaContactShadow(x, W / 2, H - 98, 74, 17, .5);
  const figure = _gachaCharacterLayer(W, H, artId, W / 2, H - 102, 9);
  x.save(); x.shadowColor = _gachaRgba(glow.aura, rare >= 5 ? .88 : .68); x.shadowBlur = rare >= 5 ? 34 : 24; x.shadowOffsetY = 3;
  x.drawImage(figure, 0, 0); x.restore();
  x.drawImage(figure, 0, 0);
  // 飘到前景的星辉与书页
  for (let i = 0; i < 11; i++) {
    const sx = W * (.07 + _hash(i, 5, 3) * .86), sy = H * (.25 + _hash(i, 2, 8) * .48);
    _gachaSpark(x, sx, sy, i % 3 === 0 ? 8 : 4.5, i % 2 ? glow.white : glow.aura, .38 + _hash(i, 6, 1) * .45, _hash(i, 4, 7) * .9);
  }
  // 暗角与底部文字衬底
  const vg = x.createRadialGradient(W / 2, H * .4, W * .25, W / 2, H * .4, W * .76);
  vg.addColorStop(0, 'rgba(3,6,16,0)'); vg.addColorStop(1, 'rgba(3,6,15,.6)');
  x.fillStyle = vg; x.fillRect(0, 0, W, H);
  const fade = x.createLinearGradient(0, H * .7, 0, H);
  fade.addColorStop(0, 'rgba(5,8,20,0)'); fade.addColorStop(.56, 'rgba(5,8,20,.38)'); fade.addColorStop(1, 'rgba(4,7,18,.95)');
  x.fillStyle = fade; x.fillRect(0, H * .7, W, H * .3);
  x.strokeStyle = _gachaRgba(glow.aura, rare >= 5 ? .42 : .22);
  x.lineWidth = 1.2; x.strokeRect(8.5, 8.5, W - 17, H - 17);
  const out = { canvas: c, url: _url(c) };
  _gachaArtCache.set(key, out);
  return out;
}
function _gachaCharacterLayer(W, H, artId, cx, feetY, scale) {
  const c = _mc(W, H), x = c.getContext('2d');
  x.imageSmoothingEnabled = true;
  x.save(); x.translate(cx, feetY); x.scale(scale, scale);
  _isoCharacter(x, 0, 0, artId, 'down', 0, 0, 1, false);
  x.restore();
  return c;
}
function _gachaContactShadow(x, cx, cy, rx, ry, alpha) {
  x.save(); x.translate(cx, cy); x.scale(rx, ry);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(2,5,14,${alpha})`); g.addColorStop(.5, `rgba(2,5,14,${alpha * .72})`); g.addColorStop(1, 'rgba(2,5,14,0)');
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, Math.PI * 2); x.fill();
  x.restore();
}
function gachaArtUrl(artId, rarity) {
  const meta = _heroArtMeta[artId] || { element: '星', motif: 'star' };
  return _makeGachaArtCanvas(artId, rarity || 3, meta.element, meta.motif).url;
}
function _makeGachaStandeeCanvas(artId, rare, element) {
  const key = `gacha-standee|${artId}|${rare}|${element}`;
  if (_gachaStandeeCache.has(key)) return _gachaStandeeCache.get(key);
  const W = 420, H = 566;
  const c = _mc(W, H), x = c.getContext('2d');
  x.imageSmoothingEnabled = true;
  const p = ELEM_BG[element] || ELEM_BG['星'], glow = _gachaGlowSet(rare);
  const cx = W / 2, cy = 212;
  const halo = x.createRadialGradient(cx, cy, 0, cx, cy, 238);
  halo.addColorStop(0, _gachaRgba(glow.aura, rare >= 5 ? .38 : .26));
  halo.addColorStop(.44, _gachaRgba(glow.aura, .11));
  halo.addColorStop(1, _gachaRgba(glow.aura, 0));
  x.fillStyle = halo; x.fillRect(0, 0, W, H);
  x.save(); x.translate(cx, cy);
  x.strokeStyle = _gachaRgba(glow.aura, rare >= 5 ? .38 : .22); x.lineWidth = 2;
  x.beginPath(); x.arc(0, 0, 158, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = _gachaRgba(glow.white, .22); x.lineWidth = 1;
  x.beginPath(); x.arc(0, 0, 171, 0, Math.PI * 2); x.stroke();
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI * 2 / 24;
    x.beginPath(); x.moveTo(Math.cos(a) * 158, Math.sin(a) * 158); x.lineTo(Math.cos(a) * (i % 3 === 0 ? 178 : 169), Math.sin(a) * (i % 3 === 0 ? 178 : 169));
    x.lineWidth = i % 3 === 0 ? 1.8 : 1; x.strokeStyle = _gachaRgba(glow.aura, i % 3 === 0 ? .48 : .24); x.stroke();
  }
  x.restore();
  for (let i = 0; i < 7; i++) {
    const sx = W * (.1 + _hash(i, 3, 5) * .8), sy = H * (.14 + _hash(i, 7, 2) * .32);
    _gachaSpark(x, sx, sy, i % 2 ? 7 : 4, i % 3 === 0 ? glow.white : p.glow, .66, .2 * i);
  }
  _gachaContactShadow(x, cx, H - 20, 86, 21, .5);
  const figure = _gachaCharacterLayer(W, H, artId, cx, H - 22, 9.8);
  x.save(); x.shadowColor = _gachaRgba(glow.aura, rare >= 5 ? .82 : .62); x.shadowBlur = rare >= 5 ? 32 : 22; x.shadowOffsetY = 3;
  x.drawImage(figure, 0, 0); x.restore();
  x.drawImage(figure, 0, 0);
  for (let i = 0; i < 4; i++) {
    const sx = W * (.14 + _hash(i, 8, 4) * .72), sy = H * (.64 + _hash(i, 2, 3) * .16);
    _gachaSpark(x, sx, sy, 5, i % 2 ? glow.aura : glow.white, .54, .3 * i);
  }
  const out = { canvas: c, url: _url(c) };
  _gachaStandeeCache.set(key, out);
  return out;
}
function gachaStandeeUrl(artId, rarity) {
  const meta = _heroArtMeta[artId] || { element: '星', motif: 'star' };
  return _makeGachaStandeeCanvas(artId, rarity || 5, meta.element).url;
}
const _heroArtMeta = {
  you: { element: '星', motif: 'star' }, milo: { element: '森', motif: 'forest' }, ron: { element: '焰', motif: 'flame' },
  eve: { element: '潮', motif: 'wave' }, flo: { element: '潮', motif: 'wave' }, xian: { element: '焰', motif: 'flame' },
  zhen: { element: '森', motif: 'forest' }, noa: { element: '星', motif: 'star' }, selene: { element: '星', motif: 'star' },
  artis: { element: '星', motif: 'star' }, hale: { element: '焰', motif: 'flame' },
  npc_azhu: { element: '焰', motif: 'flame' }, npc_cat: { element: '星', motif: 'star' }, npc_ali: { element: '焰', motif: 'flame' },
  npc_wend: { element: '森', motif: 'forest' }, npc_lizi: { element: '潮', motif: 'wave' }, npc_atika: { element: '星', motif: 'star' },
  npc_zhuzhu: { element: '焰', motif: 'flame' }, npc_yilan: { element: '森', motif: 'forest' }
};
function heroArtUrl(artId, rarity) {
  const meta = _heroArtMeta[artId] || { element: '星', motif: 'star' };
  return _makeHeroArtCanvas(artId, rarity || 4, meta.element, meta.motif).url;
}

function portraitUrl(id) {
  const key = `portrait|${id}`;
  if (_imgUrlCache.has(key)) return _imgUrlCache.get(key);
  const c = _mc(64, 64), x = c.getContext('2d');
  if (id === 'paper') {
    _bandGradient(x, 0, 0, 64, 64, ['#31435f', '#4b657d', '#b69a77', '#dfc697']);
    const p = paperSpriteCanvas();
    x.drawImage(p, 12, 10, p.width * 2.8, p.height * 2.8);
    _px(x, 8, 8, 2, 2, '#ffe8a1'); _px(x, 52, 14, 2, 2, '#ffe8a1'); _px(x, 14, 48, 2, 2, '#fff2c6');
  } else if (id === 'npc_cat') {
    _bandGradient(x, 0, 0, 64, 64, ['#233845', '#3a5a5f', '#b28a5e', '#d6b477']);
    const cat = catFigureCanvas('down', 0);
    x.drawImage(cat, 8, 4, cat.width * 3, cat.height * 3);
  } else {
    const meta = _heroArtMeta[id] || { element: '星' };
    const pal = ELEM_BG[meta.element];
    _bandGradient(x, 0, 0, 64, 64, [pal.top, pal.mid, pal.low]);
    _ell(x, 32, 30, 21, 21, _shade(pal.mid, .2)); _ellRing(x, 32, 30, 24, 24, _shade(pal.glow, -.12), 2);
    const frame = _getFigureFrame(id, 'down', 0);
    x.drawImage(frame, 4, -4, frame.width * 2, frame.height * 2);
    x.fillStyle = 'rgba(10,12,26,.12)'; x.fillRect(0, 56, 64, 8);
    _px(x, 6, 8, 2, 2, '#fff1bc'); _px(x, 55, 13, 2, 2, pal.glow);
  }
  const u = _url(c, key);
  return u;
}
function speakerPortraitUrl(sp) {
  if (sp.special === 'paper') return portraitUrl('paper');
  if (sp.enemy) return enemyPortraitUrl(sp.enemy);
  return portraitUrl(sp.art || 'you');
}

/* ============================================================
 * 小页与猫掌柜
 * ============================================================ */
const _miscCache = new Map();
function paperSpriteCanvas(flap = 0) {
  const key = `paper|${flap}`;
  if (_miscCache.has(key)) return _miscCache.get(key);
  const c = _mc(22, 18), x = c.getContext('2d');
  // 翅膀
  if (flap === 0) {
    _poly(x, [[5, 8], [1, 4], [3, 9]], '#d9c7a4'); _poly(x, [[17, 8], [21, 5], [19, 10]], '#d9c7a4');
  } else {
    _poly(x, [[5, 6], [2, 9], [4, 8]], '#c7b48f'); _poly(x, [[17, 6], [20, 9], [18, 8]], '#c7b48f');
  }
  // 折纸身体
  _poly(x, [[4, 8], [8, 4], [16, 4], [19, 8], [16, 13], [11, 16], [6, 13]], '#f4e8cc');
  _poly(x, [[8, 4], [11, 8], [16, 4]], '#fff6de'); _poly(x, [[4, 8], [11, 8], [6, 13]], '#d8c7a3');
  _poly(x, [[11, 8], [16, 13], [11, 16]], '#e7d7b8'); _poly(x, [[11, 8], [19, 8], [16, 13]], '#f0e2c5');
  _px(x, 8, 10, 2, 3, '#30304a'); _px(x, 14, 10, 2, 3, '#30304a'); _px(x, 8, 10, 1, 1, '#fffbe9'); _px(x, 14, 10, 1, 1, '#fffbe9');
  _px(x, 11, 12, 2, 1, '#ca8c76'); _px(x, 10, 13, 4, 1, '#bfae8d');
  _px(x, 15, 6, 2, 2, '#e9b95f'); _px(x, 6, 15, 2, 1, '#bf9d62');
  const out = _outline(c, '#34314b');
  _miscCache.set(key, out);
  return out;
}
function catFigureCanvas(facing = 'down', frame = 0) {
  const key = `cat|${facing}|${frame}`;
  if (_miscCache.has(key)) return _miscCache.get(key);
  const c = _mc(22, 24), x = c.getContext('2d');
  const cream = '#e8ddc5', orange = '#c99058', dark = '#4d3e45', pink = '#e5a18d';
  // 尾巴
  _line(x, 6, 20, 2, 15, orange, 2); _line(x, 2, 15, 3, 11, cream, 2);
  // 身体
  _ell(x, 11, 18, 6.5, 5.5, orange); _ell(x, 11, 19, 4.5, 4, cream);
  _px(x, 8, 22, 2, 2, cream); _px(x, 13, 22, 2, 2, cream);
  // 头
  _ell(x, 11, 10, 6.5, 5, orange); _ell(x, 11, 12, 4.8, 3.3, cream);
  // 耳朵
  _poly(x, [[5, 8], [5, 3], [9, 6]], orange); _poly(x, [[17, 8], [17, 3], [13, 6]], orange);
  _px(x, 6, 6, 2, 2, pink); _px(x, 15, 6, 2, 2, pink);
  // 额头花纹
  _px(x, 10, 4, 2, 2, dark); _px(x, 9, 5, 4, 1, dark);
  // 眼睛
  const blink = frame === 1;
  if (blink) { _px(x, 7, 11, 2, 1, dark); _px(x, 14, 11, 2, 1, dark); }
  else { _px(x, 7, 10, 2, 2, dark); _px(x, 14, 10, 2, 2, dark); _px(x, 7, 10, 1, 1, '#fff7d8'); _px(x, 14, 10, 1, 1, '#fff7d8'); }
  _px(x, 11, 12, 1, 1, pink); _px(x, 10, 13, 3, 1, dark);
  // 铃铛项圈
  _px(x, 6, 15, 11, 1, '#9e4e4e'); _px(x, 11, 16, 2, 2, '#f2c46f'); _px(x, 11, 16, 1, 1, '#fff1b6');
  const out = _outline(c, '#2d2939');
  _miscCache.set(key, out);
  return out;
}
function getFigureSheetForNpc(id) {
  if (id === 'tuanzi') return null;
  return _getFigureSheet('npc_' + id);
}

/* ============================================================
 * 敌人像素立绘
 * ============================================================ */
const ENEMY_DIMS = {
  foam: [22, 18], crow: [28, 22], pageworm: [36, 30], bunny: [24, 25], wisp: [24, 28], thorn: [26, 24],
  stalker: [32, 38], eye: [26, 23], candle: [24, 28], golem: [40, 38], echo: [30, 35], seraph: [34, 30], warden: [46, 46]
};
const _enemyCache = new Map();
function enemySpriteCanvas(kind) {
  if (_enemyCache.has(kind)) return _enemyCache.get(kind);
  const dim = ENEMY_DIMS[kind] || [32, 32];
  const c = _mc(dim[0], dim[1]);
  _drawEnemy(c.getContext('2d'), kind);
  const out = _outline(c, '#171527');
  _enemyCache.set(kind, out);
  return out;
}
function enemySpriteUrl(kind) { return _url(enemySpriteCanvas(kind), `enemy|${kind}`); }
function enemyPortraitUrl(kind) {
  const key = `epor|${kind}`;
  if (_imgUrlCache.has(key)) return _imgUrlCache.get(key);
  const def = ENEMY_DEFS[kind] || { element: '星' };
  const pal = ELEM_BG[def.element] || ELEM_BG['星'];
  const c = _mc(64, 64), x = c.getContext('2d');
  _bandGradient(x, 0, 0, 64, 64, [pal.top, pal.mid, pal.low]);
  _ell(x, 32, 36, 24, 24, _shade(pal.mid, .15));
  for (let i = 0; i < 5; i++) _ellRing(x, 32, 33, 25 - i * 2, 25 - i * 2, 'rgba(255,224,155,.12)', 1);
  const s = enemySpriteCanvas(kind);
  const sc = Math.min(54 / s.width, 54 / s.height, 2.5);
  const w = Math.round(s.width * sc), h = Math.round(s.height * sc);
  x.drawImage(s, Math.round((64 - w) / 2), Math.round((64 - h) / 2 + 2), w, h);
  return _url(c, key);
}

function _teeth(c, x0, y0, n, gap, col, up = false) {
  for (let i = 0; i < n; i++) {
    const x = x0 + i * gap;
    if (up) _poly(c, [[x, y0 + 3], [x + 2, y0], [x + 4, y0 + 3]], col);
    else _poly(c, [[x, y0], [x + 2, y0 + 3], [x + 4, y0]], col);
  }
}
function _paperScrap(c, x, y, w = 7, h = 8, rot = 0) {
  const col = '#e9dfc4', sh = '#c2b18e', ink = '#8b7966';
  if (rot) {
    _poly(c, [[x + 1, y], [x + w, y + 2], [x + w - 2, y + h], [x, y + h - 2]], col);
    _px(c, x + 2, y + 3, w - 3, 1, ink); _px(c, x + 2, y + 5, w - 4, 1, sh);
  } else {
    _px(c, x, y, w, h, col); _px(c, x + w - 1, y + 1, 1, h - 1, sh); _px(c, x + 1, y + h - 1, w - 2, 1, sh);
    _px(c, x + 2, y + 2, w - 4, 1, ink); _px(c, x + 2, y + 4, w - 3, 1, sh); _px(c, x + 2, y + 6, w - 5, 1, sh);
  }
}

function _drawEnemy(c, kind) {
  const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
  if (kind === 'foam') {
    _ell(c, 11, 12.5, 9, 5.5, '#1e657b'); _ell(c, 11, 11.5, 8.5, 5.4, '#47a6b8');
    _ell(c, 10.2, 10.4, 6.8, 4.3, '#78d0cf'); _ell(c, 7.4, 8.3, 2.4, 1.7, '#c5f4e3');
    _ell(c, 15.4, 13.2, 3.1, 2.2, '#3a8fa8');
    R(6, 10, 2, 3, '#24344d'); R(13, 10, 2, 3, '#24344d'); R(6, 10, 1, 1, '#fffbe9'); R(13, 10, 1, 1, '#fffbe9');
    R(10, 14, 2, 1, '#2c6c80'); R(9, 15, 1, 1, '#2c6c80'); R(12, 15, 1, 1, '#2c6c80');
    R(2, 6, 3, 3, '#9ce5d7'); R(2, 5, 2, 1, '#d4f8e9'); R(17, 4, 3, 3, '#8bdccf'); R(16, 3, 2, 1, '#d4f8e9');
    R(18, 2, 2, 2, '#e9ddb8'); R(15, 1, 2, 2, '#e9ddb8'); R(3, 12, 1, 1, '#c8f4e4'); R(19, 10, 1, 1, '#b9eee3');
    R(10, 16, 3, 1, '#3c8ea2');
  } else if (kind === 'crow') {
    // 翅膀与尾羽
    _poly(c, [[14, 10], [5, 2], [7, 8], [1, 7], [4, 11], [2, 14], [9, 13]], '#232c53');
    _poly(c, [[15, 10], [24, 2], [22, 8], [27, 7], [24, 11], [26, 14], [18, 13]], '#2c3863');
    _poly(c, [[10, 15], [2, 18], [4, 15], [1, 14], [8, 13]], '#1b2443');
    _line(c, 6, 5, 10, 10, '#4f6194', 1); _line(c, 21, 5, 18, 10, '#51659c', 1);
    _ell(c, 14, 14, 6.4, 5.4, '#273358'); _ell(c, 15, 15, 4.1, 3.5, '#475d8d');
    _ell(c, 20, 9.5, 4.2, 4.1, '#2a365e'); _ell(c, 19.5, 8.6, 2.7, 2.3, '#435888');
    _poly(c, [[23, 8], [28, 10], [23, 12]], '#e2ad55'); R(24, 9, 2, 1, '#f4d383');
    _px(c, 20, 8, 2, 2, '#f5e8c4'); _px(c, 21, 9, 1, 1, '#d65b55');
    _px(c, 12, 12, 4, 2, '#6e4e6f'); _px(c, 15, 17, 2, 1, '#93a3be');
    _line(c, 13, 19, 12, 22, '#d5a25c', 1); _line(c, 17, 19, 18, 22, '#d5a25c', 1);
    R(3, 5, 1, 1, '#9aabd2'); R(25, 5, 1, 1, '#9aabd2'); R(8, 2, 2, 1, '#f2d793');
  } else if (kind === 'pageworm') {
    // 纸页从身后探出
    _paperScrap(c, 3, 9, 7, 9, 1); _paperScrap(c, 26, 5, 7, 8, 0); _paperScrap(c, 29, 14, 6, 8, 1); _paperScrap(c, 8, 2, 7, 7, 0);
    _ell(c, 18, 20, 14, 9, '#2d6d63'); _ell(c, 18, 18.5, 13.5, 9.3, '#4b9d82');
    _ell(c, 16.5, 15.2, 10, 6.2, '#7bc4a0'); _ell(c, 11, 10.3, 4.4, 2.6, '#a9e1b9');
    _ell(c, 18, 21.5, 8.5, 5.4, '#34223b'); _ell(c, 18, 22.3, 7.1, 3.9, '#572b45');
    _teeth(c, 10, 16, 4, 4, '#f0e3c1', true); _teeth(c, 11, 25, 4, 4, '#f0e3c1', false);
    _ell(c, 18, 24.7, 4.5, 2.2, '#d36d78'); R(16, 23, 4, 1, '#e88e8d');
    // 眼睛
    _ell(c, 8, 11, 3.1, 3.1, '#f6efd9'); _ell(c, 27, 11, 3.1, 3.1, '#f6efd9');
    R(7, 10, 2, 2, '#263246'); R(26, 10, 2, 2, '#263246'); R(7, 10, 1, 1, '#fffbe9'); R(26, 10, 1, 1, '#fffbe9');
    _line(c, 5, 8, 10, 10, '#285f55', 1); _line(c, 25, 10, 30, 8, '#285f55', 1);
    R(5, 15, 3, 2, '#3a8671'); R(28, 16, 2, 2, '#3a8671'); R(15, 9, 2, 1, '#c2e7c0'); R(22, 15, 1, 2, '#9adab1');
    R(3, 22, 2, 1, '#bfe8bf'); R(32, 23, 2, 1, '#bfe8bf');
  } else if (kind === 'bunny') {
    // 叶耳
    _poly(c, [[5, 11], [4, 4], [7, 1], [10, 5], [10, 12]], '#b86543'); _poly(c, [[6, 10], [6, 5], [8, 3], [8, 11]], '#e49358');
    _poly(c, [[14, 12], [14, 5], [17, 1], [20, 4], [19, 11]], '#c97848'); _poly(c, [[16, 10], [16, 5], [18, 3], [18, 11]], '#f0b16b');
    _line(c, 7, 3, 7, 10, '#8e4b3c', 1); _line(c, 17, 3, 17, 10, '#96553d', 1);
    _ell(c, 12, 18, 7.5, 5.3, '#8e6548'); _ell(c, 12, 17.3, 7, 5, '#c99661'); _ell(c, 12, 18.7, 4.7, 3.5, '#eed4a0');
    _ell(c, 12, 11.8, 6.2, 4.7, '#d3a169'); _ell(c, 11, 10.9, 4.8, 3.4, '#edc98a');
    R(8, 11, 2, 2, '#333044'); R(14, 11, 2, 2, '#333044'); R(8, 11, 1, 1, '#fff3d9'); R(14, 11, 1, 1, '#fff3d9');
    R(11, 13, 2, 1, '#7e4d55'); R(11, 14, 2, 1, '#e9bba8');
    _px(c, 4, 14, 2, 1, '#c99261'); _px(c, 18, 14, 2, 1, '#c99261'); _px(c, 8, 22, 3, 2, '#9a6b4d'); _px(c, 14, 22, 3, 2, '#9a6b4d');
    _px(c, 17, 16, 2, 2, '#d78152'); _px(c, 3, 18, 2, 2, '#b3bd6f'); _px(c, 6, 3, 1, 1, '#f5c780');
  } else if (kind === 'wisp') {
    R(11, 1, 2, 2, '#e5c973'); R(12, 3, 1, 4, '#c6a76b'); R(6, 2, 2, 1, '#a6dbe1'); R(16, 3, 2, 1, '#a6dbe1');
    _ell(c, 12, 11, 7, 6.5, '#2d718c'); _ell(c, 12, 10.5, 6.3, 5.8, '#6ebcd0'); _ell(c, 10.2, 8.7, 3, 2.1, '#b9eef0');
    _ellRing(c, 12, 14.5, 7.8, 2.5, '#e6c679', 1); R(4, 15, 16, 1, '#e6c679');
    _ell(c, 8, 19.5, 3.4, 3.1, '#5bacc2'); _ell(c, 13, 21, 3.3, 3, '#72c3d3'); _ell(c, 17.5, 19.5, 2.7, 2.8, '#4b9bb5');
    _ell(c, 12, 21.5, 2.8, 2.8, '#efd28a'); R(12, 24, 1, 3, '#cda35c'); R(11, 26, 3, 2, '#f3da9e');
    _line(c, 8, 10, 10, 11, '#244c69', 1); _line(c, 14, 11, 16, 10, '#244c69', 1); R(11, 13, 3, 1, '#356981');
    R(3, 7, 1, 1, '#d4f4eb'); R(20, 6, 1, 1, '#d4f4eb'); R(18, 23, 1, 1, '#f5df9b'); R(5, 23, 1, 1, '#f5df9b');
  } else if (kind === 'thorn') {
    // 尖刺
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + 0.2, x = 13 + Math.cos(a) * 8, y = 13 + Math.sin(a) * 7.2;
      const col = i % 3 === 0 ? '#d68957' : i % 3 === 1 ? '#477d58' : '#759c60';
      _poly(c, [[13 + Math.cos(a - .18) * 6.5, 13 + Math.sin(a - .18) * 6], [x + Math.cos(a) * 4, y + Math.sin(a) * 4], [13 + Math.cos(a + .18) * 6.5, 13 + Math.sin(a + .18) * 6]], col);
    }
    _ell(c, 13, 14, 7.7, 6.7, '#24483d'); _ell(c, 13, 13, 7.2, 6.3, '#4f875c'); _ell(c, 11.3, 11.2, 4.2, 3, '#80ad6e');
    R(8, 12, 3, 3, '#f3e7bb'); R(15, 12, 3, 3, '#f3e7bb'); R(9, 13, 2, 2, '#2a3740'); R(15, 13, 2, 2, '#2a3740');
    _line(c, 6, 10, 10, 12, '#24483d', 1); _line(c, 16, 12, 20, 10, '#24483d', 1);
    _line(c, 9, 17, 11, 16, '#213d37', 1); _line(c, 11, 16, 13, 18, '#213d37', 1); _line(c, 13, 18, 15, 16, '#213d37', 1); _line(c, 15, 16, 17, 17, '#213d37', 1);
    _px(c, 5, 15, 2, 1, '#da9a67'); _px(c, 20, 17, 2, 1, '#93bd7e'); _px(c, 18, 4, 2, 2, '#a2cb7c');
  } else if (kind === 'stalker') {
    // 弓
    _line(c, 27, 11, 30, 18, '#9c7b5e', 2); _line(c, 30, 18, 30, 26, '#9c7b5e', 2); _line(c, 30, 26, 26, 33, '#7a5e4e', 2);
    _line(c, 27, 11, 26, 33, '#d6d6bd', 1); R(28, 19, 3, 2, '#ddbd7d');
    // 斗篷
    _poly(c, [[10, 14], [4, 35], [10, 34], [13, 37], [16, 34], [21, 36], [26, 34], [20, 14]], '#183d3e');
    _poly(c, [[10, 16], [8, 33], [15, 32], [15, 17]], '#2e6e62'); _poly(c, [[16, 17], [16, 32], [23, 33], [21, 16]], '#23554f');
    _line(c, 15, 20, 15, 33, '#112c35', 1); R(17, 20, 2, 11, '#3d8171');
    R(9, 34, 6, 3, '#253648'); R(18, 34, 6, 3, '#253648');
    // 手臂与围巾
    _poly(c, [[10, 15], [6, 22], [8, 27], [12, 22]], '#2b5f58'); R(7, 25, 3, 3, '#dbb596');
    _poly(c, [[20, 15], [26, 21], [25, 26], [21, 22]], '#23544f'); R(24, 23, 3, 3, '#dbb596');
    R(9, 13, 14, 3, '#a53f49'); R(13, 16, 3, 7, '#8e3344'); R(14, 22, 2, 2, '#b65759');
    // 兜帽与面具
    _ell(c, 16, 9.5, 6.2, 6.2, '#1b4646'); _ell(c, 16, 8.5, 5.2, 5, '#2e665d');
    _ell(c, 16, 10.3, 3.6, 4.5, '#e7dfcb'); R(15, 11, 4, 1, '#e7dfcb');
    R(13, 9, 2, 1, '#343349'); R(18, 9, 2, 1, '#343349'); _line(c, 16, 12, 17, 14, '#8a8175', 1);
    _line(c, 15, 16, 17, 16, '#b1a184', 1);
    // 鹿角
    _line(c, 12, 6, 9, 1, '#d9d1bc', 2); _line(c, 10, 3, 7, 2, '#d9d1bc', 1); _line(c, 11, 4, 11, 1, '#d9d1bc', 1);
    _line(c, 20, 6, 23, 1, '#d9d1bc', 2); _line(c, 22, 3, 25, 2, '#d9d1bc', 1); _line(c, 21, 4, 21, 1, '#d9d1bc', 1);
    R(6, 35, 4, 2, '#3d4b53'); R(20, 35, 4, 2, '#3d4b53');
    R(22, 12, 2, 2, '#bdccb7'); R(17, 26, 2, 2, '#79b19a');
  } else if (kind === 'eye') {
    // 书页翅膀
    _poly(c, [[2, 16], [0, 9], [5, 12], [7, 17]], '#e4d6b3'); _poly(c, [[24, 16], [26, 9], [21, 12], [19, 17]], '#e4d6b3');
    _line(c, 2, 10, 5, 15, '#a18b69', 1); _line(c, 24, 10, 21, 15, '#a18b69', 1);
    // 打开的书
    _poly(c, [[3, 16], [13, 18], [23, 16], [25, 22], [13, 23], [1, 22]], '#7c334c');
    _poly(c, [[4, 14], [13, 17], [13, 22], [2, 20]], '#e7d9b9'); _poly(c, [[22, 14], [13, 17], [13, 22], [24, 20]], '#f1e5c8');
    _line(c, 6, 16, 11, 18, '#a28b6b', 1); _line(c, 15, 18, 20, 16, '#a28b6b', 1); _line(c, 13, 17, 13, 22, '#8e755e', 1);
    _line(c, 7, 19, 11, 20, '#bba68a', 1); _line(c, 15, 20, 20, 19, '#bba68a', 1);
    // 大眼
    _ell(c, 13, 8.5, 8, 6, '#2d2a49'); _ell(c, 13, 8.5, 7.2, 5.3, '#f0e8d1');
    _ell(c, 13, 9, 3.8, 3.8, '#8c4b86'); _ell(c, 13, 9, 2.6, 2.6, '#e0ad5e'); _ell(c, 13, 9, 1.4, 2.2, '#29243d');
    R(11, 6, 1, 1, '#fff8df'); R(15, 11, 1, 1, '#ffe7ae');
    _line(c, 5, 5, 9, 3, '#e0b36d', 1); _line(c, 21, 5, 17, 3, '#e0b36d', 1); R(12, 0, 2, 2, '#f1ce88'); R(10, 1, 1, 1, '#f1ce88'); R(16, 1, 1, 1, '#f1ce88');
    R(3, 4, 2, 2, '#b7a4d5'); R(22, 3, 2, 2, '#b7a4d5');
  } else if (kind === 'candle') {
    _ell(c, 15, 27.5, 7, 1.5, '#efdfba'); // 融化的边
    // 手臂
    _line(c, 8, 17, 4, 19, '#ead5a2', 2); _line(c, 16, 17, 20, 19, '#ead5a2', 2); R(3, 17, 3, 2, '#f7e8bf'); R(19, 17, 3, 2, '#f7e8bf');
    // 蜡烛身体
    _poly(c, [[8, 13], [16, 13], [17, 26], [7, 26]], '#ead7a7'); R(8, 14, 3, 11, '#f7e8c3'); R(14, 14, 3, 11, '#c7b18b');
    _ell(c, 12, 25, 5.5, 2.4, '#d9c395'); _ell(c, 12, 13, 4.5, 2, '#f4e5bf');
    R(8, 12, 2, 7, '#f0dfb6'); R(11, 11, 2, 9, '#e7d2a4'); R(15, 12, 2, 6, '#e5cea0'); R(9, 19, 2, 3, '#f0dfb6'); R(14, 20, 2, 2, '#d6bf96');
    R(9, 16, 2, 2, '#373044'); R(14, 16, 2, 2, '#373044'); R(9, 16, 1, 1, '#fff2c5'); R(14, 16, 1, 1, '#fff2c5');
    R(11, 19, 3, 1, '#987160'); _px(c, 13, 18, 1, 2, '#9e7f67');
    // 灯芯与火焰
    R(12, 10, 1, 2, '#4b3940');
    _ell(c, 12.5, 6.5, 3.2, 4.2, '#d86745'); _ell(c, 12.5, 7, 2.4, 3.2, '#f29a4e'); _ell(c, 12.5, 7.6, 1.3, 2, '#ffe59b');
    R(12, 3, 1, 2, '#f5bc67'); R(9, 8, 1, 1, '#f7bd6d'); R(16, 7, 1, 1, '#f7bd6d');
    R(5, 13, 1, 1, '#ffd486'); R(20, 14, 1, 1, '#ffd486');
  } else if (kind === 'golem') {
    const wax = '#c8a979', waxL = '#e6cb96', waxD = '#8c725c', dark = '#493b4e', flame = '#ef8e58', gold = '#e4b25f', seal = '#7edbd2';
    // 背后的尖角与火焰
    _poly(c, [[8, 12], [4, 3], [12, 9]], waxD); _poly(c, [[29, 9], [34, 3], [32, 13]], waxD);
    _poly(c, [[15, 7], [17, 1], [19, 6]], wax); _poly(c, [[23, 8], [26, 2], [27, 9]], waxL);
    // 肩与手臂
    _ell(c, 8, 18, 5.5, 6.5, waxD); _ell(c, 31, 18, 5.5, 6.5, waxD);
    _ell(c, 8, 17.5, 4.8, 5.6, wax); _ell(c, 31, 17.5, 4.8, 5.6, wax);
    _poly(c, [[4, 21], [10, 22], [11, 33], [3, 34]], waxD); _poly(c, [[28, 22], [34, 21], [35, 33], [27, 34]], waxD);
    _ell(c, 7, 32, 4.7, 4.3, wax); _ell(c, 31, 32, 4.7, 4.3, wax); R(4, 31, 3, 1, waxL); R(29, 31, 3, 1, waxL);
    // 腿
    _poly(c, [[12, 28], [18, 28], [18, 36], [10, 36]], waxD); _poly(c, [[21, 28], [27, 28], [29, 36], [21, 36]], waxD);
    R(11, 35, 7, 2, dark); R(22, 35, 7, 2, dark); R(13, 29, 3, 5, wax); R(23, 29, 3, 5, wax);
    // 躯干
    _ell(c, 19, 22, 11.5, 10.5, '#554354'); _ell(c, 19, 21, 10.5, 10, waxD); _ell(c, 18, 19.5, 9, 8, wax);
    _ell(c, 15, 15, 5.3, 3.5, waxL); _px(c, 20, 26, 6, 2, waxD); _px(c, 13, 24, 2, 4, waxL);
    // 头部
    _ell(c, 19, 9.5, 5.8, 4.2, dark); _ell(c, 19, 9, 5.2, 4.9, waxD); _ell(c, 18.5, 8.3, 4.2, 3.5, wax);
    _px(c, 16, 8, 3, 2, dark); _px(c, 20, 8, 3, 2, dark); _px(c, 17, 8, 1, 1, flame); _px(c, 21, 8, 1, 1, flame);
    _px(c, 18, 12, 3, 1, dark);
    // 胸口的书签封印
    _ell(c, 19, 20, 5.4, 5.2, dark); _ellRing(c, 19, 20, 5.1, 5, gold, 1.2); _ell(c, 19, 20, 3.7, 3.7, '#253f51');
    R(17, 17, 4, 1, seal); R(17, 19, 4, 1, seal); R(18, 17, 2, 6, seal); _px(c, 19, 18, 1, 2, '#fff2bc'); _px(c, 18, 21, 2, 1, gold);
    R(15, 24, 2, 1, seal); R(22, 25, 2, 1, seal);
    // 蜡痕火光
    R(7, 14, 2, 2, flame); R(30, 14, 2, 2, flame); R(6, 13, 1, 1, '#ffe09a'); R(31, 13, 1, 1, '#ffe09a');
    _line(c, 12, 16, 10, 21, '#f0d59e', 1); _line(c, 27, 20, 28, 26, '#f0d59e', 1);
    R(14, 30, 2, 2, flame); R(25, 29, 2, 2, '#ffe09a');
  } else if (kind === 'echo') {
    // 披风碎片
    _poly(c, [[11, 10], [3, 18], [5, 26], [2, 32], [8, 29], [10, 34], [14, 29], [13, 13]], '#1e2547');
    _poly(c, [[18, 10], [26, 18], [24, 26], [28, 31], [22, 29], [19, 34], [16, 28], [17, 13]], '#272e56');
    _line(c, 13, 13, 9, 31, '#3e4b7b', 1); _line(c, 18, 13, 22, 30, '#3e4b7b', 1);
    // 躯干腿
    _poly(c, [[12, 20], [19, 20], [20, 30], [16, 28], [14, 32], [11, 29]], '#31385e');
    R(12, 22, 7, 2, '#7580ad'); R(15, 23, 2, 1, '#86d9da'); R(12, 28, 3, 5, '#232b4a'); R(17, 28, 3, 5, '#232b4a');
    R(12, 24, 7, 1, '#929ac2'); R(14, 26, 3, 1, '#e0bd76');
    // 肩甲
    _ell(c, 10, 19, 4, 3, '#555f88'); _ell(c, 20, 19, 4, 3, '#4d5680'); _px(c, 8, 17, 3, 1, '#9ba7cf'); _px(c, 18, 17, 3, 1, '#8693c2');
    // 头盔
    _ell(c, 15.5, 11.5, 5.3, 5.5, '#242c4c'); _ell(c, 15.5, 11.3, 4.5, 4.7, '#4a5683'); _ell(c, 15.5, 12, 3.4, 3.9, '#1a203b');
    R(12, 11, 7, 2, '#9ce5e3'); R(13, 11, 2, 1, '#f7f2cf'); R(16, 12, 2, 2, '#9ce5e3');
    _poly(c, [[12, 7], [15, 3], [19, 7]], '#6976a0'); R(15, 2, 1, 3, '#e0c27c');
    _line(c, 10, 8, 8, 4, '#8f9cc6', 1); _line(c, 21, 8, 23, 4, '#8f9cc6', 1);
    // 残响之剑
    _poly(c, [[23, 27], [22, 12], [24, 5], [26, 12], [25, 28]], '#a9b6d1'); _line(c, 24, 8, 24, 27, '#eef5ef', 1);
    R(21, 27, 7, 2, '#e2bf76'); R(23, 28, 3, 5, '#252e51'); R(23, 32, 3, 1, '#e2bf76'); R(24, 4, 1, 2, '#a3ebe5');
    R(7, 11, 1, 1, '#8de2df'); R(22, 16, 1, 1, '#f0cf87'); R(10, 24, 1, 1, '#f0cf87'); R(20, 22, 1, 1, '#8de2df');
  } else if (kind === 'seraph') {
    // 双翼
    _poly(c, [[14, 13], [6, 5], [1, 8], [6, 10], [2, 14], [7, 14], [4, 19], [10, 17], [8, 23], [14, 19]], '#c8b68f');
    _poly(c, [[20, 13], [28, 5], [33, 8], [28, 10], [32, 14], [27, 14], [30, 19], [24, 17], [26, 23], [20, 19]], '#d7c59d');
    _line(c, 13, 15, 3, 7, '#f0e4c5', 2); _line(c, 13, 17, 4, 16, '#f0e4c5', 2); _line(c, 21, 15, 31, 7, '#f0e4c5', 2); _line(c, 21, 17, 30, 16, '#f0e4c5', 2);
    _line(c, 14, 18, 9, 21, '#9b8b75', 1); _line(c, 20, 18, 25, 21, '#9b8b75', 1);
    // 书本体
    _poly(c, [[9, 17], [17, 19], [25, 17], [25, 27], [17, 29], [9, 27]], '#6f3e5a');
    _poly(c, [[10, 15], [17, 18], [17, 28], [9, 25]], '#efe2c2'); _poly(c, [[24, 15], [17, 18], [17, 28], [25, 25]], '#f8edd1');
    _line(c, 17, 18, 17, 28, '#a18a6a', 1); _line(c, 12, 18, 15, 20, '#a18a6a', 1); _line(c, 12, 21, 15, 23, '#a18a6a', 1);
    _line(c, 19, 20, 22, 18, '#a18a6a', 1); _line(c, 19, 23, 22, 21, '#a18a6a', 1); _line(c, 11, 24, 15, 26, '#c4b28f', 1);
    // 金色书签与星环
    _line(c, 17, 19, 17, 31, '#e0b361', 1); R(17, 30, 1, 2, '#f9df9b');
    _ellRing(c, 17, 7, 6.3, 3.2, '#f1d282', 1); R(16, 2, 2, 2, '#fff0b6');
    _ell(c, 17, 13.5, 2.4, 2.4, '#e2b762'); _ell(c, 17, 13.5, 1.2, 1.2, '#273452'); R(16, 12, 1, 1, '#fff6cf');
    R(3, 6, 1, 1, '#fff0b6'); R(30, 7, 1, 1, '#fff0b6'); R(7, 22, 1, 1, '#f0d18e'); R(27, 22, 1, 1, '#f0d18e');
  } else if (kind === 'warden') {
    const armor = '#242943', armorL = '#424b76', armorD = '#161a32', gold = '#e6bc70', pale = '#f0e8d4', red = '#b8404e', glow = '#96e4df';
    // 墨色披风与羽翼
    _poly(c, [[17, 15], [7, 11], [1, 18], [6, 20], [2, 29], [9, 28], [6, 37], [14, 34], [17, 40]], '#1a1d3b');
    _poly(c, [[28, 15], [38, 11], [44, 18], [39, 20], [43, 29], [36, 28], [39, 37], [31, 34], [28, 40]], '#222747');
    _poly(c, [[16, 18], [9, 15], [4, 19], [9, 21], [5, 26], [12, 25], [16, 29]], armorL);
    _poly(c, [[29, 18], [36, 15], [41, 19], [36, 21], [40, 26], [33, 25], [29, 29]], '#35406b');
    _line(c, 15, 17, 4, 18, '#6975a7', 1); _line(c, 30, 17, 41, 18, '#6975a7', 1);
    // 飘飞的纸页
    _paperScrap(c, 2, 7, 6, 7, 1); _paperScrap(c, 38, 5, 6, 7, 1); _paperScrap(c, 36, 34, 5, 6, 0);
    // 长靴与腿
    _poly(c, [[18, 33], [23, 33], [23, 44], [17, 44]], armorD); _poly(c, [[25, 33], [30, 33], [31, 44], [25, 44]], armorD);
    R(18, 39, 6, 2, gold); R(25, 39, 6, 2, gold); R(17, 43, 7, 2, armorL); R(25, 43, 7, 2, armorL);
    // 躯干与胸甲
    _poly(c, [[17, 17], [30, 17], [32, 28], [29, 36], [18, 36], [15, 28]], armor);
    _poly(c, [[20, 19], [27, 19], [28, 29], [24, 34], [19, 29]], armorL);
    _line(c, 23.5, 19, 23.5, 34, '#11162d', 1);
    _line(c, 18, 27, 29, 27, gold, 2); R(22, 29, 3, 3, gold); R(23, 30, 1, 1, armor);
    _line(c, 20, 21, 18, 25, '#6876aa', 1); _line(c, 27, 21, 29, 25, '#6876aa', 1);
    // 肩甲
    _ell(c, 14, 19, 5.3, 4.5, armorL); _ell(c, 33, 19, 5.3, 4.5, armorL);
    _ell(c, 14, 18.3, 4.3, 3.2, '#566492'); _ell(c, 33, 18.3, 4.3, 3.2, '#566492');
    R(10, 16, 3, 1, gold); R(34, 16, 3, 1, gold); _line(c, 13, 21, 12, 28, armorL, 2); _line(c, 34, 21, 35, 28, armorL, 2);
    R(11, 28, 4, 4, armor); R(33, 28, 4, 4, armor);
    // 红围巾
    _poly(c, [[27, 16], [34, 18], [38, 25], [36, 31], [33, 27], [32, 20]], red);
    _line(c, 32, 20, 36, 28, '#e07d79', 1); R(18, 16, 13, 2, red);
    // 头盔与白色面具
    _ell(c, 23.5, 11, 6.2, 6.5, armor); _ell(c, 23.5, 10.5, 5.5, 5.6, armorL);
    _ell(c, 23.5, 11.7, 4.1, 5.2, pale); _line(c, 23.5, 9, 23.5, 15, '#bcb29d', 1);
    R(20, 10, 2, 2, armorD); R(25, 10, 2, 2, armorD);
    _px(c, 21, 10, 1, 1, glow); _px(c, 26, 10, 1, 1, red);
    _line(c, 21, 15, 24, 16, '#b1a590', 1); _line(c, 25, 15, 26, 13, '#b1a590', 1);
    // 黑色王冠 / 笔尖光环
    for (let i = 0; i < 5; i++) {
      const bx = 17 + i * 3, bh = i % 2 === 0 ? 6 : 4;
      _poly(c, [[bx, 7], [bx + 1.5, 7 - bh], [bx + 3, 7]], armor);
      _px(c, bx + 1, 7 - bh, 2, 2, i === 2 ? glow : gold);
    }
    _line(c, 17, 7, 30, 7, gold, 1);
    _ellRing(c, 23.5, 4.5, 7.5, 2.4, gold, 1);
    // 巨型删改之刃
    _poly(c, [[36, 31], [39, 10], [36, 2], [33, 11], [34, 31]], '#d1d9e9');
    _line(c, 36.5, 8, 35, 30, '#f4f2df', 1); _line(c, 38, 12, 36, 30, '#7180a7', 1);
    R(32, 30, 8, 2, gold); R(34, 32, 3, 6, armorD); R(34, 36, 3, 1, gold); R(36, 1, 1, 3, glow);
    R(8, 9, 2, 2, glow); R(38, 23, 1, 2, glow); R(12, 25, 1, 1, gold); R(24, 23, 1, 1, glow);
  }
}

/* ============================================================
 * 世界地块：四套地图风格
 * ============================================================ */
const TILE_PAL = {
  town: {
    grass: ['#2b6657', '#24574c', '#3c7a63', '#5d9c72', '#1d4845'], flowers: ['#ea9b8e', '#f0cf82', '#eee5c8', '#79bfd0'],
    path: ['#8c8474', '#716d65', '#a69d87', '#595954', '#6a8565'],
    water: ['#123c57', '#1a566c', '#2b7c87', '#7ed2c2', '#b8a67b', '#cbe5d2'],
    wood: ['#806046', '#5d4639', '#a77d55', '#c89c6b', '#3f3637']
  },
  field: {
    grass: ['#8c713b', '#705b35', '#ad8a4e', '#d2ad65', '#554830'], flowers: ['#f2d489', '#f0e6c7', '#d4814f', '#b78556'],
    path: ['#c4a270', '#9e8157', '#dfc28c', '#80694f', '#a08448'],
    water: ['#1a465c', '#29677a', '#4a8c95', '#9fd4c6', '#bda171', '#d9e3c9'],
    wood: ['#77543c', '#97704c', '#bd9061', '#d8b27a', '#493a35']
  },
  library: {
    floor: ['#30283e', '#392e48', '#211c2d', '#4a3b55', '#5e4c60'],
    carpet: ['#7a3047', '#8e3b50', '#d4a65e', '#e7bd78', '#5d263c'],
    wall: ['#1d1c31', '#141527', '#2b2942', '#111225', '#b59054']
  },
  tower: {
    stone: ['#5e6488', '#696f96', '#3e4468', '#8d94b7', '#b8bee0', '#e6c986', '#9c835d', '#2d3353'],
    lane: ['#8b83b8', '#9c94c7', '#c6bfdf', '#635c8e', '#f2e8c5', '#e6c986']
  }
};
const _isGrassy = (c) => c === ',' || c === 'f' || c === '#' || c === 'R';
function _neighbor(g, x, y, d) {
  const w = g[0].length, h = g.length;
  const q = { u: [x, y - 1], d: [x, y + 1], l: [x - 1, y], r: [x + 1, y] }[d];
  const xx = q[0], yy = q[1];
  if (xx < 0 || yy < 0 || xx >= w || yy >= h) return 'out';
  return g[yy][xx];
}
function _px16(c, x, y, w, h, col) { _px(c, x * 2, y * 2, w * 2, h * 2, col); }

function _grassTile(c, pal, tx, ty, flower, field = false) {
  const gp = pal.grass || pal;
  const flowerCols = pal.flowers || gp;
  _px16(c, 0, 0, 16, 16, gp[0]);
  const h = _hash(tx, ty, field ? 27 : 19);
  if (h > 0.45) _px16(c, (h * 98 | 0) % 12, (h * 53 | 0) % 12, 3, 1, gp[1]);
  _px16(c, (h * 151 | 0) % 14, (h * 71 | 0) % 14, 1, 2, gp[1]);
  _px16(c, 2 + ((h * 79 | 0) % 10), 3 + ((h * 41 | 0) % 9), 2, 1, gp[2]);
  if (h > 0.3) _px16(c, 4 + ((h * 43 | 0) % 9), 9 + ((h * 23 | 0) % 4), 1, 3, gp[3]);
  if (h > 0.66) { _px16(c, 11, 12, 2, 1, gp[2]); _px16(c, 1, 8, 1, 2, gp[2]); }
  if (h < 0.17) _px16(c, 6, 5, 4, 1, gp[1]);
  if (flower) {
    const fh = _hash(tx, ty, 51);
    const cols = field ? [flowerCols[0], flowerCols[1], flowerCols[2]] : flowerCols;
    const col = cols[(fh * cols.length) | 0];
    const fx = 3 + ((fh * 37 | 0) % 9), fy = 4 + ((fh * 67 | 0) % 8);
    _px16(c, fx, fy + 2, 1, 3, gp[1]); _px16(c, fx - 1, fy, 1, 1, col); _px16(c, fx + 1, fy, 1, 1, col);
    _px16(c, fx, fy - 1, 1, 1, col); _px16(c, fx, fy + 1, 1, 1, col); _px16(c, fx, fy, 1, 1, '#fff1b8');
    if (fh > 0.5) {
      const fx2 = 10 - ((fh * 29 | 0) % 4), fy2 = 9 + ((fh * 11 | 0) % 3);
      _px16(c, fx2, fy2, 1, 1, cols[(fh * 7 | 0) % cols.length]); _px16(c, fx2 - 1, fy2 + 1, 3, 1, gp[2]);
    }
  }
}
function _pathTile(c, pal, g, tx, ty, field = false, tileId = 0) {
  const h = _hash(tx, ty, 41 + tileId);
  _px16(c, 0, 0, 16, 16, pal[0]);
  _px16(c, 0, 5, 16, 1, pal[1]); _px16(c, 0, 11, 16, 1, pal[1]);
  _px16(c, 4 + ((h * 5) | 0), 0, 1, 5, pal[1]); _px16(c, 11 - ((h * 3) | 0), 6, 1, 5, pal[1]); _px16(c, 7 + ((h * 3) | 0), 12, 1, 4, pal[1]);
  _px16(c, 1, 1, 3, 1, pal[2]); _px16(c, 8, 7, 3, 1, pal[2]); _px16(c, 4, 13, 3, 1, pal[2]);
  if (h > 0.55) _px16(c, 11, 2, 2, 1, pal[3]);
  if (h > 0.7) _px16(c, 2, 8, 2, 2, pal[4]);
  const edge = (d, side) => {
    const n = _neighbor(g, tx, ty, d);
    if (!_isGrassy(n)) return;
    const gcol = (TILE_PAL[g === undefined ? 'town' : (field ? 'field' : 'town')].grass[0]);
    for (let i = 0; i < 16; i += 3) {
      const r = _hash(tx * 3 + i, ty * 5 + side, 9);
      if (d === 'u') _px16(c, i, 0, 2, r > .62 ? 2 : 1, gcol);
      if (d === 'd') _px16(c, i, r > .62 ? 14 : 15, 2, r > .62 ? 2 : 1, gcol);
      if (d === 'l') _px16(c, 0, i, r > .62 ? 2 : 1, 2, gcol);
      if (d === 'r') _px16(c, r > .62 ? 14 : 15, i, r > .62 ? 2 : 1, 2, gcol);
    }
  };
  edge('u', 0); edge('d', 15); edge('l', 0); edge('r', 15);
}
function _waterTile(c, pal, g, tx, ty) {
  const h = _hash(tx, ty, 73);
  _px16(c, 0, 0, 16, 16, pal[1]);
  _px16(c, (h * 7) | 0, 3 + ((h * 9) | 0), 4, 1, pal[2]);
  _px16(c, 2 + ((h * 9) | 0), 9 + ((h * 3) | 0), 5, 1, pal[2]);
  _px16(c, 10 + ((h * 4) | 0), 6, 2, 1, pal[3]);
  _px16(c, 5, 13, 2, 1, pal[3]);
  if (h > .5) _px16(c, 11, 2, 3, 1, pal[0]);
  const shore = pal[4], foam = pal[5];
  for (const d of ['u', 'd', 'l', 'r']) {
    const q = { u: [tx, ty - 1], d: [tx, ty + 1], l: [tx - 1, ty], r: [tx + 1, ty] }[d];
    const inside = q[1] >= 0 && q[1] < g.length && q[0] >= 0 && q[0] < g[0].length;
    if (inside && g[q[1]][q[0]] === '~') continue;
    if (d === 'u') { _px16(c, 0, 0, 16, 2, shore); _px16(c, 0, 2, 16, 1, foam); }
    if (d === 'd') { _px16(c, 0, 14, 16, 2, shore); _px16(c, 0, 13, 16, 1, foam); }
    if (d === 'l') { _px16(c, 0, 0, 2, 16, shore); _px16(c, 2, 0, 1, 16, foam); }
    if (d === 'r') { _px16(c, 14, 0, 2, 16, shore); _px16(c, 13, 0, 1, 16, foam); }
  }
  if ((tx + ty) % 5 === 0) { _px16(c, 5, 6, 2, 1, pal[3]); _px16(c, 7, 7, 1, 1, pal[3]); }
}
function _bridgeTile(c, pal, g, tx, ty) {
  _px16(c, 0, 0, 16, 16, pal[0]);
  for (let x = 0; x < 16; x += 4) {
    _px16(c, x, 0, 1, 16, pal[1]); _px16(c, x + 1, 1, 1, 14, pal[2]);
    _px16(c, x + 2, 2, 1, 1, pal[3]); _px16(c, x + 2, 12, 1, 1, pal[4]);
  }
  _px16(c, 0, 6, 16, 1, pal[1]); _px16(c, 0, 7, 16, 1, pal[3]);
  if (_neighbor(g, tx, ty, 'u') !== 'B') { _px16(c, 0, 0, 16, 2, pal[1]); _px16(c, 0, 0, 16, 1, pal[3]); }
  if (_neighbor(g, tx, ty, 'd') !== 'B') { _px16(c, 0, 14, 16, 2, pal[1]); _px16(c, 0, 15, 16, 1, pal[0]); }
}
function _floorTileLibrary(c, pal, tx, ty) {
  const h = _hash(tx, ty, 113);
  _px16(c, 0, 0, 16, 16, (tx + ty) % 2 ? pal[0] : pal[1]);
  _px16(c, 0, 15, 16, 1, pal[2]); _px16(c, 15, 0, 1, 16, pal[2]);
  _px16(c, 2 + ((h * 8) | 0), 4 + ((h * 7) | 0), 4, 1, pal[3]);
  _px16(c, 10 + ((h * 4) | 0), 11, 1, 1, pal[4]);
  if (h > .65) { _px16(c, 5, 12, 2, 1, pal[2]); _px16(c, 11, 3, 1, 3, pal[3]); }
}
function _carpetTileLibrary(c, pal, g, tx, ty) {
  _px16(c, 0, 0, 16, 16, pal[0]);
  _px16(c, 1, 1, 14, 14, pal[1]); _px16(c, 3, 3, 10, 10, pal[0]); _px16(c, 5, 5, 6, 6, pal[1]);
  _px16(c, 6, 6, 4, 1, pal[3]); _px16(c, 8, 5, 1, 4, pal[3]); _px16(c, 8, 8, 1, 1, pal[2]); _px16(c, 7, 9, 3, 1, pal[2]);
  const edge = (d) => {
    const n = _neighbor(g, tx, ty, d);
    if (n === 'c') return;
    if (d === 'u') { _px16(c, 0, 0, 16, 2, pal[2]); _px16(c, 0, 2, 16, 1, pal[4]); }
    if (d === 'd') { _px16(c, 0, 14, 16, 2, pal[2]); _px16(c, 0, 13, 16, 1, pal[4]); }
    if (d === 'l') { _px16(c, 0, 0, 2, 16, pal[2]); _px16(c, 2, 0, 1, 16, pal[4]); }
    if (d === 'r') { _px16(c, 14, 0, 2, 16, pal[2]); _px16(c, 13, 0, 1, 16, pal[4]); }
  };
  edge('u'); edge('d'); edge('l'); edge('r');
}
function _wallTileLibrary(c, pal, tx, ty) {
  _px16(c, 0, 0, 16, 16, pal[0]);
  _px16(c, 0, 7, 16, 1, pal[1]); _px16(c, 0, 15, 16, 1, pal[1]);
  _px16(c, ((tx * 5 + ty * 3) % 11) + 1, 0, 1, 7, pal[1]); _px16(c, ((tx * 7 + ty * 2) % 12) + 1, 8, 1, 7, pal[1]);
  _px16(c, 2, 2, 3, 1, pal[2]); _px16(c, 9, 11, 3, 1, pal[2]);
  _px16(c, 0, 0, 16, 1, pal[3]);
  if (ty <= 1) _px16(c, 0, 13, 16, 1, pal[3]);
}
function _stoneTileTower(c, pal, g, tx, ty, lane) {
  if (lane) {
    _px16(c, 0, 0, 16, 16, pal[0]); _px16(c, 2, 2, 12, 12, pal[1]);
    _px16(c, 7, 2, 2, 12, pal[4]); _px16(c, 2, 7, 12, 2, pal[2]); _px16(c, 7, 7, 2, 2, '#fff7d2');
    _px16(c, 4, 4, 1, 1, pal[4]); _px16(c, 11, 11, 1, 1, pal[5]);
    const h = _hash(tx, ty, 151);
    if (h > .6) { _px16(c, 1, 11, 2, 1, pal[3]); _px16(c, 12, 3, 2, 1, pal[2]); }
  } else {
    const h = _hash(tx, ty, 131);
    _px16(c, 0, 0, 16, 16, (tx + ty) % 2 ? pal[0] : pal[1]);
    _px16(c, 0, 15, 16, 1, pal[2]); _px16(c, 15, 0, 1, 16, pal[2]);
    _px16(c, 2, 2, 5, 1, pal[3]); _px16(c, 8, 9, 4, 1, pal[3]);
    if (h > .55) { _px16(c, 2 + ((h * 7) | 0), 5, 1, 4, pal[2]); _px16(c, 10, 3, 1, 1, pal[5]); }
    if (h > .8) { _px16(c, 3, 12, 2, 1, pal[4]); _px16(c, 11, 12, 2, 1, pal[2]); }
  }
  const n = { u: _neighbor(g, tx, ty, 'u'), d: _neighbor(g, tx, ty, 'd'), l: _neighbor(g, tx, ty, 'l'), r: _neighbor(g, tx, ty, 'r') };
  if (n.u === 'x') { _px16(c, 0, 0, 16, 1, pal[4]); _px16(c, 0, 1, 16, 1, pal[3]); }
  if (n.l === 'x') { _px16(c, 0, 0, 1, 16, pal[4]); _px16(c, 1, 0, 1, 16, pal[3]); }
  if (n.r === 'x') { _px16(c, 15, 0, 1, 16, pal[2]); _px16(c, 14, 0, 1, 16, pal[3]); }
  if (n.d === 'x') { _px16(c, 0, 14, 16, 2, pal[2]); _px16(c, 0, 15, 16, 1, pal[7]); _px16(c, 0, 13, 16, 1, pal[3]); }
}
function _drawStainedGlass(ctx, cx, top, w, h) {
  ctx.save();
  ctx.fillStyle = '#0c0e20'; ctx.fillRect(cx - w / 2 - 3, top, w + 6, h + 4);
  ctx.fillStyle = '#b28d55'; ctx.fillRect(cx - w / 2 - 1, top, w + 2, 2);
  ctx.beginPath(); ctx.moveTo(cx - w / 2, top + 16); ctx.lineTo(cx, top - 4); ctx.lineTo(cx + w / 2, top + 16); ctx.lineTo(cx + w / 2, top + h); ctx.lineTo(cx - w / 2, top + h); ctx.closePath();
  ctx.fillStyle = '#182341'; ctx.fill(); ctx.clip();
  const palette = ['#324d80', '#4b8a9e', '#7e4b83', '#b16a65', '#d5a859', '#394b87', '#487f78', '#26375e', '#c48d59'];
  const cols = Math.floor(w / 5), rows = Math.floor((h - 8) / 5);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    ctx.fillStyle = palette[(i + j * 2) % palette.length]; ctx.globalAlpha = 0.76 + _hash(i, j, 5) * 0.22;
    ctx.fillRect(cx - w / 2 + i * 5 + 1, top + 12 + j * 5 + 1, 4, 4);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#11162d'; ctx.lineWidth = 1;
  for (let i = 0; i <= cols; i++) { ctx.beginPath(); ctx.moveTo(cx - w / 2 + i * 5, top); ctx.lineTo(cx - w / 2 + i * 5, top + h); ctx.stroke(); }
  for (let j = 0; j <= rows; j++) { ctx.beginPath(); ctx.moveTo(cx - w / 2, top + 10 + j * 5); ctx.lineTo(cx + w / 2, top + 10 + j * 5); ctx.stroke(); }
  ctx.fillStyle = '#f3d68e'; ctx.fillRect(cx - 1, top + 19, 2, 10); ctx.fillRect(cx - 5, top + 23, 10, 2);
  ctx.restore();
}

function renderGroundMap(ch, def) {
  const W = def.w, H = def.h, g = def.terrain, theme = def.theme;
  const cv = _mc(W * 32, H * 32), ctx = cv.getContext('2d');
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const t = g[ty][tx];
    const c = _mc(32, 32), x = c.getContext('2d');
    if (theme === 'town' || theme === 'field') {
      const pal = TILE_PAL[theme];
      if (t === '~') _waterTile(x, pal.water, g, tx, ty);
      else if (t === 'B') _bridgeTile(x, pal.wood, g, tx, ty);
      else if (t === '.') _pathTile(x, pal.path, g, tx, ty, theme === 'field');
      else _grassTile(x, pal, tx, ty, t === 'f', theme === 'field');
    } else if (theme === 'library') {
      const pal = TILE_PAL.library;
      if (t === 'W') _wallTileLibrary(x, pal.wall, tx, ty);
      else if (t === 'c') _carpetTileLibrary(x, pal.carpet, g, tx, ty);
      else _floorTileLibrary(x, pal.floor, tx, ty);
    } else if (theme === 'tower') {
      if (t !== 'x') _stoneTileTower(x, TILE_PAL.tower[t === 'c' ? 'lane' : 'stone'], g, tx, ty, t === 'c');
    }
    ctx.drawImage(c, tx * 32, ty * 32);
  }
  if (theme === 'library') for (const wx of [4, 19, 28]) _drawStainedGlass(ctx, wx * 32 + 16, 3, 66, 50);
  if (theme === 'field') {
    for (let i = 0; i < 90; i++) {
      const px = (_hash(i, 3, 17) * W * 32) | 0, py = (_hash(i, 7, 13) * H * 32) | 0;
      const tx = px >> 5, ty = py >> 5;
      if (g[ty] && g[ty][tx] === '.') _px(ctx, px, py, 2, 1, i % 2 ? '#9f8259' : '#e6cd9b');
    }
  }
  return cv;
}

/* ============================================================
 * 世界道具 / 建筑小精灵
 * ============================================================ */
function _png(key, logicalW, logicalH, drawFn) {
  if (_miscCache.has(key)) return _miscCache.get(key);
  const c = _mc(logicalW, logicalH);
  drawFn(c.getContext('2d'));
  const out = _outline(c, '#171626');
  _miscCache.set(key, out);
  return out;
}
function _sprAt(ctx, sprite, cx, bottomY, scale = 2) {
  const w = sprite.width * scale, h = sprite.height * scale;
  ctx.drawImage(sprite, Math.round(cx - w / 2), Math.round(bottomY - h + scale), w, h);
}
function _treeSprite(theme, variant) {
  return _png(`tree|${theme}|${variant}`, 30, 38, (c) => {
    const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
    if (theme === 'field') {
      const P = [
        ['#83412f', '#bd673c', '#df9650', '#f0bd6c', '#59352d'],
        ['#7b6136', '#a78643', '#c8a35b', '#e3c77b', '#514030'],
        ['#7b3a37', '#b04d40', '#dc7f52', '#f0af65', '#522e31']
      ][variant % 3];
      R(14, 25, 3, 12, '#5a3e32'); R(14, 25, 1, 11, '#976c4c'); R(11, 35, 4, 2, '#5a3e32'); R(17, 35, 3, 2, '#5a3e32');
      _ell(c, 15, 24, 11, 7, P[0]); _ell(c, 13, 19, 12, 8, P[1]); _ell(c, 12, 15, 9.5, 7, P[2]);
      _ell(c, 9, 13, 4.5, 3.5, P[3]); _ell(c, 18, 14, 3.5, 3, P[3]);
      R(6, 18, 3, 2, P[3]); R(14, 21, 3, 1, P[3]); R(20, 20, 2, 2, P[0]); R(10, 23, 2, 1, P[0]);
      R(4, 12, 1, 1, '#f4d28a'); R(22, 16, 1, 1, '#f4d28a'); R(16, 9, 1, 1, '#ffe0a0');
    } else {
      R(14, 25, 3, 12, '#5a4339'); R(14, 25, 1, 11, '#967358'); R(11, 35, 4, 2, '#5a4339'); R(17, 35, 3, 2, '#5a4339');
      _ell(c, 15, 24, 11, 7, '#1d4e4b'); _ell(c, 13, 19, 12, 8, '#2f6d5c'); _ell(c, 12, 15, 9.5, 7, '#448268');
      _ell(c, 9, 13, 4.5, 3.6, '#6ca67b'); _ell(c, 18, 14, 3.5, 3, '#6ca67b');
      R(5, 19, 3, 2, '#8fbd82'); R(15, 21, 3, 1, '#5d9b75'); R(21, 20, 2, 2, '#27584f'); R(9, 24, 2, 1, '#1d4e4b');
      if (variant === 1) { R(8, 18, 2, 2, '#eec16e'); R(17, 12, 2, 2, '#eec16e'); R(12, 22, 2, 2, '#eec16e'); }
      R(4, 12, 1, 1, '#a2d9b0'); R(22, 17, 1, 1, '#a2d9b0'); R(16, 8, 1, 1, '#c5efbc');
    }
  });
}
function _rockSprite(theme, variant) {
  return _png(`rock|${theme}|${variant}`, 19, 14, (c) => {
    const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
    if (theme === 'field') {
      _ell(c, 9, 10, 8, 4, '#5e5143'); _ell(c, 8, 8, 6.5, 4.5, '#a28e6d'); _ell(c, 6, 6, 3.5, 2.4, '#c5b085');
      R(3, 10, 4, 2, '#7d6a4e'); R(11, 7, 2, 1, '#ddc58f'); R(13, 11, 2, 1, '#8f7649');
    } else {
      _ell(c, 9, 10, 8, 4, '#455955'); _ell(c, 8, 8, 6.5, 4.5, '#7d8d86'); _ell(c, 6, 6, 3.5, 2.4, '#a7b5a3');
      R(3, 10, 4, 2, '#5c726b'); R(11, 7, 2, 1, '#c4d1b8'); R(13, 11, 2, 1, '#677b66');
    }
  });
}
const HOUSE_PAL = [
  { roof: '#2c6a6e', roofD: '#1c4355', roofL: '#468c88', roofH: '#85b79f', wall: '#d7c6a0', wallD: '#a99d87', beam: '#5b463e', door: '#69463d', gold: '#e8bb6b', sign: 'book' },
  { roof: '#8b4d57', roofD: '#5e3645', roofL: '#b56b67', roofH: '#d79a86', wall: '#bcb9af', wallD: '#8a8e91', beam: '#3d404c', door: '#4f3c3d', gold: '#edc47d', sign: 'mug' },
  { roof: '#a86e44', roofD: '#714837', roofL: '#cd9656', roofH: '#ebba78', wall: '#c9b1af', wallD: '#928089', beam: '#583f45', door: '#533c41', gold: '#f0c77d', sign: 'candle' }
];
function _houseSprite(variant) {
  return _png(`house|${variant}`, 72, 78, (c) => {
    const p = HOUSE_PAL[variant % HOUSE_PAL.length];
    const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
    R(48, 3, 8, 18, p.beam); R(46, 1, 12, 4, p.roofD); R(47, 5, 3, 12, _shade(p.beam, .2)); R(53, 4, 2, 15, _shade(p.beam, -.18));
    _poly(c, [[36, 10], [68, 29], [36, 29]], p.roofD);
    _poly(c, [[36, 1], [4, 30], [68, 30]], p.roofD);
    _poly(c, [[36, 3], [7, 28], [36, 28]], p.roof);
    _poly(c, [[36, 4], [10, 27], [24, 27]], p.roofL);
    R(34, 2, 3, 27, p.roofH);
    for (let y = 10; y < 29; y += 4) {
      R(8 + Math.max(0, (y - 10) * .45), y, 56 - Math.max(0, (y - 10) * .9), 1, p.roofD);
      for (let x = 12 + ((y * 3) % 6); x < 62 - (y - 10); x += 8) R(x, y + 1, 1, 2, p.roofL);
    }
    R(3, 28, 66, 4, p.roofD); R(4, 28, 64, 1, p.roofH); R(6, 31, 60, 2, _shade(p.roofD, -.3));
    R(10, 32, 52, 38, p.wall); R(10, 32, 52, 2, p.wallD); R(55, 34, 7, 36, p.wallD);
    R(14, 35, 2, 38, p.beam); R(33, 34, 2, 38, p.beam); R(55, 35, 2, 37, p.beam); R(10, 54, 52, 2, p.beam);
    R(12, 36, 2, 2, p.gold); R(55, 55, 2, 2, p.gold);
    const win = (wx, wy) => {
      R(wx - 2, wy - 2, 18, 18, p.beam); R(wx, wy, 14, 14, p.gold); R(wx + 1, wy + 1, 5, 5, '#f8dc9f'); R(wx + 8, wy + 1, 5, 5, '#efca83');
      R(wx + 1, wy + 8, 5, 5, '#d9ad69'); R(wx + 8, wy + 8, 5, 5, '#f1cf8b'); R(wx + 6, wy, 2, 14, p.beam); R(wx, wy + 6, 14, 2, p.beam);
      R(wx - 3, wy + 13, 20, 4, p.beam); R(wx - 1, wy + 13, 16, 1, p.roofL);
      for (let i = 0; i < 5; i++) { R(wx - 1 + i * 4, wy + 12, 2, 2, i % 2 ? '#df8f87' : '#f2d38b'); R(wx + i * 4, wy + 14, 1, 2, '#558063'); }
    };
    win(17, 38); win(42, 38);
    _ellRing(c, 36, 62, 7.5, 17, p.beam, 2.2);
    R(31, 58, 10, 17, p.door); R(32, 56, 8, 3, p.door); R(33, 55, 6, 2, '#84604a');
    R(33, 59, 2, 14, _shade(p.door, .12)); R(37, 61, 3, 5, _shade(p.door, -.15)); R(39, 66, 1, 2, p.gold);
    R(28, 72, 16, 4, p.beam); R(24, 74, 24, 4, '#8a8177'); R(25, 75, 22, 1, '#b9ad99');
    R(42, 52, 1, 6, p.beam); R(40, 56, 5, 4, p.gold); R(41, 57, 3, 2, '#fff0b5'); R(40, 60, 5, 1, p.beam);
    const sx = variant === 0 ? 8 : 60;
    R(sx - 5, 29, 1, 8, p.beam); R(sx - 9, 36, 19, 11, p.beam); R(sx - 8, 37, 17, 9, '#e7d6ae');
    if (p.sign === 'book') { R(sx - 6, 39, 6, 5, '#3f9090'); R(sx + 1, 39, 6, 5, '#f2e5c4'); R(sx - 1, 40, 2, 3, p.beam); }
    if (p.sign === 'mug') { R(sx - 4, 39, 7, 6, '#8e5d43'); R(sx + 3, 41, 3, 3, '#8e5d43'); R(sx - 3, 39, 5, 2, '#f2dfb3'); }
    if (p.sign === 'candle') { R(sx - 2, 40, 4, 6, '#f3e3b9'); R(sx - 1, 37, 2, 3, '#ef9e55'); R(sx, 36, 1, 1, '#ffe6a2'); }
    R(58, 68, 5, 5, '#99654b'); R(58, 68, 5, 1, '#c78e62'); R(59, 65, 1, 3, '#5a8e66'); R(61, 64, 1, 4, '#5a8e66'); R(58, 64, 2, 1, '#efb574'); R(62, 64, 2, 1, '#e78c88');
  });
}
function _windmillBodySprite() {
  return _png('windmill|body', 50, 72, (c) => {
    const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
    _poly(c, [[18, 35], [8, 67], [41, 67], [32, 35]], '#9a9384');
    _poly(c, [[20, 35], [11, 66], [39, 66], [31, 35]], '#d5c7a7');
    _poly(c, [[20, 36], [14, 64], [23, 64], [26, 36]], '#e9d9b2');
    _poly(c, [[32, 36], [35, 65], [40, 65], [32, 36]], '#a99a85');
    R(8, 66, 34, 4, '#6e6159'); R(10, 65, 30, 1, '#b3a58e');
    R(14, 35, 2, 32, '#7a604c'); R(34, 35, 2, 32, '#6e5947'); R(11, 49, 29, 1, '#7a604c'); R(10, 57, 31, 2, '#6e5947');
    R(21, 56, 10, 11, '#5b403c'); R(22, 54, 8, 3, '#6e5146'); R(24, 58, 2, 8, '#8a674e'); R(29, 61, 1, 2, '#e4b768');
    R(22, 41, 7, 7, '#6b5143'); R(23, 42, 5, 5, '#f2ca79'); R(25, 42, 1, 5, '#6b5143'); R(23, 44, 5, 1, '#6b5143');
    _poly(c, [[25, 5], [4, 36], [46, 36]], '#543c40');
    _poly(c, [[25, 6], [8, 34], [25, 34]], '#8c514e'); _poly(c, [[25, 6], [18, 34], [25, 34]], '#b0685b');
    R(24, 4, 2, 31, '#d7a561'); R(3, 35, 44, 4, '#43363d'); R(6, 35, 38, 1, '#c49562');
    for (let y = 13; y < 34; y += 5) R(10 + Math.max(0, (34 - y) * .35), y, 32 - Math.max(0, (34 - y) * .7), 1, '#6b4145');
    R(24, 1, 2, 5, '#f0c771'); R(23, 1, 1, 3, '#f3d998');
    R(11, 63, 2, 2, '#df917f'); R(14, 62, 1, 3, '#5a8e66'); R(38, 63, 2, 2, '#edc678');
  });
}
let _decorSprites = null;
function _makeDecorSprites() {
  const S = {};
  S.lamp = _png('decor|lamp', 9, 28, (c) => {
    _px(c, 4, 12, 2, 15, '#4e3d3d'); _px(c, 4, 12, 1, 14, '#a07654'); _px(c, 2, 26, 5, 2, '#3c333b'); _px(c, 4, 22, 2, 1, '#d8aa67');
    _px(c, 2, 4, 5, 10, '#3b333e'); _px(c, 3, 5, 3, 8, '#f1c66d'); _px(c, 4, 6, 2, 6, '#ffecb4'); _px(c, 2, 3, 5, 2, '#ca9d5e'); _px(c, 3, 2, 3, 1, '#eed18d'); _px(c, 1, 13, 7, 2, '#3b333e'); _px(c, 4, 0, 1, 3, '#e7c57e');
    _px(c, 0, 7, 1, 3, '#ffe7a3'); _px(c, 8, 7, 1, 3, '#ffe7a3');
  });
  S.lampBig = _png('decor|lampBig', 24, 42, (c) => {
    const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
    R(8, 39, 8, 2, '#3d384b'); R(9, 35, 6, 4, '#5a5066'); R(10, 27, 4, 9, '#7d6a5d'); R(10, 27, 2, 9, '#b59164'); R(9, 34, 6, 2, '#e0b363');
    R(6, 23, 12, 4, '#5d4f65'); R(7, 22, 10, 1, '#e3bb6d'); R(4, 21, 16, 2, '#3f3c55'); R(5, 20, 14, 1, '#e9c77c');
    _ell(c, 12, 13, 7.5, 8, '#463e5c'); _ell(c, 12, 13, 6.5, 7, '#efc975'); _ell(c, 10.5, 11, 4, 4.5, '#fff0b1');
    R(11, 6, 2, 14, '#fff6cf'); R(5, 12, 14, 2, '#e5b45f'); _ellRing(c, 12, 13, 8.5, 8.5, '#e8c77d', 1);
    R(11, 1, 2, 4, '#f0cc7f'); R(8, 3, 8, 1, '#f0cc7f'); R(10, 0, 4, 1, '#fff0b2');
    R(1, 10, 2, 2, '#f6dd9c'); R(21, 16, 2, 2, '#f6dd9c'); R(2, 17, 1, 1, '#f0c77e'); R(20, 7, 1, 1, '#f0c77e');
    R(12, 29, 1, 4, '#efcc82'); R(7, 30, 10, 1, '#efcc82');
  });
  S.well = _png('decor|well', 26, 26, (c) => {
    const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
    R(8, 5, 2, 13, '#5d453c'); R(16, 5, 2, 13, '#5d453c'); R(10, 6, 6, 2, '#806045');
    _poly(c, [[2, 9], [13, 2], [24, 9]], '#724a46'); _poly(c, [[5, 9], [13, 4], [21, 9]], '#a77455'); R(3, 9, 20, 2, '#4c3b3f'); R(13, 10, 1, 7, '#c29a64');
    _ell(c, 13, 19, 8, 5, '#4a4d5c'); _ell(c, 13, 18, 8, 4.5, '#858785'); _ell(c, 13, 18, 5.5, 2.8, '#1f4b61'); _ell(c, 12, 17, 3, 1, '#3e8290');
    R(5, 21, 16, 3, '#666774'); R(7, 20, 3, 2, '#a2a094'); R(15, 21, 4, 2, '#96958e');
    R(17, 11, 4, 1, '#6d5545'); R(19, 12, 3, 4, '#8b694c'); R(20, 12, 2, 1, '#b28b5d');
  });
  S.sign = _png('decor|sign', 20, 23, (c) => {
    _px(c, 9, 10, 2, 12, '#59443a'); _px(c, 9, 10, 1, 11, '#a67c56'); _px(c, 2, 15, 16, 2, '#c2925c'); _px(c, 5, 21, 10, 2, '#4a3b38');
    _poly(c, [[2, 4], [15, 4], [19, 9], [15, 14], [2, 14]], '#bb8c5d'); _poly(c, [[4, 6], [14, 6], [17, 9], [14, 12], [4, 12]], '#e2c088');
    _px(c, 6, 8, 7, 1, '#785947'); _px(c, 6, 10, 5, 1, '#8c6b55');
  });
  S.boat = _png('decor|boat', 28, 15, (c) => {
    _poly(c, [[1, 8], [4, 13], [23, 13], [27, 8], [21, 10], [7, 10]], '#7b553e'); _poly(c, [[4, 8], [8, 6], [21, 6], [25, 8], [21, 10], [7, 10]], '#b48658');
    _line(c, 14, 1, 14, 8, '#644b3d', 1); _poly(c, [[15, 2], [23, 6], [15, 7]], '#d9c49d'); _px(c, 15, 2, 8, 1, '#a88c69');
    _px(c, 5, 9, 6, 1, '#e1ba80'); _px(c, 17, 9, 4, 1, '#543f39');
  });
  S.chime = _png('decor|chime', 18, 34, (c) => {
    _px(c, 8, 5, 2, 25, '#57443b'); _px(c, 8, 5, 1, 24, '#a67b54'); _px(c, 5, 30, 8, 2, '#433637'); _px(c, 2, 8, 14, 2, '#a17650'); _px(c, 3, 6, 12, 1, '#dfb575');
    _line(c, 4, 9, 4, 17, '#d7d5c6', 1); _line(c, 8, 9, 8, 22, '#c39e69', 1); _line(c, 12, 9, 12, 19, '#d7d5c6', 1); _line(c, 15, 9, 15, 16, '#c39e69', 1);
    _ell(c, 4, 19, 2, 2.7, '#d9ba77'); _ell(c, 8, 24, 2, 2.7, '#e7cc8e'); _ell(c, 12, 21, 2, 2.7, '#d9ba77'); _ell(c, 15, 18, 1.6, 2.2, '#e7cc8e');
    _px(c, 3, 29, 2, 1, '#d99d75'); _px(c, 13, 26, 2, 1, '#9fcf87'); _px(c, 1, 3, 1, 1, '#ffe8a2');
  });
  S.standingStone = _png('decor|stone', 19, 31, (c) => {
    _poly(c, [[5, 28], [4, 12], [8, 3], [13, 5], [16, 15], [15, 28]], '#6e756c'); _poly(c, [[7, 26], [6, 13], [9, 5], [12, 7], [14, 16], [13, 26]], '#a4a58e');
    _line(c, 10, 9, 10, 18, '#d8c785', 1); _line(c, 8, 14, 12, 14, '#d8c785', 1); _line(c, 9, 20, 11, 20, '#d8c785', 1); _line(c, 9, 22, 11, 22, '#8b8f7d', 1);
    _px(c, 5, 24, 3, 3, '#77865c'); _px(c, 13, 25, 2, 2, '#77865c'); _px(c, 10, 4, 2, 1, '#c2c4a7');
  });
  S.chandelier = _png('decor|chandelier', 25, 25, (c) => {
    _px(c, 12, 0, 1, 10, '#8a765c'); _px(c, 8, 10, 9, 2, '#c39c60'); _px(c, 11, 12, 3, 7, '#876d52');
    for (let i = 0; i < 5; i++) { const x = 3 + i * 4; _px(c, x, 9 + Math.abs(i - 2), 1, 4, '#e7d2a2'); _px(c, x, 6 + Math.abs(i - 2), 2, 4, '#f2b669'); _px(c, x, 5 + Math.abs(i - 2), 1, 2, '#ffe8a4'); _px(c, x, 13 + (i % 2), 1, 4, '#e9c56e'); }
    _px(c, 2, 12, 21, 1, '#b58f58'); _px(c, 10, 19, 5, 2, '#d9b46c'); _px(c, 12, 21, 2, 3, '#a6d8d2');
  });
  S.bell = _png('decor|bell', 34, 36, (c) => {
    const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
    R(4, 5, 26, 3, '#4d3d3d'); R(6, 8, 3, 24, '#68503e'); R(25, 8, 3, 24, '#513e37'); R(6, 8, 1, 24, '#a37a52'); R(11, 31, 12, 3, '#443839'); R(8, 32, 3, 2, '#3a3037'); R(23, 32, 3, 2, '#3a3037');
    R(16, 8, 2, 7, '#75614c'); _poly(c, [[11, 15], [16, 12], [23, 15], [25, 28], [30, 30], [4, 30], [9, 28]], '#aa8851');
    _poly(c, [[13, 16], [16, 14], [20, 16], [21, 27], [25, 29], [9, 29]], '#d9b56b'); _px(c, 13, 17, 2, 8, '#f1d68f'); _px(c, 21, 17, 2, 9, '#9d7e4e');
    _line(c, 18, 19, 20, 23, '#4a3c4a', 1); _line(c, 20, 23, 17, 26, '#4a3c4a', 1); _line(c, 17, 26, 19, 29, '#4a3c4a', 1);
    _ell(c, 16, 31, 3, 3, '#c9a157'); R(16, 33, 2, 2, '#75563e'); R(11, 29, 3, 1, '#f2d994'); R(22, 29, 4, 1, '#f2d994');
    R(2, 28, 3, 5, '#cfae71'); R(29, 28, 3, 5, '#cfae71'); _px(c, 14, 19, 1, 2, '#8de0d4'); _px(c, 21, 22, 1, 2, '#8de0d4');
  });
  S.candelabra = _png('decor|candelabra', 15, 29, (c) => {
    _px(c, 6, 27, 3, 2, '#4e3e3e'); _px(c, 5, 25, 5, 2, '#b08751'); _px(c, 7, 15, 1, 10, '#9a7a4d'); _px(c, 3, 14, 9, 1, '#dbb465'); _px(c, 2, 11, 1, 4, '#caa05a'); _px(c, 12, 11, 1, 4, '#caa05a');
    for (const x of [2, 7, 12]) { _px(c, x - 1, 8, 3, 4, '#e8d7ae'); _px(c, x, 4, 2, 4, '#f0a25a'); _px(c, x, 3, 1, 2, '#ffe4a0'); _px(c, x - 2, 12, 5, 1, '#e4bb6e'); }
  });
  S.table = _png('decor|table', 35, 21, (c) => {
    _px(c, 1, 10, 33, 3, '#9d7653'); _px(c, 2, 10, 31, 1, '#d3a974'); _px(c, 4, 13, 3, 7, '#6d513f'); _px(c, 28, 13, 3, 7, '#6d513f'); _px(c, 5, 18, 8, 2, '#4c3b3b'); _px(c, 25, 18, 8, 2, '#4c3b3b');
    _poly(c, [[11, 7], [17, 9], [23, 7], [24, 10], [17, 12], [10, 10]], '#573c49'); _poly(c, [[12, 6], [17, 8], [17, 11], [11, 9]], '#eadcbb'); _poly(c, [[22, 6], [17, 8], [17, 11], [23, 9]], '#f4e8ce');
    _px(c, 14, 8, 2, 1, '#9e8767'); _px(c, 19, 8, 2, 1, '#9e8767'); _px(c, 27, 5, 2, 5, '#e9d3a2'); _px(c, 27, 3, 2, 2, '#f2a253'); _px(c, 28, 2, 1, 1, '#ffe7a5');
  });
  S.altar = _png('decor|altar', 42, 32, (c) => {
    const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
    _poly(c, [[10, 22], [32, 22], [36, 30], [6, 30]], '#494c70'); _poly(c, [[12, 22], [30, 22], [33, 28], [9, 28]], '#777da3'); R(8, 29, 27, 2, '#343956'); R(14, 24, 3, 4, '#c7a56c'); R(25, 24, 3, 4, '#c7a56c');
    _poly(c, [[3, 15], [19, 20], [21, 12], [8, 8]], '#d4bd8d'); _poly(c, [[39, 15], [23, 20], [21, 12], [34, 8]], '#e5d1a1');
    _poly(c, [[2, 13], [19, 18], [21, 10], [8, 5]], '#f4ecd8'); _poly(c, [[40, 13], [23, 18], [21, 10], [34, 5]], '#fff8e7');
    _poly(c, [[19, 18], [21, 10], [23, 18], [21, 23]], '#bca57c'); R(20, 11, 1, 11, '#927c62');
    _line(c, 6, 9, 15, 12, '#cfc0a1', 1); _line(c, 27, 12, 36, 9, '#d9caaa', 1); _line(c, 8, 12, 15, 14, '#d7c8a8', 1); _line(c, 27, 14, 34, 12, '#e1d3b4', 1);
    _px(c, 21, 3, 1, 5, '#f3d385'); _px(c, 19, 5, 5, 1, '#f3d385'); _px(c, 20, 4, 3, 1, '#fff1b8'); _px(c, 21, 4, 1, 3, '#fff1b8');
    _px(c, 4, 15, 2, 1, '#e5bd6e'); _px(c, 36, 15, 2, 1, '#e5bd6e'); _px(c, 14, 8, 1, 1, '#fff6c7'); _px(c, 30, 9, 1, 1, '#fff6c7');
  });
  S.starLamp = _png('decor|starLamp', 15, 29, (c) => {
    _line(c, 7, 10, 7, 25, '#8e8bb4', 1); _ellRing(c, 7.5, 12, 5, 6, '#e9c981', 1); _poly(c, [[7.5, 5], [11, 12], [7.5, 19], [4, 12]], '#b7d6ec');
    _poly(c, [[7.5, 7], [9, 12], [7.5, 17], [6, 12]], '#f8e5ad'); _px(c, 7, 10, 1, 4, '#ffffff'); _px(c, 7, 26, 3, 2, '#5d5b84'); _px(c, 4, 12, 2, 2, '#f5d68b'); _px(c, 10, 9, 1, 1, '#fff0b6'); _px(c, 7, 1, 1, 1, '#ffe8a2');
  });
  S.statue = _png('decor|statue', 23, 38, (c) => {
    _px(c, 3, 34, 17, 3, '#3f4265'); _px(c, 5, 31, 13, 3, '#6e7299'); _px(c, 6, 31, 11, 1, '#a7a8c1');
    _poly(c, [[8, 31], [9, 18], [5, 12], [8, 9], [11, 13], [15, 13], [17, 9], [18, 14], [15, 19], [15, 31]], '#7d84a9');
    _poly(c, [[10, 29], [10, 18], [8, 13], [11, 15], [14, 19], [13, 29]], '#a1a7c2');
    _ell(c, 11.5, 8, 3.6, 4, '#aeb5ce'); _ell(c, 11.5, 8.7, 2.6, 3, '#d7d9e2'); _px(c, 10, 8, 1, 2, '#454969'); _px(c, 13, 8, 1, 2, '#454969');
    _px(c, 8, 11, 3, 1, '#e0c077'); _px(c, 12, 11, 3, 1, '#e0c077'); _line(c, 11.5, 17, 11.5, 28, '#d6bd7c', 1); _line(c, 9, 22, 14, 22, '#d6bd7c', 1);
    _px(c, 5, 11, 2, 1, '#a7d7d5'); _px(c, 17, 11, 2, 1, '#a7d7d5');
  });
  S.chestClosed = _png('chest|closed', 19, 17, (c) => {
    const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
    R(2, 8, 15, 7, '#77513e'); R(2, 8, 15, 1, '#e1b565'); R(3, 10, 13, 1, '#956a4a'); R(4, 11, 2, 3, '#e1b565'); R(13, 11, 2, 3, '#e1b565'); R(8, 9, 3, 5, '#edc775'); R(9, 11, 1, 2, '#59413a');
    _ell(c, 9.5, 8, 7.5, 5, '#60463c'); _ell(c, 9.5, 7, 7, 4.5, '#8d6349'); R(3, 6, 12, 1, '#c4915e'); R(5, 4, 8, 1, '#b07d56'); R(9, 1, 1, 2, '#f2cf7c');
  });
  S.chestOpen = _png('chest|open', 19, 20, (c) => {
    const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
    R(2, 11, 15, 7, '#77513e'); R(2, 11, 15, 1, '#e1b565'); R(4, 13, 2, 3, '#e1b565'); R(13, 13, 2, 3, '#e1b565'); R(8, 12, 3, 4, '#edc775'); R(8, 12, 3, 2, '#28243a');
    _ell(c, 9.5, 11.5, 6.5, 2.2, '#251f34'); _px(c, 6, 8, 2, 2, '#a9e3d4'); _px(c, 12, 6, 2, 2, '#f5d487'); _px(c, 9, 5, 2, 2, '#fff0b2');
    _poly(c, [[2, 10], [4, 3], [15, 3], [17, 10], [15, 9], [4, 9]], '#8e644a'); _poly(c, [[4, 5], [15, 5], [16, 8], [3, 8]], '#b68a5d'); R(4, 4, 11, 1, '#e4bb79');
  });
  return S;
}
function _getDecorSprites() { if (!_decorSprites) _decorSprites = _makeDecorSprites(); return _decorSprites; }
function _starSparkle(ctx, x, y, color, phase = 0, size = 1) {
  const k = Math.sin(phase) > 0.25 ? 1 : 0;
  _px(ctx, x, y, size, size, color);
  if (k) { _px(ctx, x - 2, y, 5, 1, color); _px(ctx, x, y - 2, 1, 5, color); }
}
function _windmillBlades(ctx, cx, cy, time) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(time * 0.55);
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.rotate(i * Math.PI / 2);
    _px(ctx, -2, -44, 4, 42, '#5f4c45'); _px(ctx, -1, -42, 2, 39, '#c39a67');
    _px(ctx, -8, -42, 15, 25, '#ead7ad'); _px(ctx, -7, -41, 13, 2, '#b48c61'); _px(ctx, -7, -36, 13, 2, '#c7a477');
    _px(ctx, -7, -31, 13, 2, '#c7a477'); _px(ctx, -7, -26, 13, 2, '#b48c61'); _px(ctx, -7, -22, 13, 2, '#d8ba88'); _px(ctx, -8, -19, 15, 2, '#937458');
    _px(ctx, -1, -42, 2, 25, '#b28c62'); _px(ctx, -8, -42, 2, 25, '#f4e2b8'); _px(ctx, 6, -42, 2, 25, '#b39163');
    ctx.restore();
  }
  _px(ctx, -5, -5, 10, 10, '#4b3b3f'); _px(ctx, -4, -4, 8, 8, '#d8ad6f'); _px(ctx, -2, -2, 4, 4, '#f3d692');
  ctx.restore();
}

/* ============================================================
 * 天空 / 标题画面 / 战斗背景
 * ============================================================ */
const _BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function _hexRGB(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function _rgbHex(r, g, b) { return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join(''); }
function _sampleStops(stops, t) {
  const k = Math.max(0, Math.min(1, t)) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(k)), f = k - i;
  const a = _hexRGB(stops[i]), b = _hexRGB(stops[i + 1]);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
function _ditherSky(ctx, w, h, stops, cell = 2, bands = 18) {
  const sampled = [];
  for (let i = 0; i < bands; i++) sampled.push(_sampleStops(stops, i / (bands - 1)));
  for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) {
    const t = y / (h - 1);
    const bay = (_BAYER[((y / cell | 0) & 3) * 4 + ((x / cell | 0) & 3)] + .5) / 16;
    const idx = Math.max(0, Math.min(bands - 1, Math.floor(t * (bands - 1) + (bay - .5) * .9)));
    const c = sampled[idx];
    ctx.fillStyle = _rgbHex(c[0], c[1], c[2]); ctx.fillRect(x, y, cell, cell);
  }
}
function _cloud(ctx, x, y, w, colors, seed = 1) {
  // colors: [shadow, body, highlight]
  const parts = [];
  for (let i = 0; i < 7; i++) parts.push([x + (i / 6 - .5) * w + (_hash(i, seed, 2) - .5) * w * .12, y + (_hash(i, seed, 5) - .2) * 14, w * (.15 + _hash(i, seed, 7) * .12), 7 + _hash(i, seed, 3) * 8]);
  for (const [px, py, rw, rh] of parts) _ell(ctx, px, py + 3, rw, rh, colors[0]);
  for (const [px, py, rw, rh] of parts) _ell(ctx, px, py, rw * .92, rh * .8, colors[1]);
  for (let i = 0; i < 4; i++) _ell(ctx, x + (i / 3 - .5) * w * .55, y - 5 + (_hash(i, seed, 11) - .5) * 4, w * .22, 3.5, colors[2]);
  ctx.fillStyle = colors[0]; ctx.fillRect(Math.round(x - w * .55), Math.round(y + 9), Math.round(w * 1.1), 3);
}
function _drawFloatingIsland(ctx, cx, topY, w, depth, pal, tower = false, seed = 1) {
  // 下方岩石
  ctx.fillStyle = pal.rockDark;
  ctx.beginPath(); ctx.moveTo(cx - w * .47, topY + 2); ctx.lineTo(cx + w * .44, topY + 2);
  ctx.lineTo(cx + w * .34, topY + depth * .36); ctx.lineTo(cx + w * .22, topY + depth * .42);
  ctx.lineTo(cx + w * .12, topY + depth * .7); ctx.lineTo(cx + w * .02, topY + depth * .56);
  ctx.lineTo(cx - w * .09, topY + depth * .99); ctx.lineTo(cx - w * .18, topY + depth * .62);
  ctx.lineTo(cx - w * .28, topY + depth * .73); ctx.lineTo(cx - w * .33, topY + depth * .38);
  ctx.lineTo(cx - w * .45, topY + depth * .3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.rock;
  ctx.beginPath(); ctx.moveTo(cx - w * .39, topY + 4); ctx.lineTo(cx + w * .22, topY + 4);
  ctx.lineTo(cx + w * .14, topY + depth * .35); ctx.lineTo(cx + w * .03, topY + depth * .5);
  ctx.lineTo(cx - w * .08, topY + depth * .78); ctx.lineTo(cx - w * .16, topY + depth * .44);
  ctx.lineTo(cx - w * .27, topY + depth * .35); ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.rockLight; ctx.fillRect(Math.round(cx - w * .31), Math.round(topY + depth * .2), Math.round(w * .2), 2);
  ctx.fillRect(Math.round(cx - w * .08), Math.round(topY + depth * .34), Math.round(w * .17), 2);
  // 草皮
  _ell(ctx, cx, topY, w * .5, 7, pal.rim);
  _ell(ctx, cx, topY - 2.5, w * .47, 6, pal.grass);
  _ell(ctx, cx - w * .12, topY - 5, w * .24, 2.8, pal.grassHi);
  for (let i = 0; i < Math.floor(w / 9); i++) {
    const gx = cx - w * .4 + i * w * .08 + (_hash(i, seed, 3) - .5) * 5;
    _px(ctx, gx, topY - 9 - _hash(i, seed, 7) * 4, 1, 5, pal.grassHi);
  }
  if (tower) {
    const tx = cx + w * .12;
    _px(ctx, tx - 9, topY - 63, 20, 61, pal.towerDark); _px(ctx, tx - 6, topY - 63, 11, 61, pal.tower);
    _px(ctx, tx - 10, topY - 65, 22, 4, pal.towerDark);
    _px(ctx, tx - 3, topY - 77, 5, 13, pal.towerDark); _px(ctx, tx - 4, topY - 80, 7, 4, pal.tower);
    _px(ctx, tx - 2, topY - 88, 1, 8, pal.towerDark);
    _px(ctx, tx - 3, topY - 62, 7, 6, pal.window); _px(ctx, tx - 2, topY - 61, 4, 4, pal.windowHi);
    _px(ctx, tx - 1, topY - 48, 4, 7, pal.window); _px(ctx, tx, topY - 47, 2, 4, pal.windowHi);
    _px(ctx, tx - 1, topY - 34, 4, 6, pal.window); _px(ctx, tx - 10, topY - 38, 3, 8, pal.towerLight);
    _px(ctx, tx - 12, topY - 55, 5, 2, pal.tower); _px(ctx, tx - 12, topY - 52, 3, 2, pal.tower);
    _px(ctx, tx + 8, topY - 44, 15, 2, pal.tower); _px(ctx, tx + 19, topY - 50, 4, 8, pal.tower);
  }
}
let _titleBg = null;
function _buildTitleBackdrop() {
  if (_titleBg) return _titleBg;
  const W = 480, H = 270, cv = _mc(W, H), c = cv.getContext('2d');
  _ditherSky(c, W, H, ['#050e21', '#091831', '#132747', '#253459', '#4a3d66', '#87566d', '#cf7a73', '#eba387'], 2, 22);
  // 星星
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(_hash(i, 3, 2) * W), y = Math.floor(_hash(i, 7, 4) * 150);
    const b = _hash(i, 1, 9);
    _px(c, x, y, b > .88 ? 2 : 1, b > .88 ? 2 : 1, b > .6 ? '#f6e6b9' : b > .3 ? '#c2cbe8' : '#8a9fc9');
  }
  // 月亮与月晕
  for (let i = 3; i >= 1; i--) { c.globalAlpha = .055 * (4 - i); _ell(c, 372, 72, 45 + i * 8, 45 + i * 8, '#f8dc9f'); }
  c.globalAlpha = 1;
  _ell(c, 372, 72, 39, 39, '#d6c398'); _ell(c, 370, 70, 36, 36, '#f3e4ba'); _ell(c, 366, 65, 31, 31, '#faedc7');
  _ell(c, 355, 57, 8, 6, '#e7d6ab'); _ell(c, 382, 84, 7, 9, '#e4d2a8'); _ell(c, 392, 55, 4, 3, '#e1cfa5'); _ell(c, 353, 88, 4, 3, '#e7d8b0');
  _px(c, 348, 72, 2, 2, '#e8d7ae'); _px(c, 377, 64, 2, 2, '#e8d7ae');
  // 云层与远山
  _cloud(c, 155, 110, 130, ['#242e56', '#343d65', '#595a80'], 3);
  _cloud(c, 420, 134, 150, ['#292e55', '#45466b', '#74627e'], 5);
  _cloud(c, 290, 190, 200, ['#3b3359', '#624963', '#9b646f'], 8);
  _cloud(c, 90, 176, 160, ['#262f52', '#3a3c60', '#68516d'], 6);
  // 远方的浮空岛
  const palFar = { rockDark: '#1a2747', rock: '#23385a', rockLight: '#375272', rim: '#244556', grass: '#2e5c6a', grassHi: '#4f8984', towerDark: '#0f1a35', tower: '#182b4b', towerLight: '#284566', window: '#e9c273', windowHi: '#fff1b2' };
  _drawFloatingIsland(c, 231, 126, 65, 55, palFar, false, 12);
  _drawFloatingIsland(c, 444, 152, 58, 46, palFar, false, 17);
  const palMain = { rockDark: '#17223f', rock: '#233658', rockLight: '#3c5675', rim: '#1e4656', grass: '#29626a', grassHi: '#5b9e92', towerDark: '#0e1932', tower: '#182b4b', towerLight: '#2c4a67', window: '#f0c474', windowHi: '#fff0ad' };
  _drawFloatingIsland(c, 364, 150, 142, 80, palMain, true, 4);
  // 岛上细瀑
  for (let y = 151; y < 227; y++) {
    const xx = 405 + Math.round(Math.sin(y * .17) * 2);
    _px(c, xx, y, 3, 1, y % 9 < 6 ? '#a7dfd7' : '#6eafbb'); _px(c, xx + 1, y, 1, 1, '#e2f3dc');
  }
  _px(c, 402, 148, 12, 2, '#a6e3d5'); _ell(c, 405, 229, 8, 2, '#8bc6c5');
  // 飞鸟 / 纸鸟
  for (const [bx, by, bs] of [[134, 78, 1], [154, 87, 1], [184, 68, 1], [311, 52, 1], [432, 91, 1]]) {
    _px(c, bx, by, 2, 1, '#182543'); _px(c, bx + 2, by - 1, 2, 1, '#182543'); _px(c, bx - 2, by - 1, 2, 1, '#182543'); _px(c, bx + 4, by, 2, 1, '#182543');
  }
  // 前景崖壁
  c.fillStyle = '#0d1b2d'; c.beginPath(); c.moveTo(0, 240);
  for (let x = 0; x <= 340; x += 20) c.lineTo(x, 236 + Math.sin(x * .05) * 4 + _hash(x, 3, 2) * 3);
  c.lineTo(324, 270); c.lineTo(0, 270); c.closePath(); c.fill();
  c.fillStyle = '#142f42'; c.beginPath(); c.moveTo(322, 234); c.lineTo(480, 213); c.lineTo(480, 270); c.lineTo(310, 270); c.closePath(); c.fill();
  // 草地边沿
  for (let x = 0; x < 340; x += 2) {
    if (x > 214 && x < 302) continue;
    const yy = 236 + Math.sin(x * .05) * 4;
    _px(c, x, yy, 2, 2, '#1b4b55'); if (_hash(x, 3, 7) > .35) _px(c, x, yy - 2, 1, 3, '#2c6a6c');
    if (_hash(x, 1, 5) > .72) _px(c, x, yy - 4, 1, 2, '#6a9e8f');
  }
  for (let x = 324; x < 480; x += 2) {
    const yy = 235 + (x - 322) * (-21 / 158);
    _px(c, x, yy, 2, 2, '#204b58'); if (_hash(x, 9, 1) > .45) _px(c, x, yy - 2 - _hash(x, 2, 4) * 2, 1, 4, '#357477');
    if (_hash(x, 7, 3) > .8) _px(c, x, yy - 5, 1, 2, '#8cb19a');
  }
  // 崖壁纹理
  for (let i = 0; i < 50; i++) {
    const x = (_hash(i, 3, 9) * 480) | 0, y = 244 + (_hash(i, 5, 1) * 24) | 0;
    _px(c, x, y, 4 + (i % 7), 1, i % 3 === 0 ? '#1e3d4f' : '#091523');
  }
  // 左侧坐台暗色岩石
  _ell(c, 148, 259, 70, 10, '#122a3c'); _px(c, 78, 255, 140, 2, '#25495b');
  // 巨大打开的书
  _poly(c, [[215, 243], [259, 255], [302, 241], [282, 260], [252, 270], [212, 255]], '#443038');
  _poly(c, [[216, 236], [252, 247], [264, 240], [260, 254], [222, 248]], '#dfd0ae');
  _poly(c, [[264, 238], [302, 235], [299, 250], [264, 257], [260, 244]], '#f1e5c8');
  _poly(c, [[220, 238], [249, 247], [255, 244], [225, 244]], '#f6ecd3');
  _line(c, 264, 243, 264, 256, '#9a8569', 1); _px(c, 260, 258, 5, 2, '#322b3e');
  for (let i = 0; i < 4; i++) { _px(c, 228 + i * 2, 243 + i, 16 - i, 1, '#bfa986'); _px(c, 271, 240 + i * 3, 22, 1, '#c9b696'); }
  // 主角与小页
  drawFigureSprite(c, 'you', 402, 232, 'up', 0, 3, true);
  const paper = paperSpriteCanvas(0); c.drawImage(paper, 439, 181, paper.width * 1.55, paper.height * 1.55);
  // 小小提灯光晕
  for (let i = 3; i >= 1; i--) { c.globalAlpha = .05 * i; _ell(c, 426, 214, 10 + i * 6, 10 + i * 6, '#ffd17e'); }
  c.globalAlpha = 1;
  // 近景草叶剪影
  for (let i = 0; i < 36; i++) {
    const x = _hash(i, 7, 13) > .5 ? 316 + _hash(i, 1, 3) * 164 : 2 + _hash(i, 1, 3) * 305;
    const baseY = x > 315 ? 236 + (x - 322) * (-21 / 158) : 238 + Math.sin(x * .05) * 3;
    const hh = 3 + _hash(i, 5, 4) * 7;
    if (x > 370 && x < 440) continue;
    _line(c, x, baseY, x + (_hash(i, 8, 8) - .5) * 5, baseY - hh, '#2b6267', 1);
  }
  _titleBg = cv;
  return cv;
}
function _titlePage(ctx, x, y, s, rot, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
  const w = 11 * s, h = 8 * s;
  _px(ctx, -w / 2 + 2, -h / 2 + 2, w, h, 'rgba(15,20,40,.25)');
  _px(ctx, -w / 2, -h / 2, w, h, '#f2e7cb'); _px(ctx, -w / 2, h / 2 - 1, w, 1, '#bca988');
  _px(ctx, -w / 2 + 2, -h / 2 + 2, w * .55, 1, '#a8987a'); _px(ctx, -w / 2 + 2, -h / 2 + 4, w * .7, 1, '#c3b392'); _px(ctx, -w / 2 + 2, -h / 2 + 6, w * .4, 1, '#c3b392');
  ctx.restore();
}
function drawTitleScene(ctx, time) {
  const bg = _buildTitleBackdrop();
  ctx.drawImage(bg, 0, 0);
  // 星星闪烁
  for (let i = 0; i < 22; i++) {
    const x = 8 + _hash(i, 2, 8) * 330, y = 6 + _hash(i, 7, 2) * 110;
    if (Math.sin(time * 1.4 + i * 2.3) > 0.72) {
      const s = Math.sin(time * 2 + i) > 0 ? 1 : 0;
      _px(ctx, x, y, 2, 2, '#fff2c5'); if (s) { _px(ctx, x - 2, y, 6, 1, 'rgba(255,236,177,.75)'); _px(ctx, x, y - 2, 1, 6, 'rgba(255,236,177,.75)'); }
    }
  }
  // 从书中飘向月亮的书页
  for (let i = 0; i < 17; i++) {
    const ph = _hash(i, 3, 9), sp = .034 + _hash(i, 1, 4) * .03;
    const t = (time * sp + ph) % 1;
    const sway = Math.sin(t * 8 + ph * 15) * (14 + 44 * t), rise = Math.pow(t, .86);
    let x = 263 + sway + (t > .55 ? (t - .55) * (i % 2 ? 135 : -80) : 0), y = 236 - rise * 166 - Math.sin(t * 5 + ph) * 6;
    if (i % 5 === 0) { x = 263 + (t - .5) * 135 + Math.sin(t * 8 + ph) * 10; y = 233 - rise * 142 + Math.cos(t * 7 + ph) * 14; }
    const alpha = t < .09 ? t / .09 : t > .9 ? (1 - t) / .1 : 1;
    _titlePage(ctx, x, y, (.6 + .7 * t) * (i % 3 === 0 ? 1.15 : 1), Math.sin(t * 7 + ph * 8) * 1.0 + t * 1.3, alpha);
  }
  // 月光下的浮尘与萤火
  for (let i = 0; i < 34; i++) {
    const px = 30 + _hash(i, 2, 9) * 410, py = 146 + _hash(i, 3, 7) * 104 + Math.sin(time * .8 + i) * 4;
    const a = .25 + .55 * (0.5 + 0.5 * Math.sin(time * 1.5 + i * 2.1));
    ctx.globalAlpha = a; _px(ctx, px, py, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1, i % 3 === 0 ? '#ffe6a1' : '#b5e3d0');
  }
  ctx.globalAlpha = 1;
  // 飘动的书页在近景再加两片
  _titlePage(ctx, 242 + Math.sin(time * .6) * 8, 247 + Math.sin(time * 1.1) * 2, .75, -.4 + Math.sin(time * .5) * .15, .95);
  // 暗角
  const grad = ctx.createLinearGradient(0, 0, 480, 0);
  grad.addColorStop(0, 'rgba(4,8,20,.55)'); grad.addColorStop(.42, 'rgba(4,8,20,.22)'); grad.addColorStop(.68, 'rgba(4,8,20,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 480, 270);
}

/* ---------------- 战斗背景 ---------------- */
const _battleBgCache = new Map();
function _battleBgCanvas(chapter) {
  if (_battleBgCache.has(chapter)) return _battleBgCache.get(chapter);
  const W = 480, H = 270, cv = _mc(W, H), c = cv.getContext('2d');
  if (chapter === 1) {
    _ditherSky(c, W, H, ['#0d1831', '#172b4a', '#344363', '#6d536e', '#b27071', '#e3a27d'], 2, 18);
    for (let i = 0; i < 66; i++) _px(c, _hash(i, 2, 4) * W, _hash(i, 7, 2) * 120, _hash(i, 3, 8) > .8 ? 2 : 1, 1, '#efddb7');
    _ell(c, 365, 66, 31, 31, '#d8c198'); _ell(c, 363, 64, 27, 27, '#f1dfb2');
    _cloud(c, 110, 92, 150, ['#273251', '#424a69', '#6e5d78'], 4); _cloud(c, 390, 128, 150, ['#393754', '#665267', '#9b6772'], 5);
    _drawFloatingIsland(c, 382, 139, 116, 48, { rockDark: '#172640', rock: '#293a53', rockLight: '#41556d', rim: '#223f4f', grass: '#375a59', grassHi: '#668579', towerDark: '#13233a', tower: '#233852', towerLight: '#3c566d', window: '#efc16c', windowHi: '#fff0ae' }, true, 9);
    // 镇子的剪影
    c.fillStyle = '#162b3e'; c.beginPath(); c.moveTo(0, 195); c.lineTo(0, 236); c.lineTo(480, 236); c.lineTo(480, 197);
    for (let i = 0; i < 12; i++) { const x = i * 43 + 8, hh = 16 + _hash(i, 2, 3) * 20; c.lineTo(x + 20, 198 - hh); c.lineTo(x + 44, 198); }
    c.closePath(); c.fill();
    for (let i = 0; i < 10; i++) { const x = 18 + i * 46, y = 204 + _hash(i, 4, 9) * 11; _px(c, x, y, 4, 5, i % 3 === 0 ? '#f2c06a' : '#a27d5b'); }
    c.fillStyle = '#0e2230'; c.fillRect(0, 232, 480, 38);
    c.fillStyle = '#1c3f44'; c.fillRect(0, 228, 480, 5);
    for (let i = 0; i < 25; i++) _px(c, _hash(i, 4, 3) * W, 224 - _hash(i, 2, 5) * 8, 1, 7, '#2f5d57');
  } else if (chapter === 2) {
    _ditherSky(c, W, H, ['#251f3d', '#4b3150', '#80465a', '#bb6560', '#e1926d', '#f0bd80'], 2, 20);
    for (let i = 0; i < 40; i++) _px(c, _hash(i, 2, 4) * W, _hash(i, 7, 2) * 95, 1, 1, '#f4d5a3');
    for (let i = 4; i >= 1; i--) { c.globalAlpha = .06 * i; _ell(c, 356, 113, 28 + i * 9, 28 + i * 9, '#ffd28f'); } c.globalAlpha = 1;
    _ell(c, 356, 113, 32, 32, '#e8a06f'); _ell(c, 354, 111, 28, 28, '#f6c685'); _ell(c, 350, 106, 22, 22, '#ffe1a3');
    _cloud(c, 90, 94, 180, ['#4c334f', '#754c5e', '#a76d70'], 2); _cloud(c, 415, 146, 170, ['#4e334e', '#88545d', '#c27e72'], 6);
    // 遠山
    c.fillStyle = '#4a344d'; c.beginPath(); c.moveTo(0, 199); for (let x = 0; x <= 480; x += 30) c.lineTo(x, 182 + Math.sin(x * .035 + 1) * 15 - (x > 260 ? Math.sin((x - 260) * .02) * 12 : 0)); c.lineTo(480, 235); c.lineTo(0, 235); c.closePath(); c.fill();
    // 风车剪影
    c.fillStyle = '#30293e'; c.beginPath(); c.moveTo(392, 203); c.lineTo(403, 127); c.lineTo(419, 127); c.lineTo(431, 203); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(409, 112); c.lineTo(389, 131); c.lineTo(433, 131); c.closePath(); c.fill();
    c.fillStyle = '#8c535c'; c.fillRect(406, 156, 7, 10); _px(c, 407, 158, 5, 5, '#efbd77'); _px(c, 408, 189, 13, 14, '#1e2238');
    c.save(); c.translate(411, 134);
    for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); _px(c, -2, -58, 4, 55, '#352b3e'); _px(c, -7, -56, 14, 30, '#edc994'); _px(c, -7, -51, 14, 1, '#a9886e'); _px(c, -7, -45, 14, 1, '#a9886e'); _px(c, -7, -39, 14, 1, '#a9886e'); }
    c.restore(); _px(c, 407, 130, 8, 8, '#3e2d3d'); _px(c, 409, 132, 4, 4, '#e5b772');
    // 秋林与金色草海
    for (let i = 0; i < 24; i++) { const x = _hash(i, 3, 8) * W, y = 212 + _hash(i, 5, 3) * 11; _ell(c, x, y, 15 + _hash(i, 1, 5) * 14, 10 + _hash(i, 7, 4) * 6, i % 3 ? '#6d3e3a' : '#8d5039'); }
    c.fillStyle = '#5d4432'; c.fillRect(0, 230, W, 40); c.fillStyle = '#a47847'; c.fillRect(0, 228, W, 5);
    for (let i = 0; i < 160; i++) {
      const x = _hash(i, 5, 7) * W, y = 232 + _hash(i, 2, 6) * 36; _line(c, x, y, x + (_hash(i, 3, 4) - .5) * 6, y - 7 - _hash(i, 9, 1) * 9, i % 4 === 0 ? '#dcae64' : '#bf8e50', 1);
    }
  } else if (chapter === 3) {
    _bandGradient(c, 0, 0, W, H, ['#121327', '#1b1b34', '#25233f', '#191b31']);
    // 巨大的拱窗与彩光
    for (const wx of [108, 358]) {
      c.fillStyle = '#0c0e20'; c.fillRect(wx - 54, 8, 108, 165);
      c.beginPath(); c.moveTo(wx - 49, 34); c.lineTo(wx, 0); c.lineTo(wx + 49, 34); c.lineTo(wx + 49, 163); c.lineTo(wx - 49, 163); c.closePath(); c.fillStyle = '#192b4a'; c.fill();
      c.save(); c.clip();
      for (let j = 0; j < 17; j++) for (let i = 0; i < 10; i++) {
        const cols = ['#29446e', '#3f758f', '#6a4983', '#a6596c', '#d3a258', '#385586']; c.fillStyle = cols[(i + j * 2) % cols.length]; c.globalAlpha = .56 + _hash(i, j, wx) * .24; c.fillRect(wx - 45 + i * 9, 14 + j * 9, 8, 8);
      }
      c.globalAlpha = 1; c.strokeStyle = '#11152c'; c.lineWidth = 2;
      for (let x = -45; x <= 45; x += 9) { c.beginPath(); c.moveTo(wx + x, 0); c.lineTo(wx + x, 170); c.stroke(); }
      for (let y = 14; y < 170; y += 9) { c.beginPath(); c.moveTo(wx - 50, y); c.lineTo(wx + 50, y); c.stroke(); }
      c.fillStyle = '#f1d38a'; c.fillRect(wx - 3, 64, 6, 36); c.fillRect(wx - 20, 80, 40, 6);
      c.restore();
      c.strokeStyle = '#9b7c54'; c.lineWidth = 3; c.strokeRect(wx - 53, 9, 106, 158);
      // 光束
      c.save(); c.globalAlpha = .065; c.fillStyle = '#9ec8db'; c.beginPath(); c.moveTo(wx - 40, 24); c.lineTo(wx + 40, 24); c.lineTo(wx + 135, 270); c.lineTo(wx - 5, 270); c.closePath(); c.fill(); c.restore();
    }
    // 书架侧影
    c.fillStyle = '#101327'; c.fillRect(0, 58, 58, 190); c.fillRect(422, 58, 58, 190);
    for (let s = 0; s < 2; s++) for (let y = 70; y < 232; y += 32) { const bx = s ? 422 : 0; c.fillStyle = '#3a2b35'; c.fillRect(bx, y, 58, 4); for (let i = 0; i < 13; i++) { const bh = 14 + _hash(i, y, s) * 10; _px(c, bx + 3 + i * 4, y - bh, 3, bh, ['#6e4b55', '#3c5c66', '#8a6d4d', '#574463', '#8f5747'][(i + s) % 5]); } }
    // 地面与倒影
    c.fillStyle = '#1e1c32'; c.fillRect(0, 226, W, 44); c.fillStyle = '#332a44'; c.fillRect(0, 225, W, 4);
    for (let i = 0; i < 16; i++) { _px(c, i * 31, 234 + (i % 3) * 8, 18, 2, '#2b2942'); }
    _poly(c, [[166, 270], [200, 229], [282, 229], [327, 270]], '#522e45'); _poly(c, [[188, 270], [211, 229], [267, 229], [297, 270]], '#683647');
    _line(c, 228, 229, 212, 270, '#bf9357', 2); _line(c, 252, 229, 278, 270, '#bf9357', 2);
    // 漂浮的尘埃与书页
    for (let i = 0; i < 24; i++) { const x = _hash(i, 5, 2) * W, y = 60 + _hash(i, 1, 4) * 150; _px(c, x, y, _hash(i, 2, 8) > .7 ? 3 : 1, 2, i % 3 === 0 ? '#e5c985' : '#7a9cb1'); }
  } else {
    _ditherSky(c, W, H, ['#060d22', '#0c1934', '#16284a', '#27335d', '#3e386d', '#634b7a'], 2, 22);
    for (let i = 0; i < 170; i++) { const x = _hash(i, 2, 4) * W, y = _hash(i, 8, 2) * 188; _px(c, x, y, _hash(i, 3, 7) > .86 ? 2 : 1, _hash(i, 3, 7) > .86 ? 2 : 1, i % 5 === 0 ? '#f2d99d' : i % 3 === 0 ? '#aabfe3' : '#768bbb'); }
    // 星河
    for (let i = 0; i < 90; i++) { const t = i / 90, x = 20 + t * 440, y = 95 - Math.sin(t * 4.6) * 24 + Math.sin(t * 11) * 9; c.globalAlpha = .10 + _hash(i, 4, 4) * .18; _ell(c, x, y, 18 + _hash(i, 1, 3) * 18, 4 + _hash(i, 5, 2) * 3, i % 2 ? '#8c7ac4' : '#5e9bb5'); } c.globalAlpha = 1;
    // 天边的巨大白页
    _poly(c, [[104, 146], [391, 137], [366, 174], [70, 178]], '#2a335a'); _poly(c, [[112, 144], [389, 136], [370, 163], [82, 168]], '#ddd9d1'); _poly(c, [[146, 143], [358, 137], [344, 152], [118, 157]], '#f5f0df');
    _line(c, 128, 152, 334, 144, '#b8b4b0', 1); _line(c, 110, 160, 350, 153, '#c8c3b8', 1);
    // 两侧断柱与浮空石
    const drawPillar = (px, top, hh, flip = 1) => {
      const baseY = 228;
      c.fillStyle = '#272e53'; c.fillRect(px - 14, top + 18, 28, hh - 28);
      c.fillStyle = '#4c5583'; c.fillRect(px - 10, top + 22, 10, hh - 34);
      c.fillStyle = '#353d68'; c.fillRect(px - 19, top + 9, 38, 10); c.fillStyle = '#69739f'; c.fillRect(px - 17, top + 9, 24, 3);
      c.fillStyle = '#2b3259'; c.fillRect(px - 20, baseY - 10, 40, 10); c.fillStyle = '#626b93'; c.fillRect(px - 16, baseY - 10, 25, 3);
      for (let y = top + 32; y < baseY - 14; y += 12) _px(c, px - 7, y, 5, 1, '#343d66');
    };
    drawPillar(46, 106, 122); drawPillar(432, 86, 142);
    // 倒悬的浮岛
    for (const [fx, fy, fw] of [[90, 72, 58], [396, 54, 46], [270, 168, 54]]) {
      _poly(c, [[fx - fw / 2, fy], [fx + fw / 2, fy], [fx + fw * .18, fy + 20], [fx - fw * .15, fy + 14], [fx - fw * .32, fy + 8]], '#232d52');
      _ell(c, fx, fy, fw / 2, 6, '#4b557c'); _ell(c, fx - 5, fy - 2, fw * .26, 3, '#7c86ab');
    }
    // 星台地面
    c.fillStyle = '#1b2544'; c.beginPath(); c.moveTo(0, 229); c.lineTo(W, 229); c.lineTo(W, 270); c.lineTo(0, 270); c.closePath(); c.fill();
    c.fillStyle = '#303b64'; c.beginPath(); c.moveTo(113, 226); c.lineTo(369, 226); c.lineTo(480, 270); c.lineTo(0, 270); c.closePath(); c.fill();
    _line(c, 120, 228, 363, 228, '#c8ac71', 2); _line(c, 200, 229, 144, 270, '#c8ac71', 2); _line(c, 280, 229, 338, 270, '#c8ac71', 2);
    for (let i = 0; i < 18; i++) { _px(c, 30 + _hash(i, 1, 5) * 420, 235 + _hash(i, 3, 2) * 30, 2, 2, '#9089ba'); _px(c, 30 + _hash(i, 7, 9) * 420, 235 + _hash(i, 5, 1) * 30, 1, 1, '#fff0b0'); }
    for (let i = 0; i < 14; i++) { const x = _hash(i, 3, 6) * W, y = 100 + _hash(i, 8, 2) * 108; _px(c, x, y, 3, 2, '#e5cf98'); _px(c, x + 4, y - 2, 2, 1, '#f6e6bd'); }
  }
  // 四周压暗，让前景的角色与界面更清晰
  const g = c.createLinearGradient(0, 170, 0, 270);
  g.addColorStop(0, 'rgba(6,10,23,0)'); g.addColorStop(1, 'rgba(6,10,23,.68)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  _battleBgCache.set(chapter, cv);
  return cv;
}
function drawBattleScene(ctx, chapter, time) {
  ctx.drawImage(_battleBgCanvas(chapter), 0, 0);
  // 动态浮游微粒
  for (let i = 0; i < 20; i++) {
    let x = _hash(i, 3, 14) * 480 + Math.sin(time * .4 + i) * 14;
    let y = _hash(i, 8, 6) * 180 + Math.cos(time * .5 + i * 2) * 8;
    if (chapter === 2) { x = (_hash(i, 1, 3) * 480 + time * (14 + i % 5 * 6)) % 480; y = 140 + _hash(i, 2, 4) * 110 + Math.sin(time * 1.5 + i) * 8; _px(ctx, x, y, 3, 2, i % 2 ? '#e2a85d' : '#c27c4e'); }
    else if (chapter === 3) { y = 40 + ((_hash(i, 2, 8) * 200 - time * 5 + 400) % 200); _px(ctx, x, y, 2, 2, i % 3 === 0 ? '#f0d28a' : '#69a8ba'); }
    else { _px(ctx, x, y, i % 4 === 0 ? 2 : 1, 2, i % 3 === 0 ? '#ffe3a0' : (chapter === 4 ? '#a9bde5' : '#9cd9cd')); }
    ctx.globalAlpha = .5 + .35 * Math.sin(time * 1.2 + i); _px(ctx, x, y, 2, 2, i % 3 === 0 ? '#ffe3a0' : '#c3e6e1'); ctx.globalAlpha = 1;
  }
}

/* ---------------- 书库 / 星台专用大型地块小精灵 ---------------- */
function _bookshelfSprite(variant) {
  const v = variant % 4;
  return _png(`bookshelf|${v}`, 28, 53, (c) => {
    const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
    const wood = '#5b403c', woodHi = '#987052', woodD = '#352c38';
    R(3, 7, 22, 44, woodD); R(4, 8, 20, 42, wood); R(5, 9, 2, 40, woodHi);
    R(2, 5, 24, 4, '#76513f'); R(3, 5, 18, 1, '#b18358'); R(3, 49, 22, 3, '#3d3039'); R(5, 51, 18, 1, '#80604f');
    // 四层书架
    const bookCols = [['#7d4557', '#48707b', '#a1774d', '#764e70', '#a45c4d'], ['#4d6985', '#906f4c', '#714c65', '#ae6d51', '#4f7f78'], ['#bd8252', '#776148', '#6c4669', '#ae5965', '#4b7b78'], ['#906049', '#507b86', '#9c744f', '#764d6a', '#b76e57']];
    for (let row = 0; row < 4; row++) {
      const sy = 11 + row * 9;
      R(4, sy + 8, 20, 2, woodD); R(5, sy + 8, 18, 1, '#a17651');
      for (let i = 0; i < 10; i++) {
        const bh = 5 + ((_hash(i, row, v) * 4) | 0), bw = 2 + (i % 2 === 0 ? 1 : 0), bx = 5 + i * 2;
        const col = bookCols[(row + v) % 4][i % 5];
        R(bx, sy + 8 - bh, bw, bh, col); R(bx, sy + 8 - bh, 1, Math.max(1, bh - 2), _shade(col, .25));
        if (i % 3 === 0) R(bx, sy + 7 - bh, bw, 1, '#e1bf7c');
        if (_hash(i, row, 99 + v) > .86) { R(bx, sy + 7 - bh, 2, bh, col); } // 斜靠的书
      }
      if (row === 1 || row === 3) { R(10 + v, sy + 8, 7, 1, '#c39b65'); }
    }
    if (v === 1) { // 梯子
      _line(c, 21, 10, 16, 49, '#a17c55', 2); _line(c, 25, 10, 20, 49, '#a17c55', 2);
      for (let i = 0; i < 6; i++) _line(c, 21 - i * .8, 15 + i * 6, 25 - i * .8, 15 + i * 6, '#d1aa76', 1);
    } else if (v === 2) {
      _px(c, 11, 29, 6, 8, '#e7d5ad'); _px(c, 11, 29, 1, 8, '#a7815e'); _px(c, 13, 31, 3, 1, '#9d8970'); _px(c, 13, 33, 2, 1, '#9d8970');
    } else if (v === 3) {
      R(20, 2, 3, 5, '#e9d6a5'); R(21, 0, 1, 2, '#f4ac5e'); R(21, 0, 1, 1, '#ffe8a6'); R(18, 5, 7, 1, '#b8955a');
    }
    R(7, 9, 2, 3, '#8a5d48'); R(19, 9, 2, 3, '#8a5d48');
  });
}
function _crystalSprite(variant) {
  const v = variant % 3;
  return _png(`crystal|${v}`, 25, 39, (c) => {
    const col = ['#7d83c2', '#987bc6', '#66a6c0'][v], lite = _shade(col, .36), hi = '#e2efff', dark = _shade(col, -.32), glow = ['#c9e4f1', '#e7cef7', '#c6efec'][v];
    _poly(c, [[12, 1], [18, 13], [16, 34], [9, 37], [6, 18]], dark);
    _poly(c, [[12, 2], [16, 13], [14, 33], [10, 36], [8, 18]], lite);
    _poly(c, [[12, 3], [14, 14], [12, 31], [10, 19]], hi);
    _poly(c, [[5, 15], [9, 18], [10, 37], [3, 35], [2, 25]], col);
    _poly(c, [[5, 16], [7, 20], [7, 34], [4, 33]], lite);
    _poly(c, [[19, 14], [23, 17], [23, 34], [17, 36], [16, 23]], '#555a91');
    _poly(c, [[19, 15], [21, 19], [21, 33], [18, 34]], col);
    _line(c, 11, 8, 12, 28, glow, 1); _line(c, 5, 22, 7, 32, glow, 1); _px(c, 22, 21, 1, 8, glow);
    _px(c, 12, 36, 2, 2, '#292b4d');
    _px(c, 1, 8, 2, 2, glow); _px(c, 22, 7, 2, 2, glow); _px(c, 17, 3, 1, 1, '#fff5d5');
  });
}
function _pillarSprite(variant) {
  const v = variant % 2;
  return _png(`pillar|${v}`, 22, 42, (c) => {
    const R = (x, y, w, h, col) => _px(c, x, y, w, h, col);
    R(4, 37, 15, 4, '#343b61'); R(6, 35, 11, 3, '#5f688f'); R(6, 34, 11, 1, '#949dbd');
    R(7, 10, 9, 26, '#464f78'); R(7, 10, 3, 25, '#7780a5'); R(14, 10, 2, 25, '#30385e');
    R(5, 8, 13, 4, '#6c759c'); R(6, 8, 9, 1, '#a9b1cd'); R(4, 12, 15, 2, '#2d355b');
    if (v === 0) { _poly(c, [[6, 8], [8, 3], [12, 1], [16, 5], [17, 8]], '#4b547d'); _poly(c, [[8, 4], [11, 2], [12, 7]], '#828bb0'); }
    else { _poly(c, [[6, 8], [8, 4], [11, 6], [13, 2], [16, 8]], '#56608a'); _px(c, 9, 4, 3, 1, '#aab1ca'); }
    _line(c, 11, 16, 11, 29, '#e0c27e', 1); _line(c, 9, 19, 13, 19, '#e0c27e', 1); _line(c, 9, 25, 13, 25, '#b7a270', 1);
    R(6, 31, 3, 2, '#74827b'); R(14, 30, 2, 3, '#617d71'); _px(c, 13, 17, 1, 2, '#8fdad7');
  });
}
