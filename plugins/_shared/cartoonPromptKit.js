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
    [ '分镜10-15s 总控母指令（完整原文，禁止删减简化）', readRef('shot-10-15s.md') ],
    [ 'Seedance2.5 漫剧分镜构建师（完整原文，禁止删减简化）', readRef('seedance-2.5.md') ],
  ];
  if (isXianxia) {
    blocks.push([ '修仙15漫剧提示词（完整原文，禁止删减简化；当前为修仙场景必须启用）', readRef('xianxia-15s.md') ]);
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
      '必须同时遵守下方三份完整参考文档，其中《修仙15漫剧提示词》对时长、特效、兵器法宝、站位人数锁定、画面活化与粒子爆发具有强制约束力。',
      '非冲突时以修仙模板的 15 秒分镜细化为优先执行细则；连续性、台词逐字锁、空间锚点、AI 生成稳定性等总控规则仍全部保留，不得省略。',
    ].join('\n')
    : [
      '当前场景判定：非修仙。',
      '必须遵守下方《分镜10-15s》与《Seedance2.5漫剧分镜构建师》完整原文。',
      '不要套用修仙专用的法宝 / 神兽 / 灵气粒子爆发模板，除非剧情原文明确出现。',
    ].join('\n');

  return [
    String(basePrompt || '').trim(),
    '',
    '—— 本平台产出优先级（高于附录精简条款）——',
    '描写必须丰富、动人、场景齐全。镜头描述和提示词不设字数上限；对白密集时单条写到数千字，把过程写全。',
    '每一条 shot = 一段 5—12 秒的剧情视频，秒数按这段剧情需要取，5 到 12 都成立。时间轴必须从 0.0 连续写到 duration_sec。同一画面不要拆成多次切镜。能一镜到底就保持一条运镜，时间档只说明这一镜里的动作先后。需要强调时再加推进、拉远或跟随。',
    '附录中「提示词压缩」「不超过3200字」「台词不超过30字」「短句」等以精简为主的条款，对本平台产出不适用。',
    '冲突时以输出合同的完整时间轴、光影、动作、站位、表演、对白备注为准。',
    '',
    '—— 题材路由（补充，不替代下方原文）——',
    route,
    'is_xianxia：' + (isXianxia ? 'true' : 'false'),
    'visual_style：' + String(input.visual_style || ''),
    'visual_style_label：' + String(input.visual_style_label || ''),
    'visual_style_prompt：' + String(input.visual_style_prompt || ''),
    'genre：' + String(input.genre || ''),
    'genre_subcategory：' + String(input.genre_subcategory || ''),
    eraBlock(input, 'script'),
    '',
    '—— 实用性参考文档（只允许原样遵守与落实，禁止优化删减简化）——',
    refs,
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
    'positive_zh 是视频模型的拍摄指令，不是故事复述。开头只写一次【场记】【时长】。场记写日或夜、内或外、地点名、出场人物名字、人数、轴线侧，以及这一镜不动的场景布局锚点：一到三个固定物件在画面的哪一侧，不写材质和陈设。人物左右站位、姿态、景别和运镜只写在时间轴的画面里，画面按这些锚点说人在哪，不要再描述一遍房间。参考文档要求场记写人物站位时，以这一条为准。每一段内部都要写画面、对白、光影、表演、动态、承接。shot.dialogue 里的原句必须原样留在对应段的对白里。心理描写收成眉、眼、视线、呼吸，不要把情节总结写进画面。不要写【风格】，不要写「画面风格：」，也不要把 visual_style_prompt 或时代背景全文抄进视频提示词、首帧或尾帧。画面风格由生图和生视频提交时加在开头。',
    '秒数用这一镜的 duration_sec，不要改成别的区间。【时间轴】从 0.0 连续写到 duration_sec。先看这一镜是不是同一个画面：同一场面、同一机位能拍完，就一镜到底。时间轴可以只有一段，或按对白和动作分成少数几段，不要为了凑段数切开。时间档是同一镜头里的时间说明，不是每次换档就切一次镜头。非必要不换景别、不换机位。需要强调时可以加推进、拉远、跟随，写在这一镜的运镜里，不要因此另起一个镜头。真的要切，只在叙事需要新角度时切一次，并写明切到什么景别。同一镜头里前后两段时间有关联时，后一段必须写「承接上一片段」，写清上一片段结束时的姿态、视线、机位，以及这一段接着拍，禁止换时间线就直接切换镜头。单独一镜和要接上一镜的镜头都按这个写。',
    '动作按受力写：哪只脚或哪段身体承重，重心怎么移，哪个关节先动，何时离地、何时落地。走路、奔跑、保持姿势这类能持续的动作，时间档按实际长度写，不要切碎。站起身、坐下、摆战斗姿势、换动作这类不能持续的动作单独一档，大约 0.5 到 1.5 秒，不要拉成慢过渡；做完再进入后面的持续状态。整段时长不因此改短。',
    '脸、发型、体态和常服交给参考图，不要在每一拍重写，也不要写成另一套长相。表演只写眉、眼、视线、呼吸和手。衣服只有这一镜发生了脱、换、湿、破才写变化。不要写 Picture 编号。',
    '画面、对白、光影、表演、动态、承接都按格式写全。写完再闭合 JSON，不要写到一半就停，也不要用一段概述代替这些栏。',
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
  readRef,
};
