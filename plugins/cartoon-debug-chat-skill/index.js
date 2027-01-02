'use strict';

const fs = require('fs');
const path = require('path');
const { parseDebugChatStep } = require('./lib/parseStep');
const { dialectBlock } = require('../_shared/promptDialect');

function loadText(name) {
  return fs.readFileSync(path.join(__dirname, 'templates', name), 'utf8').trim();
}

module.exports = {
  name: 'cartoon-debug-chat-skill',
  project: 'cartoon',
  version: '0.1.0',
  description: '调试对话：按当前模型和尺寸改首帧、尾帧或视频提示词',
  scheme: 'loop',
  routes: [
    {
      path: '/api/skills/cartoon-debug-chat/invoke',
      method: 'POST',
      description: '调试提示词对话',
      requiresAuth: false,
    },
  ],
  dbTables: [],
  memoryConfig: { enabled: false, type: 'file', scope: 'work' },
  config: {
    llmDefaultProfile: 'ollama-qwen',
    actionDefaults: { POST: 'chat' },
    loop: {
      maxSteps: 1,
      stopWhen: 'llm-done',
      systemPromptFile: 'loop-system.md',
      temperature: 0.5,
      maxTokens: 16384,
      localMaxTokens: 16384,
      llmTimeoutMs: 21600000,
      localLlmTimeoutMs: 21600000,
      parseStepOutput: parseDebugChatStep,
      jsonSchemaHint: '{"done":true,"continue":false,"thinking":"","reply":"","prompt":"","image_text":""}',
      userContextFields: [
        'expert',
        'part',
        'target_model',
        'dialect_id',
        'width',
        'height',
        'prompt',
        'image_text',
        'gallery',
        'project_brief',
        'history',
        'message',
      ],
      initialState: { thinking: '', reply: '', summary: '', prompt: '', image_text: '' },
      stateMerge: {
        thinking: 'replace',
        reply: 'replace',
        summary: 'replace',
        prompt: 'replace',
        image_text: 'replace',
      },
    },
  },
  callbacks: {
    async beforeExecute(ctx, params) {
      return {
        ...params,
        action: 'chat',
        expert: String(params.expert || '').trim(),
        part: String(params.part || 'start').trim(),
        target_model: String(params.target_model || '').trim(),
        dialect_id: String(params.dialect_id || '').trim(),
        width: Number(params.width) || 0,
        height: Number(params.height) || 0,
        prompt: String(params.prompt || ''),
        image_text: String(params.image_text || ''),
        gallery: String(params.gallery || ''),
        project_brief: String(params.project_brief || ''),
        history: String(params.history || ''),
        message: String(params.message || '').trim(),
        loop_system_prompt: [
          loadText('loop-system.md'),
          dialectBlock({
            ...params,
            target_model: String(params.target_model || '').trim(),
            dialect_id: String(params.dialect_id || '').trim(),
            width: Number(params.width) || 0,
            height: Number(params.height) || 0,
            part: String(params.part || 'start').trim(),
          }),
        ].filter(Boolean).join('\n\n'),
      };
    },
  },
};
