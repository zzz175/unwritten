/* ============================================================
 * 未竟之页 · UNWRITTEN — 世界、角色与故事数据
 * ============================================================ */

const RARITY_NAME = { 3: 'R', 4: 'SR', 5: 'SSR' };
const RARITY_COLOR = { 3: '#79b7ce', 4: '#b395ec', 5: '#f2c36b' };

const ELEMENTS = {
  '焰': { color: '#ef7a59', dark: '#743b39', label: '炽焰', icon: '火' },
  '潮': { color: '#58b6d8', dark: '#325372', label: '潮汐', icon: '潮' },
  '森': { color: '#73c57d', dark: '#345b46', label: '森语', icon: '森' },
  '星': { color: '#e7c67c', dark: '#66573c', label: '星辉', icon: '星' }
};
const ELEMENT_ADV = { '焰': '森', '森': '潮', '潮': '焰' };
function elementMult(attacker, defender) {
  if (ELEMENT_ADV[attacker] === defender) return 1.35;
  if (ELEMENT_ADV[defender] === attacker) return 0.75;
  return 1;
}

function expToNext(level) { return 60 + level * 40; }
function heroStats(hero, level, resonance = 0) {
  const s = 1 + 0.11 * (level - 1);
  const r = 1 + 0.05 * Math.min(5, resonance || 0);
  return {
    hp: Math.round(hero.base.hp * s * r),
    atk: Math.round(hero.base.atk * s * r),
    def: Math.round(hero.base.def * s * r),
    spd: Math.round(hero.base.spd + (level - 1) * 0.35)
  };
}

/* ---------------- 回声（可唤墨角色） ---------------- */
const HEROES = {
  you: {
    id: 'you', name: '旅人', title: '无页的补页人', rarity: 4, element: '星', role: '均衡',
    gacha: false, art: 'you', order: 0,
    base: { hp: 120, atk: 25, def: 13, spd: 18 },
    basic: '墨刃',
    skill: { name: '补页·墨生', cd: 3, kind: 'strike_heal', power: 1.15, desc: '对单体造成 115% 星辉伤害，并为生命比例最低的队友恢复少量生命。' },
    quote: '我不知道结局该写什么。但我想先听听大家的故事。',
    bio: '从现实世界跌落进旧书的旅人。掌心有一枚万卷灯的灯芯，能唤回被遗忘的名字。'
  },
  milo: {
    id: 'milo', name: '米洛', title: '见习风术士', rarity: 3, element: '森', role: '术士',
    gacha: true, art: 'milo', order: 1, base: { hp: 84, atk: 27, def: 8, spd: 20 }, basic: '风页弹',
    skill: { name: '旋风页', cd: 3, kind: 'aoe', power: 0.68, desc: '掀起一册旋风，对全体敌人造成 68% 森语伤害。' },
    quote: '别、别看我个子小！我念错咒语的时候，连老师都会飞起来！',
    bio: '把咒语抄在课本边角上的见习术士。总想证明，小人物也能写大故事。'
  },
  ron: {
    id: 'ron', name: '罗恩', title: '城门守卫', rarity: 3, element: '焰', role: '守卫',
    gacha: true, art: 'ron', order: 2, base: { hp: 156, atk: 19, def: 17, spd: 10 }, basic: '炽盾撞',
    skill: { name: '守夜之盾', cd: 3, kind: 'strike_shield_self', power: 0.9, selfShieldPct: 0.22, desc: '对单体造成 90% 炽焰伤害，并为自己施加最大生命 22% 的护盾。' },
    quote: '站到我身后。只要这面盾还在，今晚的灯就不会灭。',
    bio: '萤灯镇的老守卫。盾牌上刻满了被他守护过的人的名字，最上面那个是他女儿。'
  },
  eve: {
    id: 'eve', name: '艾芙', title: '提灯少女', rarity: 3, element: '潮', role: '辅助',
    gacha: true, art: 'eve', order: 3, base: { hp: 98, atk: 22, def: 10, spd: 17 }, basic: '灯油星火',
    skill: { name: '萤灯祷告', cd: 3, kind: 'heal_lowest', healAtk: 2.3, healFlat: 20, desc: '为生命比例最低的队友恢复相当于 230% 攻击力 + 20 的生命。' },
    quote: '迷路的时候不要怕。你看，灯还亮着呢。',
    bio: '提着永夜灯的少女。灯里装的不是油，是每个迷路的人曾经许下的愿望。'
  },
  flo: {
    id: 'flo', name: '芙洛', title: '月弩游侠', rarity: 4, element: '潮', role: '射手',
    gacha: true, art: 'flo', order: 4, base: { hp: 98, atk: 34, def: 9, spd: 24 }, basic: '穿月矢',
    skill: { name: '逐月连星', cd: 3, kind: 'multi', power: 0.82, hits: 2, desc: '锁定单体，连射两箭，每箭造成 82% 潮汐伤害。' },
    quote: '月亮只有一个，但追月亮的人，可以有很多个。',
    bio: '在潮汐退去的海岸上练箭的游侠。她相信每一支射偏的箭，都会落在某个想念的人窗前。'
  },
  xian: {
    id: 'xian', name: '绯弦', title: '赤狐剑客', rarity: 4, element: '焰', role: '战士',
    gacha: true, art: 'xian', order: 5, base: { hp: 120, atk: 32, def: 11, spd: 21 }, basic: '狐火斩',
    skill: { name: '狐火三叠', cd: 3, kind: 'multi_burn', power: 0.78, hits: 2, burnTurns: 2, burnPower: 0.3, desc: '对单体连斩两次，每次造成 78% 炽焰伤害，并附加 2 回合灼烧。' },
    quote: '尾巴？这是剑穗。很贵的剑穗。不许摸。',
    bio: '自称赤狐大仙的剑客。嘴硬心软，每次说“最后一次帮忙”之后，都会再多帮一次。'
  },
  zhen: {
    id: 'zhen', name: '榛', title: '森语药师', rarity: 4, element: '森', role: '辅助',
    gacha: true, art: 'zhen', order: 6, base: { hp: 112, atk: 25, def: 12, spd: 16 }, basic: '榛果弹',
    skill: { name: '春息', cd: 3, kind: 'heal_all', healAtk: 1.45, healFlat: 18, desc: '让春风拂过行旅团，为全体队友恢复相当于 145% 攻击力 + 18 的生命。' },
    quote: '药草苦一点，才有把明天熬出来的味道。',
    bio: '背着药篓的采药人。能听懂森林里每一片叶子的咳嗽声，却总是忘记照顾自己。'
  },
  noa: {
    id: 'noa', name: '诺亚', title: '星纹术士', rarity: 4, element: '星', role: '术士',
    gacha: true, art: 'noa', order: 7, base: { hp: 88, atk: 36, def: 8, spd: 18 }, basic: '星屑',
    skill: { name: '星轨坠落', cd: 4, kind: 'aoe', power: 0.98, desc: '翻开星图，对全体敌人造成 98% 星辉伤害。' },
    quote: '星星不是遥不可及的东西。它们只是比较害羞，所以躲得很高。',
    bio: '把整片夜空当作草稿纸的少年术士。他相信每一颗星星都是一句没有寄出的晚安。'
  },
  selene: {
    id: 'selene', name: '瑟兰', title: '白昼骑士', rarity: 5, element: '星', role: '守卫',
    gacha: true, art: 'selene', order: 8, base: { hp: 190, atk: 30, def: 22, spd: 12 }, basic: '晨光斩',
    skill: { name: '破晓誓约', cd: 3, kind: 'aoe_teamshield', power: 0.82, shieldPct: 0.16, desc: '对全体敌人造成 82% 星辉伤害，并为全体队友施加各自最大生命 16% 的护盾。' },
    quote: '黑夜再长，也轮不到它来决定黎明何时到来。',
    bio: '第一个在长夜里举起灯的白昼骑士。她的盔甲有一道旧裂痕，那是用一整个黑夜换来的勋章。'
  },
  artis: {
    id: 'artis', name: '阿尔缇', title: '时砂魔女', rarity: 5, element: '星', role: '术士',
    gacha: true, art: 'artis', order: 9, base: { hp: 106, atk: 42, def: 10, spd: 19 }, basic: '砂之矢',
    skill: { name: '逆砂时计', cd: 3, kind: 'aoe_time', power: 1.02, reduceCd: 1, desc: '对全体敌人造成 102% 星辉伤害，并让其他队友的秘技冷却缩短 1 回合。' },
    quote: '时间不是一条直线。它只是比较擅长假装自己是。',
    bio: '守着倒流沙漏的魔女。她见过无数个结局，却仍然愿意为每一个“第一次”认真鼓掌。'
  },
  hale: {
    id: 'hale', name: '赫尔', title: '烬羽猎王', rarity: 5, element: '焰', role: '战士',
    gacha: true, art: 'hale', order: 10, base: { hp: 134, atk: 44, def: 13, spd: 25 }, basic: '裂羽',
    skill: { name: '焚风终猎', cd: 3, kind: 'execute', power: 2.55, executeBonus: 0.3, desc: '对单体造成 255% 炽焰伤害；目标生命低于 35% 时，伤害额外提高 30%。' },
    quote: '别误会。我追的从来不是猎物，是不肯低头的自己。',
    bio: '从灰烬里走出来的猎王。他的披风由烧不尽的羽毛织成，每一根都记得一次逆风起飞。'
  }
};
const HERO_LIST = ['selene', 'artis', 'hale', 'noa', 'flo', 'xian', 'zhen', 'milo', 'ron', 'eve', 'you'];
const GACHA_POOL = { 3: ['milo', 'ron', 'eve'], 4: ['flo', 'xian', 'zhen', 'noa'], 5: ['selene', 'artis', 'hale'] };

/* ---------------- 敌人 ---------------- */
const ENEMY_DEFS = {
  foam: {
    name: '漏字泡', element: '潮', lv: 1, hp: 60, atk: 13, def: 5, spd: 12, exp: 28, crystals: 60,
    scale: 2.25, desc: '吞掉了几个偏旁的小水泡，圆滚滚的身体里漂着没写完的句子。',
    skills: [
      { name: '空白水花', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '鼓泡泡', kind: 'damage', power: 1.35, target: 'single', cd: 3 }
    ]
  },
  crow: {
    name: '墨羽鸦', element: '森', lv: 2, hp: 74, atk: 15, def: 6, spd: 22, exp: 32, crystals: 65,
    scale: 2.25, desc: '衔着断笔飞行的乌鸦，叫起来像旧书页被风翻开。',
    skills: [
      { name: '啄墨', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '墨羽突袭', kind: 'damage', power: 1.45, target: 'single', cd: 3 }
    ]
  },
  pageworm: {
    name: '吞字兽', element: '森', lv: 3, hp: 500, atk: 23, def: 9, spd: 11, exp: 150, crystals: 600, herbs: 2,
    scale: 3.5, boss: true, desc: '把字句当成点心的巨兽。它并不坏，只是害怕忘记怎么写“妈妈”。',
    skills: [
      { name: '纸页拍击', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '墨汁喷溅', kind: 'damage', power: 0.62, target: 'all', cd: 3 },
      { name: '吞字', kind: 'damage', power: 1.45, target: 'single', cd: 2 }
    ],
    phase: { at: 0.45, atkMult: 1.25, line: '吞字兽更生气了，墨汁从它嘴角溢了出来！' }
  },
  bunny: {
    name: '枯叶兔', element: '森', lv: 4, hp: 116, atk: 24, def: 10, spd: 21, exp: 55, crystals: 85,
    scale: 2.3, desc: '耳朵是两片晒干的枫叶，跳一下，就落下一地秋天。',
    skills: [
      { name: '叶耳拍', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '飞叶踢', kind: 'damage', power: 1.4, target: 'single', cd: 3 }
    ]
  },
  wisp: {
    name: '风铃灵', element: '潮', lv: 4, hp: 102, atk: 25, def: 8, spd: 19, exp: 58, crystals: 90,
    scale: 2.35, desc: '由一声没响完的铃音凝成的小灵，心口有一枚透明的铃铛。',
    skills: [
      { name: '碎铃音', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '安魂铃', kind: 'heal', healPct: 0.16, target: 'lowest', cd: 4 }
    ]
  },
  thorn: {
    name: '棘刺团', element: '森', lv: 5, hp: 164, atk: 24, def: 16, spd: 9, exp: 68, crystals: 100,
    scale: 2.35, desc: '扎满了枯枝和委屈的刺球。你踩到它，它就气鼓鼓地炸开。',
    skills: [
      { name: '尖刺冲撞', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '荆棘爆发', kind: 'damage', power: 0.68, target: 'all', cd: 3 }
    ]
  },
  stalker: {
    name: '无面巡林人', element: '森', lv: 6, hp: 1000, atk: 36, def: 15, spd: 21, exp: 240, crystals: 800, herbs: 2,
    scale: 3.3, boss: true, desc: '戴着白面具的沉默守卫，身上挂着一枚旧风铃。',
    skills: [
      { name: '旧弓弦', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '遗忘之风', kind: 'damage', power: 0.68, target: 'all', cd: 3 },
      { name: '逐猎', kind: 'damage', power: 1.62, target: 'single', cd: 2 }
    ],
    phase: { at: 0.45, atkMult: 1.2, line: '白面具下传来一声叹息。风忽然停了。' }
  },
  eye: {
    name: '校订之眼', element: '星', lv: 7, hp: 152, atk: 33, def: 12, spd: 19, exp: 85, crystals: 120,
    scale: 2.35, desc: '在禁阅区巡游的朱批之眼。被它盯上的句子，都会不由自主地改错。',
    skills: [
      { name: '瞪视', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '朱批', kind: 'damage', power: 1.42, target: 'single', cd: 3 }
    ]
  },
  candle: {
    name: '残烛书灵', element: '焰', lv: 7, hp: 136, atk: 35, def: 10, spd: 18, exp: 90, crystals: 130,
    scale: 2.4, desc: '熄灭之前偷偷读完了一整本禁书的蜡烛，火苗里藏着一只不安分的眼睛。',
    skills: [
      { name: '烛泪弹', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '燎页', kind: 'damage', power: 0.8, target: 'all', cd: 3 }
    ]
  },
  golem: {
    name: '蜡封巨像', element: '焰', lv: 9, hp: 1400, atk: 49, def: 22, spd: 12, exp: 360, crystals: 1000, herbs: 2,
    scale: 3.6, boss: true, desc: '被一层层蜡封住的初稿守卫，胸口封着第三枚书签。',
    skills: [
      { name: '蜡拳', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '蜡封重击', kind: 'damage', power: 1.62, target: 'single', cd: 2 },
      { name: '熔蜡洪流', kind: 'damage', power: 0.72, target: 'all', cd: 3 }
    ],
    phase: { at: 0.45, atkMult: 1.25, line: '蜡壳迸开一道亮缝，巨像胸口的书签发出了鸣响！' }
  },
  echo: {
    name: '失落回声', element: '星', lv: 10, hp: 202, atk: 44, def: 17, spd: 21, exp: 120, crystals: 160,
    scale: 2.6, desc: '没能走到最后一页的回声。它不记得自己是谁，只记得要继续向前。',
    skills: [
      { name: '残响剑', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '回声一闪', kind: 'damage', power: 1.45, target: 'single', cd: 3 }
    ]
  },
  seraph: {
    name: '缄默书灵', element: '星', lv: 10, hp: 186, atk: 48, def: 14, spd: 23, exp: 130, crystals: 170,
    scale: 2.65, desc: '两页翅膀早已泛黄，却仍固执地替空白页守着最后一行字。',
    skills: [
      { name: '羽页切', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '合卷', kind: 'damage', power: 0.8, target: 'all', cd: 3 }
    ]
  },
  warden: {
    name: '缄默校订者', element: '星', lv: 12, hp: 1950, atk: 57, def: 22, spd: 22, exp: 0, crystals: 1200, herbs: 2,
    scale: 3.9, boss: true, desc: '伊岚用尽执念写下的最后一道防线。墨色盔甲里，仍是那个怕告别的孩子。',
    skills: [
      { name: '删改之刃', kind: 'damage', power: 1.0, target: 'single', cd: 0 },
      { name: '校订重刃', kind: 'damage', power: 1.55, target: 'single', cd: 2 },
      { name: '缄默终章', kind: 'damage', power: 0.72, target: 'all', cd: 3 }
    ],
    phases: [
      { at: 0.62, atkMult: 1.18, line: '「还没有……还没到最后一页！」墨色的盔甲裂开，露出里面颤抖的笔尖。' },
      { at: 0.28, atkMult: 1.18, line: '「如果结束意味着忘记——我宁愿永远停在这里！」星台开始摇晃。' }
    ]
  }
};

/* ---------------- 发言者 ---------------- */
const SPEAKERS = {
  you: { name: '旅人', color: '#f4d58b', art: 'you', role: '无页的补页人' },
  xiaoye: { name: '小页', color: '#f5dfb4', special: 'paper', role: '不太重要的一页' },
  azhu: { name: '阿烛婆婆', color: '#f2b778', art: 'npc_azhu', role: '萤灯镇掌灯人' },
  tuanzi: { name: '团子', color: '#f1d49d', art: 'npc_cat', role: '墨灯书屋的猫掌柜' },
  ali: { name: '阿栎', color: '#e5b87a', art: 'npc_ali', role: '点灯学徒' },
  wend: { name: '温德', color: '#efc677', art: 'npc_wend', role: '牧风人' },
  lizi: { name: '栗子', color: '#e99a85', art: 'npc_lizi', role: '铃匠' },
  atika: { name: '阿缇卡', color: '#8bd5c7', art: 'npc_atika', role: '沉钟书库守卷人' },
  zhuzhu: { name: '小烛', color: '#f3b978', art: 'npc_zhuzhu', role: '书库点灯人' },
  yilan: { name: '伊岚', color: '#c6d6ec', art: 'npc_yilan', role: '前代补页人' },
  pageworm: { name: '吞字兽', color: '#9fdfbd', enemy: 'pageworm' },
  stalker: { name: '无面巡林人', color: '#d8dfeb', enemy: 'stalker' },
  golem: { name: '蜡封巨像', color: '#f2c17c', enemy: 'golem' },
  warden: { name: '缄默校订者', color: '#c4cde5', enemy: 'warden' }
};

function say(speaker, text, extra = {}) { return Object.assign({ speaker, text }, extra); }

/* ---------------- 章节与任务阶段 ---------------- */
const CHAPTERS = {
  1: { label: '第一章', name: '萤灯镇', subtitle: '墨灯与旧书', theme: 'town', music: 'town', numeral: 'I' },
  2: { label: '第二章', name: '风铃原', subtitle: '被风吹散的名字', theme: 'field', music: 'field', numeral: 'II' },
  3: { label: '第三章', name: '沉钟书库', subtitle: '被蜡封住的初稿', theme: 'library', music: 'library', numeral: 'III' },
  4: { label: '终章', name: '终章星台', subtitle: '空白书页之前', theme: 'tower', music: 'tower', numeral: 'IV' }
};

const STAGES = {
  c1_find_azhu: { chapter: 1, title: '墨灯初醒', objective: '去镇中心的广场，找阿烛婆婆。', target: { type: 'npc', id: 'azhu' }, tip: 'WASD / 方向键移动，E 或空格交互。' },
  c1_first_pull: { chapter: 1, title: '万卷灯的回声', objective: '打开「唤墨」，累计唤墨 10 次（十连或单抽皆可）。', target: { type: 'gacha' }, tip: '唤墨需要「墨晶」，在右上角或按 G 打开。' },
  c1_beast: { chapter: 1, title: '吞字的野兽', objective: '穿过镇东木桥，在草甸上击败吞字兽。', target: { type: 'enemy', id: 'c1_boss' }, tip: '吞字兽畏惧炽焰。靠近敌人会进入战斗。' },
  c1_leave: { chapter: 1, title: '第一枚书签', objective: '带着「第一折：启程」，前往镇东光门。', target: { type: 'exit', id: 'to_c2' }, tip: '木桥上的墨色屏障已经散去了。' },
  c2_start: { chapter: 2, title: '风铃原', objective: '听听风里残留的声音。', target: null, tip: '' },
  c2_boss: { chapter: 2, title: '无面巡林人', objective: '前往风车台，击败守着第二枚书签的无面巡林人。', target: { type: 'enemy', id: 'c2_boss' }, tip: '北侧古道通向沉钟书库，但先要拿回第二枚书签。' },
  c2_leave: { chapter: 2, title: '第二枚书签', objective: '带着「第二折：迷途」，沿北侧古道前往沉钟书库。', target: { type: 'exit', id: 'to_c3' }, tip: '风车重新转动了。和温德、栗子聊聊再走吧。' },
  c3_start: { chapter: 3, title: '沉钟书库', objective: '在大厅里找到守卷人阿缇卡。', target: null, tip: '' },
  c3_keeper: { chapter: 3, title: '裂钟与守卷人', objective: '在书库大厅找到守卷人阿缇卡，询问第三枚书签。', target: { type: 'npc', id: 'atika' }, tip: '巨大的裂钟挂在主厅上方，书架之间藏着宝箱。' },
  c3_boss: { chapter: 3, title: '禁阅区的蜡封', objective: '进入东侧禁阅区，击败蜡封巨像，取回第三枚书签。', target: { type: 'enemy', id: 'c3_boss' }, tip: '蜡封巨像畏惧潮汐。留意它胸口的亮光。' },
  c3_leave: { chapter: 3, title: '第三枚书签', objective: '带着「第三折：终章」，踏上通往星台的阶梯。', target: { type: 'exit', id: 'to_c4' }, tip: '东侧上方的阶梯已经解开了封条。' },
  c4_start: { chapter: 4, title: '终章星台', objective: '走向星台中央。', target: null, tip: '' },
  c4_warden: { chapter: 4, title: '缄默校订者', objective: '走上终章星台，直面缄默校订者——伊岚。', target: { type: 'enemy', id: 'c4_boss' }, tip: '空白书页就在他身后。星台的各个角落还藏着回声残响。' },
  c4_done: { chapter: 4, title: '未竟之页', objective: '故事已写下句号。与旅伴漫游，或回到空白书页前重温结局。', target: { type: 'altar', id: 'blank_page' }, tip: '你已经可以自由探索终章星台。' }
};

/* ---------------- 结局 ---------------- */
const ENDINGS = {
  home: {
    key: 'home', numeral: 'ENDING I', title: '归页', en: 'THE WAY HOME', color: '#f2c879',
    tagline: '故事结束了。但读故事的人，会一直记得。',
    paragraphs: [
      '你把最后一笔落在书页上，像轻轻合上一扇门。白光漫过星台，小页的告别声被风拉得很长很长。',
      '再睁眼时，窗外刚刚泛起鱼肚白。旧书安静地躺在桌上，书脊上多了一行烫金的小字——《未竟之页》。',
      '你翻开最后一页。纸面上的小页朝你用力挥手，墨弥亚的风铃隔着两个世界，清脆地响了一声。',
      '后来，你总会在最疲惫的夜晚翻开它。每次读到最后，都会想起那群在纸上认真生活过的朋友。\n\n墨弥亚并没有被留在书里。它住进了你的每一个明天。'
    ]
  },
  stay: {
    key: 'stay', numeral: 'ENDING II', title: '同页', en: 'THE NEXT PAGE', color: '#8bd5c7',
    tagline: '这一次，轮到你替墨弥亚把每个平凡的日子认真写下。',
    paragraphs: [
      '你把笔递还给伊岚：“结局不是告别。我们一起，把下一页写完。”星台重新亮起灯，伊岚愣了很久，终于笑出声来。',
      '你们回到风铃原修好了风车，在沉钟书库补全了裂钟，又在萤灯镇广场添了一盏新的灯。',
      '你没能回到原来的世界。但每个黄昏，小页都会叼着刚写好的新故事落到你肩头，催你念给它听。',
      '“今天写什么？”\n“写……一个没有结局的普通日子吧。”\n\n于是风吹过原野，书页翻动，故事继续。'
    ]
  },
  share: {
    key: 'share', numeral: 'ENDING III', title: '共著', en: 'WRITTEN TOGETHER', color: '#c4a8ee',
    tagline: '故事不是一页等待读完的纸，而是一座向所有读者敞开的房子。',
    paragraphs: [
      '你没有落笔。你撕下空白的一页，折成一架纸飞机，把它投向星台之外。',
      '“如果一个结局只能让故事合上，那就不要只写一个结局。”纸飞机穿过云海，落在无数扇亮着灯的窗前。有人开始读，有人开始写，有人替伊岚补上了没说完的那一句。',
      '墨弥亚不再是一本等待读完的书。它成了无数人共同续写的长夜，每一页都留着给下一位读者的空白。',
      '伊岚接过你递来的笔，在扉页写下第一行新字：\n“献给你——翻开这本书的人。”\n\n风从书页间吹过，故事从此有了无数个下一页。'
    ]
  }
};

/* ============================================================
 * 地图构造工具
 * ============================================================ */
function _grid(w, h, c) { return Array.from({ length: h }, () => Array(w).fill(c)); }
function _fill(g, x, y, w, h, c) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
    if (yy >= 0 && yy < g.length && xx >= 0 && xx < g[0].length) g[yy][xx] = c;
  }
}
function _ellipse(g, cx, cy, rx, ry, c) {
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
    if (dx * dx + dy * dy <= 1) g[y][x] = c;
  }
}
function _hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function _rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function _inRects(rects, x, y, pad = 0) {
  for (const r of rects) if (x >= r[0] - pad && x < r[0] + r[2] + pad && y >= r[1] - pad && y < r[1] + r[3] + pad) return true;
  return false;
}
function _scatterTrees(g, seed, count, reserved) {
  const rnd = _rng(seed), h = g.length, w = g[0].length;
  let placed = 0, guard = 0;
  while (placed < count && guard++ < 2000) {
    const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h);
    if (g[y][x] !== ',' && g[y][x] !== 'f') continue;
    if (_inRects(reserved, x, y, 1)) continue;
    let nearTree = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (yy >= 0 && yy < h && xx >= 0 && xx < w && g[yy][xx] === '#') nearTree = true;
    }
    if (nearTree) continue;
    g[y][x] = '#'; placed++;
  }
}
function _borderTrees(g, skipFn, onlyFromComma = true) {
  const h = g.length, w = g[0].length;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!(x <= 1 || y <= 1 || x >= w - 1 || y >= h - 2)) continue;
    if (skipFn && skipFn(x, y)) continue;
    if (!onlyFromComma || g[y][x] === ',' || g[y][x] === 'f') g[y][x] = '#';
  }
}
function _flowers(g, seed, chance = 0.13) {
  const h = g.length, w = g[0].length;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (g[y][x] === ',' && _hash(x, y, seed) < chance) g[y][x] = 'f';
  }
}
function _rows(g) { return g.map(r => r.join('')); }

/* ---------------- 第一章：萤灯镇 ---------------- */
function _buildTownTerrain() {
  const w = 36, h = 22, g = _grid(w, h, ',');
  _ellipse(g, 6.6, 17.1, 4.25, 2.5, '~');
  _fill(g, 22, 0, 2, h, '~');
  _fill(g, 5, 14, 2, 2, 'B');
  _fill(g, 3, 11, 32, 2, '.');
  _fill(g, 13, 9, 7, 6, '.');
  _fill(g, 4, 8, 2, 3, '.');
  _fill(g, 10, 7, 2, 4, '.');
  _fill(g, 16, 7, 2, 2, '.');
  _fill(g, 22, 11, 2, 2, 'B');
  _flowers(g, 11, 0.15);
  const skip = (x, y) => {
    const c = g[y][x];
    if (c === '~' || c === 'B' || c === '.' || c === 'f') return true;
    if (x >= 32 && y >= 9 && y <= 14) return true;
    return false;
  };
  _borderTrees(g, skip);
  // 左侧光门的通路一直延伸到地图边缘
  _fill(g, 34, 11, 1, 2, '.');
  const reserved = [
    [3, 3, 16, 12], [13, 13, 7, 4], [24, 10, 11, 4], [25, 12, 9, 6], [27, 7, 3, 3],
    [2, 12, 11, 8], [28, 9, 7, 3]
  ];
  _scatterTrees(g, 103, 24, reserved);
  const fixedTrees = [[20, 4], [20, 5], [20, 6], [20, 15], [20, 16], [20, 17], [29, 4], [30, 4], [31, 7], [32, 8], [26, 19], [27, 19], [30, 19], [10, 3], [14, 2]];
  for (const [x, y] of fixedTrees) if (x > 1 && x < w - 1 && y > 1 && y < h - 2 && !_inRects(reserved, x, y, 0)) g[y][x] = '#';
  return _rows(g);
}

/* ---------------- 第二章：风铃原 ---------------- */
function _buildFieldTerrain() {
  const w = 36, h = 22, g = _grid(w, h, ',');
  _fill(g, 14, 0, 2, h, '~');
  _ellipse(g, 27.2, 16.4, 3.4, 2.1, '~');
  _fill(g, 0, 11, 21, 2, '.');
  _fill(g, 14, 11, 2, 2, 'B');
  _fill(g, 20, 7, 2, 6, '.');
  _fill(g, 20, 6, 13, 3, '.');
  _fill(g, 32, 7, 2, 2, '.');
  _fill(g, 23, 3, 3, 3, '.'); // 风车前的空地
  _flowers(g, 23, 0.19);
  const skip = (x, y) => {
    const c = g[y][x];
    if (c === '~' || c === 'B' || c === '.' || c === 'f') return true;
    if (x <= 1 && y >= 10 && y <= 13) return true;
    if (x >= 33 && y >= 6 && y <= 9) return true;
    return false;
  };
  _borderTrees(g, skip);
  _fill(g, 0, 11, 2, 2, '.');
  _fill(g, 34, 7, 1, 2, '.');
  const reserved = [
    [0, 10, 14, 4], [14, 9, 8, 5], [19, 5, 15, 5], [25, 2, 8, 5],
    [3, 10, 4, 10], [30, 9, 5, 8], [4, 8, 3, 3], [22, 8, 3, 3], [30, 13, 5, 4]
  ];
  _scatterTrees(g, 211, 42, reserved);
  const fixedTrees = [[10, 6], [11, 7], [11, 16], [17, 16], [18, 17], [23, 18], [24, 19], [30, 19], [33, 18], [29, 13], [31, 12], [7, 3], [8, 4], [17, 3]];
  for (const [x, y] of fixedTrees) if (!_inRects(reserved, x, y, 0) && g[y][x] === ',') g[y][x] = '#';
  return _rows(g);
}

/* ---------------- 第三章：沉钟书库 ---------------- */
function _buildLibraryTerrain() {
  const w = 36, h = 22, g = _grid(w, h, 'W');
  _fill(g, 4, 4, 13, 16, ':');       // 主厅 x4..16 y4..19
  _fill(g, 2, 15, 3, 3, ':');        // 入口走廊
  _fill(g, 17, 4, 2, 16, '#');       // 主厅与禁阅区之间的书架墙
  _fill(g, 17, 10, 2, 2, ':');       // 门洞
  _fill(g, 19, 5, 15, 15, ':');      // 禁阅区
  _fill(g, 25, 2, 7, 2, ':');        // 阶梯前厅
  _fill(g, 19, 4, 15, 1, '#');       // 横隔书架
  _fill(g, 29, 4, 2, 1, ':');        // 通往阶梯的门洞
  // 地毯
  _fill(g, 2, 16, 9, 1, 'c');
  _fill(g, 9, 10, 2, 7, 'c');
  _fill(g, 9, 10, 24, 2, 'c');
  _fill(g, 29, 2, 2, 9, 'c');
  // 书架岛
  const islands = [[5, 5, 2, 3], [11, 5, 2, 3], [5, 12, 2, 3], [12, 12, 2, 3], [21, 6, 2, 3], [25, 6, 2, 3], [31, 6, 2, 3], [21, 13, 2, 3], [25, 13, 2, 3], [31, 13, 2, 3]];
  for (const [x, y, ww, hh] of islands) _fill(g, x, y, ww, hh, '#');
  // 清理几个装饰性凹位
  _fill(g, 3, 13, 2, 2, '#'); // 入口上方的书架
  return _rows(g);
}

/* ---------------- 终章：终章星台 ---------------- */
function _buildTowerTerrain() {
  const w = 34, h = 20, g = _grid(w, h, 'x');
  const plat = (x, y, c = ':') => { if (y >= 0 && y < h && x >= 0 && x < w) g[y][x] = c; };
  // 左侧入口岛
  _fill(g, 2, 14, 8, 5, ':'); _fill(g, 2, 16, 1, 1, 'c');
  plat(2, 14, 'x'); plat(9, 14, 'x'); plat(2, 18, 'x'); plat(9, 18, 'x');
  // 星光桥一
  _fill(g, 8, 15, 5, 3, 'c');
  // 中庭
  _fill(g, 12, 11, 10, 8, ':');
  plat(12, 11, 'x'); plat(12, 12, 'x'); plat(12, 17, 'x'); plat(12, 18, 'x');
  plat(21, 11, 'x'); plat(21, 12, 'x'); plat(21, 17, 'x'); plat(21, 18, 'x');
  _fill(g, 13, 15, 8, 3, 'c');
  // 天梯
  _fill(g, 15, 7, 3, 6, 'c');
  // 中央星台
  _fill(g, 9, 3, 16, 7, ':');
  plat(9, 3, 'x'); plat(10, 3, 'x'); plat(23, 3, 'x'); plat(24, 3, 'x');
  plat(9, 9, 'x'); plat(10, 9, 'x'); plat(23, 9, 'x'); plat(24, 9, 'x');
  _fill(g, 14, 2, 6, 2, ':');
  plat(14, 2, 'x'); plat(19, 2, 'x');
  _fill(g, 15, 2, 3, 8, 'c');
  // 东桥与东侧星空
  _fill(g, 24, 5, 3, 3, 'c');
  _fill(g, 26, 3, 7, 9, ':');
  plat(26, 3, 'x'); plat(32, 3, 'x'); plat(26, 11, 'x'); plat(32, 11, 'x');
  plat(26, 4, 'x'); plat(32, 10, 'x');
  _fill(g, 28, 6, 3, 1, 'c');
  return _rows(g);
}

/* ---------------- 地图定义 ---------------- */
const MAP_DEFS = {
  1: {
    w: 36, h: 22, name: '萤灯镇', theme: 'town', entry: [4, 8], entryFacing: 'right', terrain: _buildTownTerrain(),
    buildings: [
      { type: 'house', variant: 0, x: 3, y: 4, w: 4, h: 4, name: '墨灯书屋' },
      { type: 'house', variant: 1, x: 9, y: 4, w: 4, h: 3, name: '纸灯旅店' },
      { type: 'house', variant: 2, x: 15, y: 3, w: 4, h: 4, name: '烛匠铺' }
    ],
    decor: [
      { type: 'lamp', x: 16.9, y: 10.0, big: true, glow: 92 },
      { type: 'lamp', x: 12.6, y: 10.4, glow: 64 },
      { type: 'lamp', x: 20.4, y: 14.0, glow: 64 },
      { type: 'lamp', x: 4.4, y: 10.8, glow: 56 },
      { type: 'lamp', x: 25.4, y: 10.4, glow: 64 },
      { type: 'lamp', x: 32.4, y: 10.4, glow: 64 },
      { type: 'well', x: 11.4, y: 14.6, solid: 13, label: '老井' },
      { type: 'sign', x: 24.8, y: 10.3 },
      { type: 'boat', x: 8.2, y: 17.2 }
    ],
    npcs: [
      { id: 'azhu', tx: 15, ty: 11, facing: 'down' },
      { id: 'tuanzi', tx: 14, ty: 13, facing: 'left' },
      { id: 'ali', tx: 18, ty: 13, facing: 'down' }
    ],
    chests: [
      { id: 'c1_chest1', tx: 5, ty: 15, reward: { crystals: 160, herb: 1 } },
      { id: 'c1_chest2', tx: 32, ty: 16, reward: { crystals: 200, herb: 1 } }
    ],
    enemies: [
      { id: 'c1_e1', kind: 'foam', tx: 26, ty: 13 },
      { id: 'c1_e2', kind: 'crow', group: ['crow', 'foam'], tx: 28, ty: 8 },
      { id: 'c1_e3', kind: 'foam', group: ['foam', 'foam'], tx: 32, ty: 14 },
      { id: 'c1_boss', kind: 'pageworm', tx: 30, ty: 11, boss: true }
    ],
    exits: [
      { id: 'to_c2', tx: 34, ty: 11, to: 2, name: '风铃原', needsStage: 'c1_leave', locked: '墨色的雾笼罩着镇东光门。先找回第一枚书签吧。' }
    ],
    barrier: { tx: 22, ty: 11, untilStages: ['c1_find_azhu', 'c1_first_pull'] },
    memories: []
  },
  2: {
    w: 36, h: 22, name: '风铃原', theme: 'field', entry: [2, 11], entryFacing: 'right', terrain: _buildFieldTerrain(),
    buildings: [
      { type: 'windmill', x: 26, y: 5, w: 5, h: 3, name: '旧风车' }
    ],
    decor: [
      { type: 'lamp', x: 10.2, y: 10.4, glow: 64 },
      { type: 'lamp', x: 18.8, y: 10.4, glow: 64 },
      { type: 'lamp', x: 22.8, y: 6.3, glow: 64 },
      { type: 'lamp', x: 31.4, y: 6.3, glow: 64 },
      { type: 'sign', x: 19.0, y: 9.6 },
      { type: 'chime', x: 24.2, y: 6.4 },
      { type: 'chime', x: 32.0, y: 9.4 },
      { type: 'standingStone', x: 23.0, y: 8.8 },
      { type: 'standingStone', x: 30.2, y: 9.4 },
      { type: 'standingStone', x: 21.0, y: 15.0 }
    ],
    npcs: [
      { id: 'wend', tx: 5, ty: 10, facing: 'down' },
      { id: 'lizi', tx: 24, ty: 9, facing: 'down' }
    ],
    chests: [
      { id: 'c2_chest1', tx: 4, ty: 17, reward: { crystals: 200, herb: 1 } },
      { id: 'c2_chest2', tx: 32, ty: 15, reward: { crystals: 240, herb: 1 } }
    ],
    enemies: [
      { id: 'c2_e1', kind: 'bunny', tx: 8, ty: 12 },
      { id: 'c2_e2', kind: 'wisp', group: ['wisp', 'bunny'], tx: 17, ty: 10 },
      { id: 'c2_e3', kind: 'thorn', group: ['thorn', 'bunny'], tx: 22, ty: 13 },
      { id: 'c2_e4', kind: 'bunny', group: ['bunny', 'wisp'], tx: 31, ty: 10 },
      { id: 'c2_boss', kind: 'stalker', tx: 31, ty: 9, boss: true }
    ],
    exits: [
      { id: 'to_c3', tx: 33, ty: 7, to: 3, name: '沉钟书库', needsStage: 'c2_leave', locked: '北侧古道被落叶与旧风掩住了。先找回第二枚书签吧。' }
    ],
    memories: []
  },
  3: {
    w: 36, h: 22, name: '沉钟书库', theme: 'library', entry: [2, 16], entryFacing: 'right', terrain: _buildLibraryTerrain(),
    buildings: [],
    decor: [
      { type: 'chandelier', x: 10.5, y: 3.5, glow: 110 },
      { type: 'chandelier', x: 24.5, y: 5.2, glow: 110 },
      { type: 'bell', x: 8.2, y: 4.6, solid: 15, label: '裂钟' },
      { type: 'candelabra', x: 15.4, y: 4.8, glow: 58 },
      { type: 'candelabra', x: 20.0, y: 5.2, glow: 58 },
      { type: 'candelabra', x: 33.0, y: 12.2, glow: 58 },
      { type: 'candelabra', x: 3.3, y: 14.5, glow: 58 },
      { type: 'table', x: 14.4, y: 7.6 },
      { type: 'table', x: 23.4, y: 10.2 },
      { type: 'table', x: 6.0, y: 8.0 }
    ],
    npcs: [
      { id: 'atika', tx: 11, ty: 9, facing: 'down' },
      { id: 'zhuzhu', tx: 14, ty: 17, facing: 'left' }
    ],
    chests: [
      { id: 'c3_chest1', tx: 6, ty: 17, reward: { crystals: 240, herb: 1 } },
      { id: 'c3_chest2', tx: 30, ty: 17, reward: { crystals: 280, herb: 1 } }
    ],
    enemies: [
      { id: 'c3_e1', kind: 'eye', tx: 14, ty: 8 },
      { id: 'c3_e2', kind: 'candle', group: ['candle', 'eye'], tx: 20, ty: 12 },
      { id: 'c3_e3', kind: 'eye', group: ['eye', 'eye'], tx: 27, ty: 16 },
      { id: 'c3_e4', kind: 'candle', group: ['candle', 'candle'], tx: 30, ty: 8 },
      { id: 'c3_boss', kind: 'golem', tx: 28, ty: 10, boss: true }
    ],
    exits: [
      { id: 'to_c4', tx: 29, ty: 2, to: 4, name: '终章星台', needsStage: 'c3_leave', locked: '通往星台的阶梯被校订的封条封住了。先取回第三枚书签吧。' }
    ],
    memories: []
  },
  4: {
    w: 34, h: 20, name: '终章星台', theme: 'tower', entry: [4, 16], entryFacing: 'right', terrain: _buildTowerTerrain(),
    buildings: [],
    decor: [
      { type: 'altar', x: 16.5, y: 3.1, glow: 90 },
      { type: 'starLamp', x: 10.4, y: 4.0, glow: 68 },
      { type: 'starLamp', x: 23.6, y: 4.0, glow: 68 },
      { type: 'starLamp', x: 13.2, y: 10.2, glow: 68 },
      { type: 'starLamp', x: 20.8, y: 10.2, glow: 68 },
      { type: 'starLamp', x: 28.3, y: 11.0, glow: 68 },
      { type: 'statue', x: 12.6, y: 5.2 },
      { type: 'statue', x: 21.4, y: 5.2 }
    ],
    npcs: [],
    chests: [
      { id: 'c4_chest1', tx: 30, ty: 10, reward: { crystals: 400, herb: 2 } }
    ],
    enemies: [
      { id: 'c4_e1', kind: 'echo', tx: 19, ty: 14 },
      { id: 'c4_e2', kind: 'seraph', group: ['seraph', 'echo'], tx: 29, ty: 7 },
      { id: 'c4_e3', kind: 'echo', group: ['echo', 'seraph'], tx: 12, ty: 13 },
      { id: 'c4_boss', kind: 'warden', tx: 16, ty: 5, boss: true }
    ],
    exits: [],
    memories: [
      { id: 'mem_courtyard', tx: 11, ty: 15, title: '回声残响 · 未寄出的信', text: '『给读到这里的你：如果有一天我忘了自己是谁，请替我告诉风车——伊岚曾经很认真地活过。』\n纸背上的墨迹很旧，却还没有干。', reward: 120 },
      { id: 'mem_dais', tx: 22, ty: 4, title: '回声残响 · 小页的批注', text: '『小页不是不重要的页。每一本书，都是因为有人愿意翻到下一页，才成为故事的。』\n字迹歪歪扭扭，旁边画着一架纸飞机。', reward: 120 },
      { id: 'mem_east', tx: 30, ty: 4, title: '回声残响 · 给下一位旅人', text: '『愿你有勇气合上一本书，也有勇气翻开下一本。』\n不知是谁留下的句子，读起来却像一位老朋友在说话。', reward: 120 }
    ],
    altar: { tx: 16, ty: 3 }
  }
};
// 把地形字符串拆为二维数组，供运行时使用
for (const def of Object.values(MAP_DEFS)) {
  def.terrain = def.terrain.map(row => (typeof row === 'string' ? row.split('') : row));
}

/* ============================================================
 * 主线剧情
 * ============================================================ */
const INTRO_SCRIPTS = {
  1: [
    say('旁白', '凌晨两点，你合上了那本没有书名的旧书。\n书页里夹着一片发光的羽毛，像谁不小心落下的一个梦。'),
    say('旁白', '再睁眼时，星光像墨滴一样落在你的手背上。\n远方，一座没有影子的尖塔刺入云海。'),
    say('xiaoye', '醒啦，补页人！太好了，我还以为你也要被「留白」吃掉了。'),
    say('you', '补页人……？这里是什么地方？'),
    say('xiaoye', '这里是墨弥亚——一个由故事写成，也正在被擦掉的世界。\n名字被忘记，东西就会变成空白。'),
    say('xiaoye', '不过别怕！你手里的墨滴是「万卷灯」的灯芯，能把被记住的名字唤回来。\n那些回应你的旅伴，叫做「回声」。'),
    say('xiaoye', '先去镇中心的广场找阿烛婆婆吧。她守着镇上的灯，也知道第一枚书签在哪里。'),
    say('xiaoye', '对啦，我叫小页。是一片……呃，不太重要的页。请多指教！')
  ],
  2: [
    say('旁白', '木桥在身后隐去，风铃原的风迎面吹来。\n金色的草浪起伏，像一本被风翻动的大书。'),
    say('xiaoye', '这里就是风铃原！以前风会替人把没说完的话带到远方。'),
    say('xiaoye', '可你看，风车停了，铃铛也不响了……第二枚书签就在风车台上。'),
    say('旁白', '远处，一个戴白面具的巡林人站在风车下，手中的旧弓正对着你们。'),
    say('you', '先去看看那位巡林人吧。')
  ],
  3: [
    say('旁白', '书库的大门在身后合拢。\n高耸的书架像沉默的管风琴，一直伸进看不清楚的穹顶。'),
    say('xiaoye', '这里是沉钟书库。所有故事在写成之前，都会先在这里响一声。'),
    say('旁白', '大厅中央悬着一口裂开的铜钟，钟舌上结满了暗金色的蜡。'),
    say('xiaoye', '守卷人阿缇卡就在大厅里。她一定知道第三枚书签的事。')
  ],
  4: [
    say('旁白', '阶梯的尽头没有天空。\n脚下是尚未命名的繁星，头顶是一页巨大的、什么也没写下的白纸。'),
    say('xiaoye', '终章星台到了。伊岚就在前面……他把最后的空白守在这里。'),
    say('you', '小页，等一切结束以后，你想写一个什么样的结局？'),
    say('xiaoye', '唔……我想写一个大家都能好好说「明天见」的结局！'),
    say('xiaoye', '走啦，旅人。这一次，我们一起把最后一页翻过去！')
  ]
};

const AFTER_PULL_SCRIPT = [
  say('xiaoye', '他们回应你了！聆听——每一个回声，都是被重新念起的名字。'),
  say('xiaoye', '现在去镇东边吧。木桥后面的草甸上就是吞字兽，第一枚书签就在它肚子里！'),
  say('you', '走吧。去看看被吞掉的名字，还剩下多少。')
];

const BOSS_INTROS = {
  c1_boss: [
    say('pageworm', '咕……噜……（它鼓胀的肚子里，纸页正一张张褪成白色。）'),
    say('xiaoye', '它把字句都吞进去了！当心它喷出来的墨汁！'),
    say('you', '把第一枚书签还回来。'),
    say('xiaoye', '吞字兽怕火！要是有会用火的伙伴，就让它尝尝厉害！')
  ],
  c2_boss: [
    say('stalker', '……回去。这里没有你要找的结局。'),
    say('you', '第二枚书签在你那里，对吗？'),
    say('stalker', '书签只会把人引向最后一页。而最后一页，什么都没有。'),
    say('xiaoye', '他的声音……为什么和旧书被撕开时一模一样？'),
    say('stalker', '若你执意翻页——就让我看看，你的故事够不够重。')
  ],
  c3_boss: [
    say('golem', '【校 订：删 除 未 授 权 的 结 局。】'),
    say('xiaoye', '好浓的蜡味……它心口发光的地方，就是书签！'),
    say('you', '我们写下的故事，不需要谁来批准。')
  ],
  c4_boss: [
    say('warden', '你们来了。三枚书签，把最后一页补全了。'),
    say('you', '伊岚，你不想回家吗？'),
    say('warden', '我想。可我更怕合上书之后，连「想」这个字都不再属于我。'),
    say('warden', '如果结局意味着永别——那不如让这一页永远空白。\n至少，我们还能停在这里。'),
    say('xiaoye', '伊岚！停在这里的不是故事，是你啊！'),
    say('warden', '……来吧，补页人。证明给我看：故事，值得一个句号。')
  ]
};

const BOSS_OUTROS = {
  c1_boss: [
    say('旁白', '吞字兽打了个响亮的嗝，一枚铜制书签从它嘴里滑了出来。'),
    say('xiaoye', '第一枚书签！上面写着——「第一折：启程」。'),
    say('旁白', '书签背面还有一行小字：『去风铃原，听听被风吹散的名字。』'),
    say('xiaoye', '吞字兽好像没那么凶了……它只是害怕忘记怎么叫「妈妈」。'),
    say('you', '……', {
      choices: [
        { text: '摸摸吞字兽的头', flag: ['patted_beast', 'yes'], reply: [say('旁白', '吞字兽蹭了蹭你的掌心，吐出一个带着口水的小小「谢」字。')] },
        { text: '把书签收好，继续赶路', flag: ['patted_beast', 'no'], reply: [say('xiaoye', '嗯！镇东的光门会带我们去风铃原。')] }
      ]
    })
  ],
  c2_boss: [
    say('旁白', '面具裂成两半，露出了一张被雨和风磨得发白的脸。'),
    say('yilan', '……原来，还有人记得怎样把一个名字说完。'),
    say('you', '你是谁？'),
    say('yilan', '伊岚。和你一样，是被「缺页」拉进来的补页人。只是我的那一页……停在了很久以前。'),
    say('yilan', '第二枚书签拿去吧。『第二折：迷途』。它指向沉钟书库——那里封存着墨弥亚真正的初稿。'),
    say('xiaoye', '伊岚前辈，那你呢？'),
    say('yilan', '我去终章星台等你们。有些句号，必须由亲手写下它的人来面对。'),
    say('旁白', '伊岚的身影散成墨色，随风飘向北方。\n风车忽然转动起来，风中响起了迟到了许多年的铃声。'),
    say('you', '伊岚前辈……', {
      choices: [
        { text: '我们一定会把你带回来。', flag: ['yilan_promise', 'save'], reply: [say('yilan', '……别轻易许诺。但谢谢你，孩子。')] },
        { text: '你说的结局，我会亲眼确认。', flag: ['yilan_promise', 'question'], reply: [say('yilan', '那就带着你的答案来星台。')] }
      ]
    })
  ],
  c3_boss: [
    say('旁白', '蜡壳寸寸碎裂，第三枚书签落在你掌心。\n裂开的钟忽然自己响了一声。'),
    say('yilan', '……又见面了。'),
    say('yilan', '我花了很久才明白：这本书只要写下结局，就会合上。\n合上之后，墨弥亚会变成你们世界里一本普通的书。这里的人，会变成被读完的句子。'),
    say('yilan', '所以我把钟砸裂，把结局藏起来，让墨弥亚停在最后一页之前。\n只要永远不结束，就没有人会离开。'),
    say('xiaoye', '可是……停在原地的故事，也等不到新的早晨啊。'),
    say('yilan', '那就来终章星台。带着三枚书签，带着你唤回的那些名字。\n让我看看，你有没有资格替所有人翻页。'),
    say('atika', '上层的阶梯已经打开了。记住，旅人：读书的人，也是故事的一部分。')
  ],
  c4_boss: [
    say('旁白', '巨大的墨色盔甲像一场退潮般散开。\n伊岚跌坐在空白书页前，手里还攥着一支早已干涸的笔。'),
    say('yilan', '……我输了。你们去写吧。最后一页，一直空着。'),
    say('xiaoye', '旅人，由你来决定。这不是哪一个人写好的结局。'),
    say('yilan', '写完它之后……你会回去吗？'),
    say('you', '我想把最后一笔，落在这里。', {
      choices: [
        { text: '【归页】回到原来的世界', flag: ['ending', 'home'], reply: [say('you', '故事结束了，但读故事的人会记得。')] },
        { text: '【同页】与回声们继续旅行', flag: ['ending', 'stay'], reply: [say('you', '结局不是告别。我们一起，把下一页写完。')] },
        { text: '【共著】把空白的一页交给所有读者', flag: ['ending', 'share'], reply: [say('you', '如果一个结局只能让故事合上，那就不要只写一个结局。')] }
      ]
    })
  ]
};

const FINAL_CHOICE_SCRIPT = [
  say('旁白', '空白书页在星风中轻轻翻动，等待你的最后一笔。'),
  say('xiaoye', '旅人，这一次，你想写一个什么样的结局？'),
  say('you', '我想把最后一笔，落在这里。', {
    choices: [
      { text: '【归页】回到原来的世界', flag: ['ending', 'home'], reply: [say('you', '故事结束了，但读故事的人会记得。')] },
      { text: '【同页】与回声们继续旅行', flag: ['ending', 'stay'], reply: [say('you', '结局不是告别。我们一起，把下一页写完。')] },
      { text: '【共著】把空白的一页交给所有读者', flag: ['ending', 'share'], reply: [say('you', '如果一个结局只能让故事合上，那就不要只写一个结局。')] }
    ]
  })
];

/* 奖励数值与条件在 game.js 的剧情处理器中使用 */
const CHAPTER_POST_INTRO_STAGE = { 1: 'c1_find_azhu', 2: 'c2_boss', 3: 'c3_keeper', 4: 'c4_warden' };
