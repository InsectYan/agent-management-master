'use strict';

const fs = require('fs');
const path = require('path');
const { parseSheetStep } = require('./lib/parseStep');
const { packStyles, scrubCharacterNotes } = require('../_shared/styleLibrary');

function loadText(name) {
  return fs.readFileSync(path.join(__dirname, 'templates', name), 'utf8').trim();
}

module.exports = {
  name: 'cartoon-asset-sheet-skill',
  project: 'cartoon',
  version: '0.1.0',
  description: '为人物或场景写一张设定总图的生图提示词，不写视频提示词',
  scheme: 'loop',
  routes: [
    {
      path: '/api/skills/cartoon-asset-sheet/invoke',
      method: 'POST',
      description: '写设定总图提示词',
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
      maxTokens: 8192,
      localMaxTokens: 8192,
      llmTimeoutMs: 21600000,
      localLlmTimeoutMs: 21600000,
      parseStepOutput: parseSheetStep,
      jsonSchemaHint: '{"done":true,"continue":false,"thinking":"","reply":"","summary":"","prompt":""}',
      userContextFields: [ 'kind', 'name', 'look', 'note', 'visual_style_label', 'visual_style_prompt', 'era_note', 'sparse', 'av_nude', 'formula', 'style_sheet' ],
      initialState: { thinking: '', reply: '', summary: '', prompt: '' },
      stateMerge: {
        thinking: 'replace',
        reply: 'replace',
        summary: 'replace',
        prompt: 'replace',
      },
    },
  },
  callbacks: {
    async beforeExecute(ctx, params) {
      const kind = params.kind === 'scene' ? 'scene' : (params.kind === 'character' ? 'character' : '');
      const name = String(params.name || '').trim();
      if (!kind || !name) {
        const err = new Error('需要人物或场景的名称');
        err.status = 400;
        throw err;
      }
      const styleIds = Array.isArray(params.style_ids) ? params.style_ids : [ params.visual_style ];
      const packed = packStyles(kind, styleIds);
      return {
        action: 'draft',
        topic: kind === 'scene' ? `场景设定图 ${name}` : `人物设定图 ${name}`,
        kind,
        name,
        look: (kind === 'character' ? scrubCharacterNotes(params.look) : String(params.look || '')).slice(0, 1500),
        note: (kind === 'character' ? scrubCharacterNotes(params.note) : String(params.note || '')).slice(0, 500),
        visual_style_label: String(params.visual_style_label || '').slice(0, 80),
        visual_style_prompt: String(params.visual_style_prompt || '').slice(0, 2000),
        era_note: String(params.era_note || '').slice(0, 2000),
        sparse: params.sparse ? '1' : '0',
        av_nude: params.av_nude === true || params.av_nude === 1 || params.av_nude === '1' || params.av_nude === 'true',
        formula: packed.formula,
        style_sheet: packed.styleSheet,
        loop_system_prompt: [
          loadText('loop-system.md'),
          kind === 'character'
            ? '人物资产排布锁定：无论哪种模型、哪种画风，三视图都必须写成左侧大幅面部特写，右侧正面、侧面、背面三张无头全身，颈部平齐裁切，不画头部和脸。'
            : '',
        ].filter(Boolean).join('\n\n'),
      };
    },
  },
};
