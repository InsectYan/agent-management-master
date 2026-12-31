'use strict';

const fs = require('fs');
const path = require('path');

const REFS_DIR = path.join(__dirname, 'cartoonRefs');

const XIANXIA_STYLE_VALUES = new Set([
  '3d-guofeng-xuanhuan',
  '3d-neo-guofeng',
  'guofeng-illust',
  'ink-concept',
  'film-xuanhuan-guofeng',
  'xianxia',
  'ink-wuxia',
  'guofeng',
  'neo-guofeng',
  'gongbi',
  'ink',
  'dunhuang',
]);

const XIANXIA_TEXT_RE = /修仙|仙侠|玄幻|神魔|飞升|灵气|御剑|丹药|宗门|法宝|法器|灵根|渡劫|筑基|金丹|元婴|化神|凡人修仙|仙门|灵石|剑修|体修/;

function readRef(name) {
  const filePath = path.join(REFS_DIR, name);
  if (!fs.existsSync(filePath)) return '';
  return fs.readFileSync(filePath, 'utf8').trim();
}

function detectXianxia(input = {}) {
  if (input.is_xianxia === true || input.is_xianxia === 1 || input.is_xianxia === '1' || input.is_xianxia === 'true') {
    return true;
  }
  if (input.is_xianxia === false || input.is_xianxia === 0 || input.is_xianxia === '0' || input.is_xianxia === 'false') {
    return false;
  }
  const styleValue = String(input.visual_style || '').trim();
  if (XIANXIA_STYLE_VALUES.has(styleValue)) return true;
  const text = [
    styleValue,
    input.visual_style_label,
    input.visual_style_prompt,
    input.genre,
    input.genre_subcategory,
    input.novel_type,
    input.title,
    input.summary,
    input.story_overview,
    input.chapter_title,
    input.body,
  ].filter(Boolean).join('\n');
  return XIANXIA_TEXT_RE.test(text);
}

function loadStoryboardRefs(isXianxia) {
  const blocks = [
    [ '分镜10-15s', readRef('shot-10-15s.md') ],
    [ 'Seedance2.5 漫剧分镜构建师', readRef('seedance-2.5.md') ],
  ];
  if (isXianxia) {
    blocks.push([ '修仙15漫剧提示词', readRef('xianxia-15s.md') ]);
  }
  return blocks
    .filter(([, text ]) => text)
    .map(([ title, text ]) => `===== ${title} 开始 =====\n${text}\n===== ${title} 结束 =====`)
    .join('\n\n');
}

function buildStoryboardSystemPrompt(basePrompt, input = {}) {
  const isXianxia = detectXianxia(input);
  const refs = loadStoryboardRefs(isXianxia);
  const route = isXianxia
    ? [
      '当前场景判定：修仙 / 仙侠 / 玄幻神魔。',
      '特效、兵器、人数和音效按修仙文档写。',
    ].join('\n')
    : [
      '当前场景判定：非修仙。',
      '剧情里没有法宝、神兽或灵气时，不要套这些特效。',
    ].join('\n');

  return [
    String(basePrompt || '').trim(),
    '',
    '—— 题材 ——',
    route,
    'is_xianxia：' + (isXianxia ? 'true' : 'false'),
    'visual_style：' + String(input.visual_style || ''),
    'visual_style_label：' + String(input.visual_style_label || ''),
    'visual_style_prompt：' + String(input.visual_style_prompt || ''),
    'genre：' + String(input.genre || ''),
    'genre_subcategory：' + String(input.genre_subcategory || ''),
    eraBlock(input, 'script'),
    '',
    '—— 参考文档 ——',
    refs,
    '',
    '—— 镜头用法以合同为准 ——',
    '参考文档里若要求同一空间必须一镜到底、必须不切、必须一条运镜，或禁止按需要组合运镜，以系统提示开头的核心概念为准。一镜到底和不切镜头按需要分开选用。运镜按这一段实际需要。整段不是一镜到底时，镜头说明放在每个时间档开头，输出仍是现在这一整段，不要改格式。',
  ].filter(Boolean).join('\n');
}

function eraBlock(input = {}, mode = 'visual') {
  const note = String(input.era_note || '').trim();
  if (!note) return '';
  const tail = mode === 'script'
    ? '正文已经写明的穿着和地点保留。正文没写衣服时不要用这段编一套衣服，仍写「原文未写」。没有写明的日常环境不要写成另一个时代。'
    : '画风和这段时代背景只用来选光影和材质用词。不要把衣服、建筑、器物或陈设写进场记。没有换装时，画面里也不要另写一套常服或陈设，外形以参考图为准。';
  return [ '时代背景说明：', note, tail ].join('\n');
}

function pickDurationOption(value, options, fallback) {
  const n = Number(value);
  return options.includes(n) ? n : fallback;
}

function durationRuleBlock(params = {}) {
  const videoMax = pickDurationOption(params.video_max_sec, [ 5, 10, 15, 20 ], 15);
  const extraRaw = params.dialogue_extra_sec;
  const dialogueExtra = extraRaw == null || extraRaw === ''
    ? 5
    : pickDurationOption(extraRaw, [ 0, 5, 10 ], 5);
  const totalMax = videoMax + dialogueExtra;
  const lines = [
    '这次生成的时长规则覆盖上文里写死的秒数。',
    `动作时长上限 ${videoMax} 秒，这是一条镜头能装下的容量，不是必须写满的秒数。`,
    `没有对白时按实际动作和镜头状态写，收在 2 到 ${videoMax} 秒。站立、对视、下行、空过渡、换姿态、承接上一镜用实际需要的短秒数，不要拉到上限。`,
  ];
  if (dialogueExtra > 0) {
    lines.push(`允许对白最长延时 ${dialogueExtra} 秒。有对白时，按大约每秒 4 个字估算，说不完可以补时，总时长最多 ${totalMax} 秒。`);
  } else {
    lines.push(`不允许对白延时。有对白时总时长仍不超过 ${videoMax} 秒。说不完就把对白拆到下一条，不要删字，也不要加速。`);
  }
  lines.push(`动作本身超过 ${videoMax} 秒就再拆一条。对白连补时也超过 ${totalMax} 秒时，把对白拆到下一条。`);
  lines.push(`写视频提示词时 duration_sec 只是上限。时间轴按实际需要写，可带一位小数，不要为填满而重复动作。上限内写不完就停在能拍完的一拍，余下交给下一条镜头，时间轴不要写成超过 ${totalMax} 秒。`);
  return lines.join('\n');
}

function requirementBlock(text) {
  const requirement = String(text || '').trim();
  if (!requirement) return '';
  return [
    '要求提示是这次必须参考的额外说明。写视频提示词、首帧、尾帧时都要落到画面里，不要漏掉，也不要改写成旁白。',
    `要求提示：${requirement}`,
    '它和上面的合同冲突时，画面内容按要求提示改。对白原句和时长仍然保留。不要在正文里再写一段画面风格。',
  ].join('\n');
}

function buildPromptSystemPrompt(basePrompt, input = {}) {
  const isXianxia = detectXianxia(input);
  return [
    String(basePrompt || '').trim(),
    '',
    '—— 本平台产出优先级 ——',
    '场记、切镜、动作时长只按上面的输出合同写，这里不再复述。有 shot.scene_sheet 时【场记】与它逐字相同。不要写【风格】，不要把 visual_style_prompt 或时代背景全文抄进视频提示词、首帧或尾帧。画面风格由生图和生视频提交时加在开头。',
    '视频时间轴不要重写脸型、发型、体态和常服，也不要写成另一套长相。外貌锁交给首尾帧；参考图只补帧里没露出的部分。没有首尾帧时才交给参考图。首帧和尾帧静帧有参考图时不重写脸型、发型和常服。表演写眉、眼、视线、呼吸和手。衣服只有这一镜发生了脱、换、湿、破才写变化。不要写 Picture 编号。',
    '画面、对白、表演、动态、承接都按合同写全。光源只写在场记里。写完再闭合 JSON。',
    '',
    '—— 风格与题材 ——',
    '当前是否修仙：' + (isXianxia ? '是。落实修仙特效、动态和人数锁定，不要硬删粒子与氛围。' : '否。不要硬塞灵气法宝。'),
    '画面风格 value：' + String(input.visual_style || ''),
    '画面风格展示名：' + String(input.visual_style_label || ''),
    '画面风格提示词描述（只用来选光影、材质和色彩用词，禁止整段抄进正文）：' + String(input.visual_style_prompt || input.visual_style_label || input.visual_style || ''),
    '不要写【风格】。画风公式和风格层都不要贴进提示词。',
    eraBlock(input, 'visual'),
  ].filter(Boolean).join('\n');
}

module.exports = {
  detectXianxia,
  loadStoryboardRefs,
  buildStoryboardSystemPrompt,
  buildPromptSystemPrompt,
  eraBlock,
  requirementBlock,
  durationRuleBlock,
  readRef,
};
