'use strict';

const fs = require('fs');
const path = require('path');
const { readProductionSource } = require('../_shared/productionSource');
const { detectXianxia, eraBlock, durationRuleBlock } = require('../_shared/cartoonPromptKit');
const { enrichStylePrompt } = require('../_shared/styleLibrary');
const { parseStoryboardStep } = require('./lib/parseStep');
const { sceneAvBlock } = require('../_shared/actionLibrary');
const { contentTypeGuide } = require('../_shared/contentTypeGuide');

function loadTemplate(name) {
  const filePath = path.join(__dirname, 'templates', name);
  return fs.readFileSync(filePath, 'utf8').trim();
}

function directionBlock(mode) {
  const note = mode === 'outline'
    ? '这一步是大纲。下文短表用来决定拆几条、站位、动作是否具体、对白怎么拆、前后姿态怎么接。不要在 description 里写【0-X秒】时间轴，也不要把词库整段抄进 description。shot_sizes、camera_moves 从下文景别和运镜里选，并收成平台枚举。输出仍是 JSON shots，方言由写词阶段处理。'
    : mode === 'expand'
      ? '这一步是单镜扩写。下文短表照用。一镜到底和不切镜头按需要分开选用，运镜不另加强限制。整段不是一镜到底时，镜头说明放在每个时间档开头，格式仍是一整段。一次性肢体动作约 0.5 秒。同场场景和光线沿用 scene_sheet，不要改房间和明暗。输出仍是 JSON shots，方言由写词阶段处理。'
      : '这一步直接出完整分镜。下文短表落实进每条 description，写法与单镜扩写相同。输出仍是 JSON shots，方言由写词阶段处理。';
  return [ note, '', loadTemplate('action-terms.md') ].join('\n');
}

function truthy(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

function storyboardSceneText(params, body, script, expandOne) {
  const facts = String(params.asset_facts || '');
  if (expandOne) {
    const seed = params.seed_shot && typeof params.seed_shot === 'object' ? params.seed_shot : {};
    return [ seed.description, seed.coverage, seed.dialogue, seed.source_excerpt, facts ].join('\n');
  }
  const spans = Array.isArray(params.scene_spans) ? params.scene_spans : [];
  if (spans.length) {
    const scenes = Array.isArray(script?.scenes) ? script.scenes : [];
    return [
      ...scenes.map(scene => [ scene?.title, scene?.summary, scene?.wardrobe ].join('\n')),
      ...spans.flatMap(span => (Array.isArray(span?.paragraphs) ? span.paragraphs : []).map(item => item?.text || item)),
      facts,
    ].join('\n');
  }
  return [ body, facts, JSON.stringify(script || {}) ].join('\n');
}

module.exports = {
  name: 'cartoon-storyboard-skill',
  project: 'cartoon',
  version: '0.3.1',
  description: '把已定稿剧本拆成分镜行，不回读章节原文，不提交 ComfyUI',
  scheme: 'loop',
  routes: [
    {
      path: '/api/skills/cartoon-storyboard/invoke',
      method: 'POST',
      description: '拆分镜',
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
      temperature: 0.4,
      maxTokens: 32768,
      localMaxTokens: 32768,
      llmTimeoutMs: 21600000,
      localLlmTimeoutMs: 21600000,
      parseStepOutput: parseStoryboardStep,
      jsonSchemaHint: '{"done":true,"continue":false,"thinking":"","reply":"","summary":"","shots":[{"description":"","scene_index":1,"duration_sec":10,"shot_sizes":["全景","中景","近景"],"camera_moves":["固定","推","摇"],"dialogue":""}],"omissions":[{"target":"","reason":""}]}',
      userContextFields: [
        'script_data',
        'scene_spans',
        'source_paragraphs',
        'body',
        'seed_shot',
        'outline_only',
        'expand_one',
        'min_shots',
        'scene_index',
        'visual_style',
        'visual_style_label',
        'visual_style_prompt',
        'genre',
        'genre_subcategory',
        'era_note',
        'is_xianxia',
        'content_type',
        'av_mode',
        'asset_facts',
        'prev_shot',
        'repair_note',
        'video_max_sec',
        'dialogue_extra_sec',
      ],
      initialState: { thinking: '', reply: '', summary: '', shots: [], omissions: [] },
      stateMerge: {
        thinking: 'replace',
        reply: 'replace',
        summary: 'replace',
        shots: 'replace',
        omissions: 'replace',
      },
    },
  },
  callbacks: {
    async beforeExecute(ctx, params) {
      const script = params.script_data;
      if (!script || typeof script !== 'object') {
        const err = new Error('需要剧本');
        err.status = 400;
        throw err;
      }
      const outlineOnly = truthy(params.outline_only);
      const expandOne = truthy(params.expand_one);
      const body = expandOne ? '' : String(params.body || '');
      const routeInput = {
        ...params,
        body,
        visual_style: String(params.visual_style || ''),
        visual_style_label: String(params.visual_style_label || ''),
        visual_style_prompt: enrichStylePrompt(params),
        genre: String(params.genre || ''),
        genre_subcategory: String(params.genre_subcategory || ''),
      };
      const isXianxia = detectXianxia(routeInput);
      let loopSystemPrompt;
      let topic = isXianxia ? '修仙漫剧分镜' : '漫剧分镜';
      if (outlineOnly) {
        topic = '漫剧镜头大纲';
        loopSystemPrompt = [ loadTemplate('outline-system.md'), '', directionBlock('outline'), eraBlock(params, 'script') ].filter(Boolean).join('\n');
      } else if (expandOne) {
        topic = '漫剧单镜扩写';
        const seed = params.seed_shot && typeof params.seed_shot === 'object' ? { ...params.seed_shot } : {};
        delete seed.prev_shot;
        const blocks = [
          loadTemplate('expand-one-system.md'),
          '',
          directionBlock('expand'),
          '',
          'seed_shot：' + JSON.stringify(seed),
        ];
        const prevShot = params.prev_shot || params.seed_shot?.prev_shot || null;
        if (prevShot) blocks.push('prev_shot：' + JSON.stringify(prevShot));
        const era = eraBlock(params, 'script');
        if (era) blocks.push(era);
        loopSystemPrompt = blocks.join('\n');
      } else {
        loopSystemPrompt = [
          loadTemplate('loop-system.md'),
          '',
          directionBlock('full'),
          eraBlock(params, 'script'),
        ].filter(Boolean).join('\n');
      }
      const avMode = truthy(params.av_mode);
      const avBlock = sceneAvBlock({
        av_mode: avMode,
        text: storyboardSceneText(params, body, script, expandOne),
        asset_facts: params.asset_facts,
      });
      return {
        ...params,
        ...readProductionSource(params),
        action: 'draft',
        topic,
        script_data: script,
        body,
        seed_shot: params.seed_shot && typeof params.seed_shot === 'object'
          ? (({ prev_shot, ...seed }) => seed)(params.seed_shot)
          : (params.seed_shot || null),
        scene_index: outlineOnly && Number(params.scene_index) > 0 ? Math.round(Number(params.scene_index)) : undefined,
        prev_shot: (expandOne || outlineOnly) ? (params.prev_shot || params.seed_shot?.prev_shot || null) : undefined,
        source_paragraphs: outlineOnly && Array.isArray(params.source_paragraphs) ? params.source_paragraphs : undefined,
        scene_spans: outlineOnly && Array.isArray(params.scene_spans) ? params.scene_spans : undefined,
        loop_json_schema_hint: outlineOnly
          ? '{"done":true,"continue":false,"thinking":"","reply":"","summary":"","shots":[{"description":"","scene_index":1,"duration_sec":10,"shot_sizes":["中景"],"camera_moves":["固定"],"dialogue":"","source_indexes":[1]}],"omissions":[]}'
          : undefined,
        outline_only: outlineOnly,
        expand_one: expandOne,
        min_shots: outlineOnly
          ? (Number(params.min_shots) > 0
            ? Math.round(Number(params.min_shots))
            : Math.max(minStoryUnits(body.length), 1))
          : undefined,
        visual_style: routeInput.visual_style,
        visual_style_label: routeInput.visual_style_label,
        visual_style_prompt: routeInput.visual_style_prompt,
        genre: routeInput.genre,
        genre_subcategory: routeInput.genre_subcategory,
        is_xianxia: isXianxia,
        av_mode: avMode,
        loop_system_prompt: [
          loopSystemPrompt,
          contentTypeGuide(params.content_type, 'storyboard'),
          avBlock,
          durationRuleBlock(params),
          String(params.repair_note || '').trim()
            ? `上一稿被退回：\n${String(params.repair_note).trim()}`
            : '',
        ].filter(Boolean).join('\n\n'),
      };
    },
  },
};
