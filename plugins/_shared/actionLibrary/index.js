'use strict';

const fs = require('fs');
const path = require('path');

const UNDER_CN = /(?<![二三四五六七八九])(?:十一|十二|十三|十四|十五|十六|十七|十八|十九|二十)岁|(?<![十廿])[一二三四五六七八九]岁/;
const ADULT_CN = /二十[一二三四五六七八九]岁|[三四五六七八九]十[一二三四五六七八九]?岁/;

const SEXUAL_ACT = /性爱|性交|交合|交媾|做爱|云雨|交欢|抽送|抽插|插入|挺入|顶入|床笫|春宵|同房|圆房|欢好|行房|房事|翻云覆雨|共赴巫山|春风一度/;

const ACTION_CHANGE = /吻|亲吻|拥抱|搂住|抱住|解开|褪下|脱下|抚摸|爱抚|握住|进入|抽送|抽插|插入|挺入|骑乘|跨坐|后入|翻身|高潮|口交|舔/;

const CATALOG = [
  { id: 'near', group: 'intimacy', gate: 'adults', fill: true, order: 1, title: '靠近', file: 'near.md', pattern: /靠近|对视|贴着|牵手|十指/ },
  { id: 'kiss', group: 'intimacy', gate: 'adults', fill: true, order: 2, title: '亲吻', file: 'kiss.md', pattern: /吻|亲嘴|嘴唇相贴|唇贴/ },
  { id: 'embrace', group: 'intimacy', gate: 'adults', fill: true, order: 3, title: '拥抱', file: 'embrace.md', pattern: /拥抱|搂住|抱住|依偎|环住/ },
  { id: 'cloth', group: 'intimacy', gate: 'adults', fill: true, order: 4, title: '衣物', file: 'cloth.md', pattern: /解开|褪下|脱下|衣襟|裸露|赤裸/ },
  { id: 'chest', group: 'intimacy', gate: 'adults', fill: true, order: 5, title: '胸部接触', file: 'chest.md', pattern: /乳房|揉胸|托住.*胸|含住.*乳/ },
  { id: 'hand', group: 'intimacy', gate: 'adults', fill: true, order: 6, title: '手部爱抚', file: 'hand.md', pattern: /抚摸|爱抚|抚过|摸向|手指探/ },
  { id: 'rest', group: 'intimacy', gate: 'adults', fill: true, order: 7, title: '同坐或同卧', file: 'rest.md', pattern: /同床|并排躺|枕在|躺进/ },
  { id: 'hold', group: 'intimacy', gate: 'adults', fill: true, order: 8, title: '握住、进入或停下', file: 'hold.md', pattern: /握住|进入|停下|插入|挺入|顶入/ },
  { id: 'straddle', group: 'intimacy', gate: 'adults', fill: true, order: 9, title: '骑乘', file: 'straddle.md', pattern: /骑乘|跨坐|坐上去|骑在/ },
  { id: 'rear', group: 'intimacy', gate: 'adults', fill: true, order: 10, title: '从后方贴上', file: 'rear.md', pattern: /后入|从后面|背后进入|背对/ },
  { id: 'thrust', group: 'intimacy', gate: 'adults', fill: true, order: 11, title: '抽送', file: 'thrust.md', pattern: /抽送|抽插|挺动|来回送/ },
  { id: 'turn', group: 'intimacy', gate: 'adults', fill: true, order: 12, title: '翻身换位', file: 'turn.md', pattern: /翻身|换位|翻转|转过身/ },
  { id: 'oral', group: 'intimacy', gate: 'adults', fill: false, order: 13, title: '口与下身接触', file: 'oral.md', pattern: /口交|含住|舔弄|舔舐|口与/ },
  { id: 'climax', group: 'intimacy', gate: 'adults', fill: true, order: 14, title: '高潮后停下', file: 'climax.md', pattern: /高潮|顶点|释放出来|停下来喘息/ },
];

function agesOf(text) {
  return [ ...String(text || '').matchAll(/(\d{1,3})\s*岁/g) ]
    .map(item => Number(item[1]))
    .filter(age => age >= 0 && age <= 120);
}

function underageCue(text) {
  const source = String(text || '');
  if (/十几岁|未成年|婴儿|幼童|小孩|孩童|少女|少年/.test(source)) return true;
  if (UNDER_CN.test(source)) return true;
  return agesOf(source).some(age => age < 21);
}

function adultsConfirmed(text) {
  const source = String(text || '');
  if (underageCue(source)) return false;
  const ages = agesOf(source);
  if (ages.length && ages.every(age => age >= 21)) return true;
  return ADULT_CN.test(source);
}

function shotText(shot) {
  if (!shot || typeof shot !== 'object') return '';
  return [
    shot.description,
    shot.dialogue,
    shot.source_excerpt,
    shot.positive_zh,
    shot.draft_positive_zh,
    shot.roster_text,
    shot.asset_facts,
  ].map(item => String(item || '')).join('\n');
}

function collectText(shots) {
  const list = Array.isArray(shots) ? shots : [ shots ];
  return list.map(shotText).join('\n');
}

function intimacySource(shot) {
  return [
    shot?.description,
    shot?.dialogue,
    shot?.source_excerpt,
    shot?.positive_zh,
    shot?.draft_positive_zh,
  ].map(item => String(item || '')).join('\n');
}

function sexualActText(text) {
  return SEXUAL_ACT.test(String(text || ''));
}

function sexualAct(shots) {
  const list = Array.isArray(shots) ? shots : [ shots ];
  return list.some(shot => sexualActText(intimacySource(shot)));
}

function hasActionChange(text) {
  const source = String(text || '');
  if (ACTION_CHANGE.test(source)) return true;
  return CATALOG.some(item => item.group === 'intimacy' && item.pattern.test(source));
}

function needsBeatFill(text) {
  return sexualActText(text) && !hasActionChange(text);
}

function peopleOf(shots) {
  const list = Array.isArray(shots) ? shots : [ shots ];
  const seen = new Set();
  const names = [];
  list.forEach(shot => {
    const source = [ shot?.description, shot?.dialogue, shot?.asset_facts ].map(item => String(item || '')).join('\n');
    for (const match of source.matchAll(/(?:人物|角色)「([^」]+)」/g)) {
      const name = String(match[1] || '').trim();
      if (!name || seen.has(name)) continue;
      seen.add(name);
      names.push(name);
    }
  });
  return names;
}

function characterLine(shots) {
  const people = peopleOf(shots);
  if (!people.length) return '这一镜没有人物卡姓名。动作只用镜头描述里已经写出的人名，不要另编人物。';
  return `出场人物：${people.join('、')}。每一拍的动作都写在这些人身上，点名是谁的手、臂、髋、膝在移动。`;
}

function readPack(file) {
  return fs.readFileSync(path.join(__dirname, 'packs', file), 'utf8').trim();
}

function packBlock(item) {
  return `【动作模版·${item.title}】\n${readPack(item.file)}`;
}

function intensityBlock() {
  return `【动作变化的强烈描写】\n${readPack('intensity.md')}`;
}

function phrasePairs() {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'phraseMap.json'), 'utf8'));
    if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
    return Object.entries(data)
      .map(([ from, to ]) => [ String(from || '').trim(), String(to || '').trim() ])
      .filter(([ from, to ]) => from && to && from !== to)
      .sort((left, right) => right[0].length - left[0].length);
  } catch {
    return [];
  }
}

function applyPhraseMap(text) {
  const source = String(text || '');
  const pairs = phrasePairs();
  if (!source || !pairs.length) return source;
  return source.split(/(「[^」]*」)/).map(part => {
    if (part.startsWith('「')) return part;
    return pairs.reduce((next, [ from, to ]) => next.split(from).join(to), part);
  }).join('');
}

function matchActions(text) {
  const adult = adultsConfirmed(text);
  return CATALOG.filter(item => item.pattern.test(text)).map(item => {
    const allowed = item.gate !== 'adults' || adult;
    return {
      id: item.id,
      group: item.group,
      title: item.title,
      allowed,
      reason: allowed ? '' : '未写明双方都已满二十一岁，或出现未满二十一岁',
    };
  });
}

function shuffle(list, rng) {
  const next = list.slice();
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1));
    const hold = next[index];
    next[index] = next[swap];
    next[swap] = hold;
  }
  return next;
}

function pickFillBeats(options = {}) {
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const pool = CATALOG.filter(item => item.group === 'intimacy' && item.fill);
  const count = Math.min(5, Math.max(3, Number(options.count) || (3 + Math.floor(rng() * 3))));
  return shuffle(pool, rng)
    .slice(0, Math.min(count, pool.length))
    .sort((left, right) => left.order - right.order);
}

function matchedPacks(text) {
  return matchActions(text)
    .filter(item => item.allowed)
    .map(item => CATALOG.find(row => row.id === item.id))
    .filter(Boolean)
    .sort((left, right) => left.order - right.order)
    .map(packBlock);
}

function missingActionHints() {
  return fs.readFileSync(path.join(__dirname, '待补动作.md'), 'utf8').trim();
}

function avAllowed(options = {}) {
  return options.avMode === true || options.av_mode === true;
}

function sceneTextOf(input = {}) {
  return [
    input.body,
    input.text,
    input.asset_facts,
    input.assetFacts,
    input.script_data && JSON.stringify(input.script_data),
    collectText(input.shots),
    input.seed_shot && shotText(input.seed_shot),
  ].map(item => String(item || '')).join('\n');
}

function scriptAvBlock(input = {}, options = {}) {
  if (!avAllowed({ avMode: input.av_mode === true || input.av_mode === 'true' || input.av_mode === 1 })) {
    return '';
  }
  const text = sceneTextOf(input);
  if (!sexualActText(text)) {
    return '项目已开启 AV。这一章没有描述性爱。不要补身体接触，也不要补动作变化。';
  }
  if (!adultsConfirmed(text)) {
    return [
      '这一章描述了性爱，但没有确认双方都满二十一岁，或出现未满二十一岁。不要补动作变化，不要调用亲密模版。',
      readPack('plain.md'),
    ].join('\n\n');
  }
  if (!needsBeatFill(text)) {
    return [
      '项目已开启 AV。这一章有性爱场面，并且已经写出动作变化。按原文保留这些动作，不要另加下面没有出现的新动作。',
      fs.readFileSync(path.join(__dirname, 'body.md'), 'utf8').trim(),
      ...matchedPacks(text),
    ].filter(Boolean).join('\n\n');
  }
  const beats = pickFillBeats(options);
  return [
    `项目已开启 AV。这一章有性爱场面，但没有写出动作变化。把下面随机选出的 ${beats.length} 个动作按给出的顺序写进这一场性爱。每个动作写成看得见的肢体变化，点名是谁在动。不要另选模版，不要写成「发生了关系」这类结果句。对白原句保留。`,
    fs.readFileSync(path.join(__dirname, 'body.md'), 'utf8').trim(),
    ...beats.map(packBlock),
  ].join('\n\n');
}

function sceneAvBlock(input = {}) {
  if (!avAllowed({ avMode: input.av_mode === true || input.av_mode === 'true' || input.av_mode === 1 })) {
    return '';
  }
  const text = sceneTextOf(input);
  if (!sexualActText(text)) {
    return '项目已开启 AV。这一场或这一镜没有描述性爱。不要补身体接触，也不要调用性爱模版。';
  }
  if (!adultsConfirmed(text)) {
    return [
      '这一场描述了性爱，但没有确认双方都满二十一岁，或出现未满二十一岁。不要调用性爱模版，不要补身体接触。',
      readPack('plain.md'),
    ].join('\n\n');
  }
  const packs = matchedPacks(text);
  return [
    '项目已开启 AV，这一场描述了性爱。按剧本已经写出的动作拆镜头，把起始姿态、肢体路径和结束姿态写到出场人物身上。不要另加剧本没有的新动作。',
    fs.readFileSync(path.join(__dirname, 'body.md'), 'utf8').trim(),
    ...(packs.length ? packs : [ packBlock(CATALOG.find(item => item.id === 'hold')) ]),
    intensityBlock(),
    [
      '—— 男女体征知识库 ——',
      '下面的名称只用来写镜头里已经出现的部位。没写到的部位不要补进画面。',
      fs.readFileSync(path.join(__dirname, 'anatomy.md'), 'utf8').trim(),
    ].join('\n'),
  ].join('\n\n');
}

function sexualBlock(shots, options = {}) {
  const list = Array.isArray(shots) ? shots : [ shots ];
  const sexual = options.forceSexual === true || sexualAct(list);
  if (!sexual) {
    return '这一镜没有描述性爱。视频、首帧、尾帧沿用常规稿，不要补身体接触，也不要调用性爱模版。';
  }
  const who = characterLine(list);
  if (!adultsConfirmed(collectText(list))) {
    return [
      '没有确认双方都满二十一岁，或出现未满二十一岁。不要调用性爱模版，不要补身体接触。',
      who,
      readPack('plain.md'),
    ].join('\n\n');
  }
  const extra = matchActions(collectText(list)).filter(item => item.allowed && item.id !== 'hold');
  const parts = [
    '项目已开启 AV，这一镜描述了性爱。按模版写紧密的动作：起始姿态、肢体路径和结束姿态都落在点名的人身上。不要写成没有人名的慢动作，不要用比喻代替关节。不要另加镜头原文没有的新动作。',
    who,
    fs.readFileSync(path.join(__dirname, 'body.md'), 'utf8').trim(),
    `【动作模版·握住、进入或停下】\n${readPack('hold.md')}`,
  ];
  extra.forEach(item => {
    const spec = CATALOG.find(row => row.id === item.id);
    parts.push(`【动作模版·${item.title}】\n${readPack(spec.file)}`);
  });
  if (!extra.some(item => item.id === 'thrust') && /抽送|抽插|挺动/.test(collectText(list))) {
    parts.push(packBlock(CATALOG.find(item => item.id === 'thrust')));
  }
  parts.push(intensityBlock());
  parts.push([
    '—— 男女体征知识库 ——',
    '下面的名称只用来写镜头里已经出现的部位。没写到的部位不要补进画面。',
    fs.readFileSync(path.join(__dirname, 'anatomy.md'), 'utf8').trim(),
  ].join('\n'));
  return parts.join('\n\n');
}

function anatomyBlock(shots) {
  const text = collectText(shots);
  if (!adultsConfirmed(text)) return '';
  const allowed = matchActions(text).some(item => item.allowed && item.group === 'intimacy');
  if (!allowed) return '';
  return [
    '—— 男女体征知识库 ——',
    '下面的名称只用来写镜头里已经出现的部位。没写到的部位不要补进画面。',
    fs.readFileSync(path.join(__dirname, 'anatomy.md'), 'utf8').trim(),
  ].join('\n');
}

function actionBlock(shots) {
  const hits = matchActions(collectText(shots));
  if (!hits.length) return '';
  const applied = hits.filter(item => item.allowed);
  const blocked = hits.filter(item => !item.allowed);
  const parts = [ '—— 公共动作知识库 ——' ];
  if (applied.length) {
    parts.push(fs.readFileSync(path.join(__dirname, 'body.md'), 'utf8').trim());
    applied.forEach(item => {
      const spec = CATALOG.find(row => row.id === item.id);
      parts.push(`【动作模版·${item.title}】\n${readPack(spec.file)}`);
    });
  }
  if (blocked.length) {
    parts.push([
      '这些动作命中了镜头，但使用条件不满足，不要按亲密模版补写身体接触：',
      blocked.map(item => `${item.title}（${item.reason}）`).join('；'),
      readPack('plain.md'),
    ].join('\n'));
  }
  return parts.join('\n\n');
}

module.exports = {
  CATALOG,
  adultsConfirmed,
  underageCue,
  matchActions,
  sexualAct,
  sexualActText,
  hasActionChange,
  needsBeatFill,
  pickFillBeats,
  peopleOf,
  sexualBlock,
  actionBlock,
  anatomyBlock,
  scriptAvBlock,
  sceneAvBlock,
  missingActionHints,
  applyPhraseMap,
};
