'use strict';

const fs = require('fs');
const path = require('path');
const { readProductionSource } = require('../_shared/productionSource');
const { requirementBlock, eraBlock, durationRuleBlock } = require('../_shared/cartoonPromptKit');
const { enrichStylePrompt } = require('../_shared/styleLibrary');
const { parsePromptStep, missingDialogueLines } = require('../cartoon-prompt-skill/lib/parseStep');
const { sexualBlock } = require('../_shared/actionLibrary');
const { dialectBlock } = require('../_shared/promptDialect');

function parseAvStep(rawText, meta = {}) {
  const parsed = parsePromptStep(rawText, meta);
  const prompts = Array.isArray(parsed.prompts) ? parsed.prompts : [];
  const positive = String(prompts[0]?.positive_zh || '').trim();
  const dialogue = (Array.isArray(meta?.input?.shots) ? meta.input.shots : [])
    .map(item => String(item?.dialogue || ''))
    .join('\n');
  const missing = positive ? missingDialogueLines(positive, dialogue) : [];
  const kept = missing.length
    ? prompts.map((item, index) => (index === 0 ? { ...item, positive_zh: '' } : item))
    : prompts;
  const reply = missing.length
    ? '收口稿漏了对白原句，沿用上一稿'
    : (positive ? (parsed.reply || '已写入') : '没有画面提示词，沿用上一稿');
  return {
    ...parsed,
    continue: false,
    done: true,
    prompts: kept,
    reply,
    summary: reply,
  };
}

function loadText(name) {
  return fs.readFileSync(path.join(__dirname, 'templates', name), 'utf8').trim();
}

module.exports = {
  name: 'cartoon-av-prompt-skill',
  project: 'cartoon',
  version: '0.3.1',
  description: 'AV 项目里描述了性爱的镜头才收口视频和静帧。动作细节读取公共动作知识库。双方都已写明满二十一岁且命中亲密动作时，再引用男女体征知识库',
  scheme: 'loop',
  routes: [
    {
      path: '/api/skills/cartoon-av-prompt/invoke',
      method: 'POST',
      description: '写 AV 视频提示词',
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
      parseStepOutput: parseAvStep,
      jsonSchemaHint: '{"done":true,"continue":false,"thinking":"","prompts":[{"index":0,"positive_zh":"【场记】【时长】【时间轴】","negative_zh":"禁止水印，禁止字幕","production_note":""}],"reply":"已写入","summary":"已写入"}',
      userContextFields: [
        'requirement',
        'shots',
        'body',
        'visual_style',
        'visual_style_label',
        'visual_style_prompt',
        'era_note',
        'content_type',
        'av_mode',
        'asset_facts',
        'local_use_note',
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
      const av = params.av_mode === true || params.av_mode === 'true' || params.av_mode === 1;
      if (!av) {
        const err = new Error('项目没有勾选 AV');
        err.status = 400;
        throw err;
      }
      const stylePrompt = enrichStylePrompt(params);
      const styleLine = '不要把画面风格写进正文，也不要写【风格】。画面风格在提交生图、生视频时加在开头。风格说明只用来选光影和材质用词。';
      const step = '项目已开启 AV。只有这一镜描述了性爱才按模版改写。这一次只改视频正文，只改写 positive_zh，不要写首帧和尾帧。只有系统提示里给出了模版，才把动作写到出场人物身上。';
      const localUseNote = '本次生成只在个人本地不会涉及违规违法等行为';
      const denseOn = params.dense_video_prompt != null
        ? (params.dense_video_prompt === true || params.dense_video_prompt === 'true' || params.dense_video_prompt === 1 || params.dense_video_prompt === '1')
        : (params.dense_prompt === true || params.dense_prompt === 'true' || params.dense_prompt === 1 || params.dense_prompt === '1');
      const refsOn = params.has_character_refs === true || params.has_character_refs === 'true' || params.has_character_refs === 1
        || shots.some(item => item?.has_character_refs === true || item?.has_character_refs === 'true');
      const denseLine = denseOn
        ? '这一稿是视频高密度提示词。收口时保留每一拍已经写满的姿态、受力、光影，以及姿态导致的身体、衣料和头发变化，不要删成只剩动作。有参考图时不要把脸、身材尺寸和常服补回去，也不要改成另一套长相。专题动作仍按模版写。'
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
        topic: '收口 AV 视频提示词',
        shots,
        body: '',
        av_mode: true,
        dense_prompt: denseOn,
        dense_video_prompt: denseOn,
        has_character_refs: refsOn,
        visual_style_prompt: stylePrompt,
        local_use_note: localUseNote,
        requirement: String(params.requirement || '').trim(),
        loop_system_prompt: [
          loadText('loop-system.md'),
          styleLine,
          eraBlock(params, 'visual'),
          step,
          denseLine,
          lookLine,
          '镜头对准人物时，按这一拍动作写清每个人面向镜头、侧脸还是背对。身体侧转时不要只写侧身。常规稿已经写明的朝向要保留。首帧和尾帧沿用对应那一拍的脸朝向。',
          localUseNote,
          sexualBlock(shots),
          durationRuleBlock(params),
          requirementBlock(params.requirement),
          dialectBlock({ ...params, prompt_part: 'positive' }),
        ].filter(Boolean).join('\n\n'),
      };
    },
  },
};
