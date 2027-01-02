'use strict';

const fs = require('fs');
const path = require('path');
const { parseDescStep } = require('./lib/parseStep');
const { packStyles, scrubCharacterNotes } = require('../_shared/styleLibrary');
const { dialectBlock } = require('../_shared/promptDialect');

function loadText(name) {
  return fs.readFileSync(path.join(__dirname, 'templates', name), 'utf8').trim();
}

module.exports = {
  name: 'cartoon-asset-desc-skill',
  project: 'cartoon',
  version: '0.1.0',
  description: '按项目指定画风和资产公式写一条可生图的资产描述',
  scheme: 'loop',
  routes: [
    {
      path: '/api/skills/cartoon-asset-desc/invoke',
      method: 'POST',
      description: '写资产描述',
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
      maxTokens: 16384,
      localMaxTokens: 16384,
      llmTimeoutMs: 21600000,
      localLlmTimeoutMs: 21600000,
      parseStepOutput: parseDescStep,
      jsonSchemaHint: '{"done":true,"continue":false,"thinking":"","reply":"","summary":"","description":"","consistency_note":"","grid_camera_note":"","overhead_note":""}',
      userContextFields: [
        'kind', 'name', 'notes', 'costume_note',
        'visual_style', 'visual_style_label', 'visual_style_prompt',
        'genre', 'title', 'era_note', 'av_nude', 'formula', 'style_sheet',
        'dialect_id', 'target_model', 'width', 'height', 'face_template',
      ],
      initialState: {
        thinking: '', reply: '', summary: '', description: '', prompt: '',
        consistency_note: '', grid_camera_note: '', overhead_note: '',
      },
      stateMerge: {
        thinking: 'replace',
        reply: 'replace',
        summary: 'replace',
        description: 'replace',
        prompt: 'replace',
        consistency_note: 'replace',
        grid_camera_note: 'replace',
        overhead_note: 'replace',
      },
    },
  },
  callbacks: {
    async beforeExecute(ctx, params) {
      const kind = [ 'character', 'scene', 'prop' ].includes(params.kind) ? params.kind : '';
      const name = String(params.name || '').trim();
      if (!kind || !name) {
        const err = new Error('需要资产名称和类型');
        err.status = 400;
        throw err;
      }
      const styleIds = Array.isArray(params.style_ids) ? params.style_ids : [ params.visual_style ];
      const packed = packStyles(kind, styleIds);
      const topic = kind === 'scene' ? '场景描述' : (kind === 'prop' ? '道具描述' : '人物描述');
      const rawNotes = String(params.notes || '');
      const notes = (kind === 'character' ? scrubCharacterNotes(rawNotes) : rawNotes).slice(0, 12000);
      return {
        action: 'draft',
        topic: `${topic} ${name}`,
        kind,
        name,
        notes,
        costume_note: String(params.costume_note || '').slice(0, 2000),
        visual_style: String(params.visual_style || '').slice(0, 80),
        visual_style_label: String(params.visual_style_label || '').slice(0, 80),
        visual_style_prompt: String(params.visual_style_prompt || '').slice(0, 2000),
        genre: String(params.genre || '').slice(0, 120),
        title: String(params.title || '').slice(0, 80),
        era_note: String(params.era_note || '').slice(0, 2000),
        av_nude: params.av_nude === true || params.av_nude === 1 || params.av_nude === '1' || params.av_nude === 'true',
        face_template: String(params.face_template || '').trim().slice(0, 20),
        formula: packed.formula,
        style_sheet: packed.styleSheet,
        dialect_id: String(params.dialect_id || '').trim(),
        target_model: String(params.target_model || '').trim(),
        width: Number(params.width) || 0,
        height: Number(params.height) || 0,
        loop_system_prompt: [
          loadText('loop-system.md'),
          dialectBlock({
            dialect_id: String(params.dialect_id || '').trim(),
            target_model: String(params.target_model || '').trim(),
            width: Number(params.width) || 0,
            height: Number(params.height) || 0,
            prompt_part: 'image',
          }),
          kind === 'character'
            ? '人物资产排布锁定：参考图是面部特写。无论本次方言是哪一种模型，三视图都必须写成左侧大幅面部特写，右侧正面、侧面、背面三张无头全身，颈部平齐裁切，不画头部和脸。方言包里若写不要设定图排版，那是分镜静帧的规则，不改这一条资产三视图。'
            : '',
        ].filter(Boolean).join('\n\n'),
      };
    },
  },
};
