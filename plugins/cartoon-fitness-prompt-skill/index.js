'use strict';

const fs = require('fs');
const path = require('path');
const { readProductionSource } = require('../_shared/productionSource');
const { requirementBlock, eraBlock, durationRuleBlock } = require('../_shared/cartoonPromptKit');
const { enrichStylePrompt } = require('../_shared/styleLibrary');
const { parsePromptStep } = require('../cartoon-prompt-skill/lib/parseStep');
const { dialectBlock } = require('../_shared/promptDialect');

function parseFitnessStep(rawText, meta = {}) {
  const parsed = parsePromptStep(rawText, meta);
  const shot = Array.isArray(meta?.input?.shots) ? (meta.input.shots[0] || {}) : {};
  const prompts = (Array.isArray(parsed.prompts) ? parsed.prompts : []).map((item, index) => ({
    ...item,
    frame_start_zh: String(item?.frame_start_zh || shot.frame_start_zh || '').trim(),
    frame_end_zh: String(item?.frame_end_zh || shot.frame_end_zh || '').trim(),
    index: Number.isInteger(item?.index) ? item.index : index,
  }));
  const positive = String(prompts[0]?.positive_zh || '').trim();
  const missingDialogue = /漏了对白原句/.test(String(parsed.reply || ''));
  const reply = missingDialogue
    ? parsed.reply
    : (positive ? (parsed.reply || '已写入') : '没有画面提示词，沿用上一稿');
  return {
    ...parsed,
    continue: false,
    done: true,
    prompts,
    reply,
    summary: reply,
  };
}

function loadText(name) {
  return fs.readFileSync(path.join(__dirname, 'templates', name), 'utf8').trim();
}

function flagged(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

module.exports = {
  name: 'cartoon-fitness-prompt-skill',
  project: 'cartoon',
  version: '0.1.0',
  description: '健身专题收口视频提示词。把已有动作写成可跟练的姿态路径，不改剧情和对白',
  scheme: 'loop',
  routes: [
    {
      path: '/api/skills/cartoon-fitness-prompt/invoke',
      method: 'POST',
      description: '写健身视频提示词',
      requiresAuth: false,
    },
  ],
  dbTables: [],
  memoryConfig: { enabled: false, type: 'file', scope: 'work' },
  config: {
    llmDefaultProfile: 'ollama-qwen',
    actionDefaults: { POST: 'draft' },
    loop: {
      maxSteps: 1,
      stopWhen: 'llm-done',
      systemPromptFile: 'loop-system.md',
      temperature: 0.3,
      maxTokens: 32768,
      localMaxTokens: 32768,
      llmTimeoutMs: 21600000,
      localLlmTimeoutMs: 21600000,
      parseStepOutput: parseFitnessStep,
      jsonSchemaHint: '{"done":true,"continue":false,"thinking":"","prompts":[{"index":0,"positive_zh":"【场记】【时长】【时间轴】","frame_start_zh":"","frame_end_zh":"","negative_zh":"禁止水印，禁止字幕","production_note":""}],"reply":"已写入","summary":"已写入"}',
      userContextFields: [
        'requirement',
        'shots',
        'visual_style',
        'visual_style_label',
        'visual_style_prompt',
        'era_note',
        'content_type',
        'topics',
        'asset_facts',
        'video_max_sec',
        'dialogue_extra_sec',
        'dense_prompt',
        'dense_video_prompt',
        'has_character_refs',
        'dialect_id',
        'target_model',
        'width',
        'height',
      ],
      initialState: { thinking: '', reply: '', summary: '', prompts: [] },
      stateMerge: {
        thinking: 'replace',
        reply: 'replace',
        summary: 'replace',
        prompts: 'replace',
      },
    },
  },
  callbacks: {
    async beforeExecute(ctx, params) {
      const shots = Array.isArray(params.shots) ? params.shots : [];
      if (!shots.length) {
        const err = new Error('需要分镜');
        err.status = 400;
        throw err;
      }
      const topics = Array.isArray(params.topics) ? params.topics.map(item => String(item)) : [];
      if (!topics.includes('fitness') && !flagged(params.fitness)) {
        const err = new Error('项目没有勾选健身专题');
        err.status = 400;
        throw err;
      }
      const stylePrompt = enrichStylePrompt(params);
      const styleLine = '不要把画面风格写进正文，也不要写【风格】。画面风格在提交生图、生视频时加在开头。风格说明只用来选光影和材质用词。';
      const step = '项目已勾选健身，这一镜走收口。这一次只改写 positive_zh。时长按下面的 durationRuleBlock，不要改成固定秒数。没有训练动作的镜头，只把已有动作写清楚。';
      const denseOn = params.dense_video_prompt != null ? flagged(params.dense_video_prompt) : flagged(params.dense_prompt);
      const refsOn = flagged(params.has_character_refs)
        || shots.some(item => item?.has_character_refs === true || item?.has_character_refs === 'true' || item?.has_character_refs === 1);
      const denseLine = denseOn
        ? '这一稿是视频高密度提示词。收口时保留每一拍已经写满的姿态、受力、光影，以及姿态导致的身体、衣料和头发变化，不要删掉外形。有参考图时不要把脸、身材尺寸和常服补回去，也不要改成另一套长相。动作路径仍按跟练写法收口。'
        : '';
      const lookLine = denseOn
        ? (refsOn
          ? '这一镜出场人物有参考图。收口时保留姿态物理，禁止把不变体征补回去。尺寸和长相跟参考图。'
          : '这一镜出场人物没有参考图。收口时按人物卡保留可见外形，同时保留姿态和姿态导致的身体变化。')
        : '这一次收口的是常规视频时间轴。脸、发型、体态和常服不要写进每一拍，也不要把外形细稿补回去。外貌锁交给首尾帧，参考图只补没露出的部分。';
      return {
        ...params,
        ...readProductionSource(params),
        action: 'draft',
        topic: '收口健身视频提示词',
        shots,
        body: '',
        topics,
        dense_prompt: denseOn,
        dense_video_prompt: denseOn,
        has_character_refs: refsOn,
        visual_style_prompt: stylePrompt,
        requirement: String(params.requirement || '').trim(),
        loop_system_prompt: [
          loadText('loop-system.md'),
          styleLine,
          eraBlock(params, 'visual'),
          step,
          denseLine,
          lookLine,
          '镜头对准人物时，按这一拍动作写清每个人面向镜头、侧脸还是背对。身体侧转时不要只写侧身。常规稿已经写明的朝向要保留，不要在收口时改成另一面。',
          durationRuleBlock(params),
          requirementBlock(params.requirement),
          dialectBlock({ ...params, prompt_part: 'positive' }),
        ].filter(Boolean).join('\n\n'),
      };
    },
  },
};
