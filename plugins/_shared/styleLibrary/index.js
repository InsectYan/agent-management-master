'use strict';

const fs = require('fs');
const path = require('path');

const SOURCE_DIR = path.join(__dirname, 'sources');
const SHEET_CAP = 8000;

const CHARACTER_SHEET_GUIDE = [
  '人物设定图展开口径：一律按最高完成度写，细节量要达到能直接绘制的成稿，不要停在漂亮、英俊、长发、常服、高清这类摘要。',
  '光线必须写满：主光类型、方向、高度和软硬；补光方向和相对强度；轮廓光或发丝光；光比；阴影落点与过渡；眼神光；皮肤高光；面料高光；背景受光是否均匀、有没有暗角。',
  '色彩写主色、肤色冷暖、饱和与明度、服装和背景层次。材质受光分别写皮肤、头发、布料和金属。风格质感按当前画风写拍摄或渲染完成度，用可画的具体词。',
  '设定图背景干净无缝，用来托住人物，不写故事场景。背景颜色跟当前画风的设定图口径；没有口径时用能看清轮廓的干净浅底。',
  '不要写画幅比例、像素尺寸、快门或 ISO。画幅由出图尺寸决定。本张图的入镜范围按面部特写、无头三视图或正面全身来写，不要被风格手册里的半身、特写或浅景深构图改掉。无论哪种画风，三视图都写成左侧大幅面部特写，右侧正面、侧面、背面三张无头全身，在颈部平齐裁切，不画头部和脸。风格手册里露脸的正侧背三视图一律不采用。',
  'style_sheet 里若有当前画风的光影、皮肤、材质和质感口径，必须展开进对应槽，不要另起一套画风。画风条目写了描边和色阶，就按描边和色阶写光；写了主光方向和材质反射，就按那个写；写了棚拍、自然光或戏剧光，就按那个写。style_sheet 里没有画风条目时，不要自己点名二次元、写实或三维，按能看清脸、衣服和鞋的设定图光线把各槽写满。设定图仍要让脸、衣服结构和鞋看清楚。',
].join('');

const FORMULA = {
  character: '人物提示词按这个顺序写满，一律按最高完成度：基础身份（性别、年龄、人种或种族、气质）→ 面部骨相（脸型长短宽窄、额头、颧骨、面颊、下颌、下巴）→ 眉眼（眉形、眼型、眼角、双眼皮、卧蚕、睫毛、瞳色、眼神）→ 鼻唇（鼻梁鼻尖鼻翼、唇形、唇色、开合）→ 肤色妆容（肤色冷暖、质感、纹理、气血、妆面）→ 发型（发色、长短、分缝、刘海、束发或散发、发丝体积与走向）→ 身材（身高观感、头身比、肩颈、腰胯、腿长、骨架）→ 服装（每层颜色、材质、剪裁、开合、纹样、滚边、纽扣、垂坠与贴合）→ 鞋袜 → 饰品 → 站姿朝向 → 光线（主光类型方向高度软硬、补光、轮廓光或发丝光、光比、阴影落点与过渡、眼神光、皮肤高光、面料高光、背景受光）→ 色彩（主色、肤色冷暖、饱和与明度、服装与背景层次）→ 材质受光（皮肤、头发、布料、金属各自如何反光）→ 风格质感（按当前画风写渲染或拍摄完成度）→ 画面完成度（主体清楚、纹理可辨、背景干净）→ 本张图的入镜范围。男女都按这些槽写具体可画的细节，不要只写漂亮、英俊、长发、常服。不要写画幅比例和像素尺寸。参考图只写这一个人的正面面部特写，从头顶到胸下。视角图写成同一张设定图：左侧大幅正面面部特写，右侧依次正面、标准90度侧面、标准180度背面三张无头全身，颈部平齐裁切，不画头部和脸。四个部分是同一个人。不要写场景陈设。',
  scene: '母镜头按这个顺序写成一段：空间类型 → 建筑结构 → 材质纹理 → 光影氛围 → 叙事道具 → 镜头 → 天气 → 项目风格。只写这一个空间。不要写站在里面的人，不要写人影、人脸、手脚和人体局部，不要写多视角排版。九宫格和俯视图说明也只写空间，禁止人物出现。',
  prop: '按这个顺序写成一段：物品名称 → 材质 → 结构 → 细节工艺 → 光影 → 项目风格。只写这一件物品，不要写人物。',
};

const KEEP = {
  character: /人物|服装|风格定位|光影|光线|色彩|质感|皮肤|渲染|完成度|参数|提示词|妆容|五官|身份/,
  scene: /场景|空间|风格定位|光影|参数|提示词|建筑|陈设|材质/,
  prop: /道具|物件|物品|风格定位|光影|参数|提示词|材质/,
};

let cache = null;

function sourceFiles() {
  if (!fs.existsSync(SOURCE_DIR)) return [];
  return fs.readdirSync(SOURCE_DIR)
    .filter(name => name.endsWith('.md'))
    .map(name => path.join(SOURCE_DIR, name));
}

function styleIdFromHeading(line) {
  if (!/^#{1,4}\s/.test(line)) return '';
  const tick = line.match(/`([a-z0-9-]+)`/);
  if (tick) return tick[1];
  const paren = line.match(/[（(]([a-z0-9-]+)/);
  return paren ? paren[1] : '';
}

function loadSections() {
  if (cache) return cache;
  cache = new Map();
  for (const file of sourceFiles()) {
    const lines = fs.readFileSync(file, 'utf8').split(/\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const mark = lines[i].match(/^(#+)\s/);
      const id = styleIdFromHeading(lines[i]);
      if (!mark || !id) continue;
      const level = mark[1].length;
      if (cache.has(id)) continue;
      let end = lines.length;
      for (let j = i + 1; j < lines.length; j += 1) {
        const next = lines[j].match(/^(#+)\s/);
        if (next && next[1].length <= level) {
          end = j;
          break;
        }
      }
      cache.set(id, lines.slice(i, end).join('\n').trim());
    }
  }
  return cache;
}

function isHead(line) {
  return /^#{2,6}\s/.test(line) || /^\*\*[^*]{2,48}\*\*\s*$/.test(String(line || '').trim());
}

function kindSlice(section, kind) {
  const text = String(section || '').trim();
  if (!text) return '';
  const lines = text.split('\n');
  const blocks = [];
  let current = [];
  for (const line of lines) {
    if (isHead(line) && current.length) {
      blocks.push(current);
      current = [ line ];
    } else {
      current.push(line);
    }
  }
  if (current.length) blocks.push(current);
  const rule = KEEP[kind] || KEEP.character;
  const kept = blocks.filter((block, index) => {
    if (index === 0) return true;
    const title = block[0] || '';
    if (/人景融合|分镜|视频/.test(title)) return false;
    return rule.test(title);
  });
  const chosen = kept.length > 1 ? kept : blocks;
  const joined = chosen.map(block => block.join('\n')).join('\n').trim();
  if (joined.length <= SHEET_CAP) return joined;
  return `${joined.slice(0, SHEET_CAP).replace(/\n[^\n]*$/, '')}\n…`;
}

function scrubCharacterNotes(text) {
  return String(text || '')
    .replace(/\d+\s*:\s*\d+\s*横图[，,。]?/g, '')
    .replace(/画幅比例[^。\n]{0,40}[。]?/g, '')
    .replace(/均匀柔和正面布光消除明显阴影[，,。]?/g, '')
    .replace(/均匀柔和正面布光[，,。]?/g, '')
    .replace(/均匀柔光[，,。]?/g, '')
    .replace(/浅灰影棚背景[，,。]?/g, '')
    .replace(/高清锐利[。.]?/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function packStyles(kind, styleIds) {
  const key = [ 'character', 'scene', 'prop' ].includes(kind) ? kind : 'character';
  const ids = [];
  (Array.isArray(styleIds) ? styleIds : [ styleIds ]).forEach(item => {
    const id = String(item || '').trim();
    if (id && !ids.includes(id)) ids.push(id);
  });
  const parts = ids.map(id => kindSlice(loadSections().get(id) || '', key)).filter(Boolean);
  let styleSheet = parts.join('\n\n');
  if (styleSheet.length > SHEET_CAP) styleSheet = `${styleSheet.slice(0, SHEET_CAP).replace(/\n[^\n]*$/, '')}\n…`;
  if (key === 'character') styleSheet = [ styleSheet, CHARACTER_SHEET_GUIDE ].filter(Boolean).join('\n\n');
  return {
    styleId: ids[0] || '',
    formula: FORMULA[key],
    styleSheet,
  };
}

function packStyle(kind, styleId) {
  return packStyles(kind, styleId);
}

const NOTE_CAP = 900;
const NOTE_SLOTS = new Set([
  '面部特征', '光影氛围', '风格质感', '整体风格', '工艺特征',
  '材质', '材质纹理', '镜头构图', '光影统一', '细节设计',
]);

function cleanCell(text) {
  return String(text || '')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function promptStyleNote(styleIds) {
  const ids = [];
  (Array.isArray(styleIds) ? styleIds : [ styleIds ]).forEach(item => {
    const id = String(item || '').trim();
    if (id && !ids.includes(id)) ids.push(id);
  });
  const notes = [];
  ids.forEach(id => {
    const section = loadSections().get(id) || '';
    if (!section) return;
    const lines = section.split('\n');
    const intro = [];
    const slots = [];
    for (let i = 1; i < lines.length; i += 1) {
      const line = lines[i];
      if (/^#{2,6}\s/.test(line)) continue;
      if (/^>\s*/.test(line) && !slots.length && intro.length < 1) {
        intro.push(cleanCell(line.replace(/^>\s*/, '')));
        continue;
      }
      if (!line.startsWith('|')) continue;
      const cells = line.split('|').map(cell => cleanCell(cell)).filter(Boolean);
      if (cells.length < 2 || cells[0] === '槽位' || cells[0] === 'MJ参数') continue;
      if (!NOTE_SLOTS.has(cells[0])) continue;
      const value = cells[1];
      if (!value || /调用/.test(value)) continue;
      if (slots.some(item => item === value || item.includes(value))) continue;
      slots.push(value);
    }
    let text = [ ...intro, ...slots ].filter(Boolean).join('。').replace(/。{2,}/g, '。');
    if (text && !/[。！？]$/.test(text)) text = `${text}。`;
    if (!text) return;
    if (text.length > NOTE_CAP) text = `${text.slice(0, NOTE_CAP).replace(/。[^。]*$/, '')}。`;
    notes.push(text);
  });
  return notes.join('\n');
}

function enrichStylePrompt(input = {}) {
  const visual = String(input.visual_style || '').trim();
  const note = visual ? promptStyleNote([ visual ]) : '';
  const base = String(input.visual_style_prompt || '').trim();
  if (!note) return base;
  if (base.includes(note.slice(0, 24))) return base;
  return [ note, base ].filter(Boolean).join('\n');
}

module.exports = {
  packStyle,
  packStyles,
  loadSections,
  promptStyleNote,
  enrichStylePrompt,
  scrubCharacterNotes,
  CHARACTER_SHEET_GUIDE,
};
