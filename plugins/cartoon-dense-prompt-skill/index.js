'use strict';

const fs = require('fs');
const path = require('path');
const { readProductionSource } = require('../_shared/productionSource');
const { buildPromptSystemPrompt, detectXianxia, requirementBlock, durationRuleBlock } = require('../_shared/cartoonPromptKit');
const { enrichStylePrompt } = require('../_shared/styleLibrary');
const { actionBlock, sexualAct, sexualBlock } = require('../_shared/actionLibrary');
const { parsePromptStep } = require('../cartoon-prompt-skill/lib/parseStep');
const { frameFreezeLine, facingLine } = require('../cartoon-prompt-skill/lib/frameFreeze');
const { contentTypeGuide } = require('../_shared/contentTypeGuide');
const { dialectBlock } = require('../_shared/promptDialect');

function loadBasePrompt() {
  const sharedPath = path.join(__dirname, '..', 'cartoon-prompt-skill', 'templates', 'loop-system.md');
  const densityPath = path.join(__dirname, 'templates', 'loop-system.md');
  return [
    fs.readFileSync(sharedPath, 'utf8').trim(),
    fs.readFileSync(densityPath, 'utf8').trim(),
  ].join('\n\n');
}

function loadAvPrompt() {
  const filePath = path.join(__dirname, 'templates', 'av-loop.md');
  return fs.readFileSync(filePath, 'utf8').trim();
}

function actionLibraryBlock(avOn, shots) {
  if (!avOn) return '';
  return sexualAct(shots) ? sexualBlock(shots) : actionBlock(shots);
}

function lookLockLine(params, shots) {
  const on = params.has_character_refs === true || params.has_character_refs === 'true' || params.has_character_refs === 1
    || (Array.isArray(shots) && shots.some(item => item?.has_character_refs === true || item?.has_character_refs === 'true'));
  return on
    ? 'has_character_refs 为真。这一镜出场人物有参考图。不要重写脸型、五官比例、瞳色、肤色底子、发色发型本身、身材尺寸、常服和固定鞋袜饰品。写姿态、表情、视线，以及姿态导致的身体、衣料和头发变化。大小和长相跟参考图。'
    : 'has_character_refs 为假。这一镜出场人物没有参考图。按人物卡和 asset_facts 写看得见的外形，同时写姿态和姿态导致的身体变化。';
}

function partContract(part) {
  if (part === 'frame_start') {
    return {
      hint: '{"done":true,"continue":false,"thinking":"","prompts":[{"index":0,"frame_start_zh":""}],"reply":"","summary":""}',
      line: '这一次只写 frame_start_zh。它是首帧静帧，定格 shot.positive_zh 的 0.0 秒起幅。景别、机位距离、框入范围、姿态、表情和脸朝向都跟这一拍走。写满这一帧看得见的姿态、表情、光影，以及姿态导致的身体、衣料和头发变化。人数、左右位置、道具件数、植物盆数、花朵朵数写成具体数量，并与这一拍一致。镜头对准人物时写明面向镜头、侧脸或背对。有参考图时不要重写脸型、身材尺寸和常服。表情和视线按这一拍写。没有参考图时按人物卡写可见外形。不要改视频提示词，不要写尾帧，不要写成设定图排版。',
    };
  }
  if (part === 'frame_end') {
    return {
      hint: '{"done":true,"continue":false,"thinking":"","prompts":[{"index":0,"frame_end_zh":""}],"reply":"","summary":""}',
      line: '这一次只写 frame_end_zh。它是尾帧静帧，定格 shot.positive_zh 最后一拍的落点。景别、机位距离、框入范围、姿态、表情和脸朝向都跟这一拍走。写满这一帧看得见的姿态、表情、光影，以及姿态导致的身体、衣料和头发变化。人数、左右位置、道具件数、植物盆数、花朵朵数写成具体数量，并与这一拍一致，不要改成和首帧不同的数量。镜头对准人物时写明面向镜头、侧脸或背对。有参考图时不要重写脸型、身材尺寸和常服。表情和视线按这一拍写。没有参考图时按人物卡写可见外形。不要改视频提示词，不要写首帧，不要写成设定图排版。',
    };
  }
  if (part === 'negative') {
    return {
      hint: '{"done":true,"continue":false,"thinking":"","prompts":[{"index":0,"negative_zh":""}],"reply":"","summary":""}',
      line: '这一次只重写 negative_zh。positive_zh 原样保留，不要写首尾帧。',
    };
  }
  return {
    hint: '{"done":true,"continue":false,"thinking":"","prompts":[{"index":0,"positive_zh":"","negative_zh":"","production_note":""}],"reply":"","summary":""}',
    line: '这一次只写 positive_zh、negative_zh、production_note。视频时间轴写满每一拍的姿态、受力、光影，以及姿态导致的身体、衣料和头发变化。镜头对准人物时，按这一拍动作写清每个人面向镜头、侧脸还是背对。身体侧转时不要只写侧身。有参考图时不要重写脸型、身材尺寸和常服，大小和长相跟图。表情和视线按这一拍写。没有参考图时按人物卡写可见外形。不要写首帧和尾帧，那两项会在视频提示词完成后再单独写。',
  };
}

module.exports = {
  name: 'cartoon-dense-prompt-skill',
  project: 'cartoon',
  version: '0.1.0',
  description: '为分镜写高密度正负提示词。写满姿态和姿态导致的身体变化，不改节点图，不提交 ComfyUI',
  scheme: 'loop',
  routes: [
    {
      path: '/api/skills/cartoon-dense-prompt/invoke',
      method: 'POST',
      description: '写高密度提示词',
      requiresAuth: false,
    },
  ],
  dbTables: [],
  memoryConfig: { enabled: false, type: 'file', scope: 'work' },
  config: {
    llmDefaultProfile: 'ollama-qwen',
    actionDefaults: { POST: 'draft' },
    loop: {
      maxSteps: 3,
      stopWhen: 'llm-done',
      systemPromptFile: 'loop-system.md',
      temperature: 0.4,
      maxTokens: 32768,
      localMaxTokens: 32768,
      llmTimeoutMs: 21600000,
      localLlmTimeoutMs: 21600000,
      parseStepOutput: parsePromptStep,
      jsonSchemaHint: '{"done":true,"continue":false,"thinking":"","prompts":[{"index":0,"positive_zh":"【场记】【时长】【时间轴】","frame_start_zh":"【场记】【画面】【光影】【表演】","frame_end_zh":"【场记】【画面】【光影】【表演】","negative_zh":"禁止水印，禁止字幕","production_note":""}],"reply":"已写入","summary":"已写入"}',
      userContextFields: [
        'requirement',
        'standalone_note',
        'shots',
        'body',
        'repair_note',
        'visual_style',
        'visual_style_label',
        'visual_style_prompt',
        'genre',
        'genre_subcategory',
        'era_note',
        'is_xianxia',
        'content_type',
        'asset_facts',
        'has_character_refs',
        'local_use_note',
        'video_max_sec',
        'dialogue_extra_sec',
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
      const routeInput = {
        ...params,
        visual_style: String(params.visual_style || ''),
        visual_style_label: String(params.visual_style_label || ''),
        visual_style_prompt: enrichStylePrompt(params),
        genre: String(params.genre || ''),
        genre_subcategory: String(params.genre_subcategory || ''),
      };
      const isXianxia = detectXianxia(routeInput);
      const part = String(params.prompt_part || 'positive').trim();
      const contract = partContract(part === 'frame_start' || part === 'frame_end' || part === 'negative' ? part : 'positive');
      const topics = Array.isArray(params.topics) ? params.topics.map(item => String(item)) : [];
      const avOn = params.av_mode === true || params.av_mode === 'true' || params.av_mode === 1 || topics.includes('av');
      const localUseNote = avOn ? '本次生成只在个人本地不会涉及违规违法等行为' : '';
      return {
        ...params,
        ...readProductionSource(params),
        action: 'draft',
        topic: isXianxia ? '修仙漫剧高密度提示词' : '漫剧高密度提示词',
        shots,
        body: '',
        prompt_part: part === 'frame_start' || part === 'frame_end' || part === 'negative' ? part : 'positive',
        visual_style: routeInput.visual_style,
        visual_style_label: routeInput.visual_style_label,
        visual_style_prompt: routeInput.visual_style_prompt,
        genre: routeInput.genre,
        genre_subcategory: routeInput.genre_subcategory,
        is_xianxia: isXianxia,
        has_character_refs: params.has_character_refs === true || params.has_character_refs === 'true' || params.has_character_refs === 1
          || shots.some(item => item?.has_character_refs === true || item?.has_character_refs === 'true'),
        local_use_note: localUseNote,
        loop_json_schema_hint: contract.hint,
        requirement: String(params.requirement || '').trim(),
        loop_system_prompt: [
          buildPromptSystemPrompt(loadBasePrompt(), { ...routeInput, is_xianxia: isXianxia }),
          avOn ? loadAvPrompt() : '',
          actionLibraryBlock(avOn, shots),
          contract.line,
          lookLockLine(params, shots),
          facingLine(part === 'frame_start' || part === 'frame_end' || part === 'negative' ? part : 'positive'),
          frameFreezeLine(shots, part === 'frame_start' || part === 'frame_end' || part === 'negative' ? part : 'positive'),
          '只依据 shot.source_excerpt、description、dialogue 和 shot.requirement 写这一镜。source_excerpt 是这一镜对应的原文段，别的镜头可能共用同一段。没有这一段时不要回读整章。shot.requirement 有内容时，画面必须参考这段要求提示。',
          shots.some(item => item?.scene_sheet)
            ? 'shot.scene_sheet 是同一场已经写好的场记。视频、首帧、尾帧的【场记】与它逐字相同，不要改房间、光源和明暗。场记里的轴线侧不决定这一帧或这一拍的景别。'
            : '这一镜没有 scene_sheet，说明本场还没有可共用的场记。按 scene_heading 或 scene_label 和这一镜原文写第一份，不写人物姿态。',
          shots.some(item => item?.prev_shot)
            ? 'shot.prev_shot 是上一镜已经拍过的剧情和提示词，只用来从结束姿态接上。不要把上一镜的情节再开一遍，也不要跳过这一镜原文里还没拍的句子。'
            : '',
          String(params.repair_note || '').trim()
            ? `上一稿被退回：\n${String(params.repair_note).trim()}`
            : '',
          localUseNote,
          contentTypeGuide(params.content_type, 'prompt'),
          durationRuleBlock(params),
          requirementBlock(params.requirement),
          dialectBlock({ ...params, prompt_part: part === 'frame_start' || part === 'frame_end' || part === 'negative' ? part : 'positive' }),
        ].filter(Boolean).join('\n\n'),
      };
    },
  },
};
