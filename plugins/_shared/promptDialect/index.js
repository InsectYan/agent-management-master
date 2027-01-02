'use strict';

const { resolve, matchDialectId, knownDialectId, readPack, DIALECT_IDS, GENERIC_ID } = require('./resolve');

function dialectBlock(input = {}) {
  const resolved = resolve(input.target_model || input.targetModel, input.prompt_part || input.part, input.dialect_id);
  const size = [];
  const width = Number(input.width) || 0;
  const height = Number(input.height) || 0;
  if (width > 0 && height > 0) size.push(`本次尺寸：${width}×${height}。`);
  const model = String(input.target_model || '').trim();
  return [
    `本次提示词方言：${resolved.dialect_id}。`,
    model ? `目标模型或工作流：${model}。` : '还没有选定生成模型，按通用方案写。',
    size.join(''),
    resolved.packText,
  ].filter(Boolean).join('\n');
}

module.exports = {
  resolve,
  matchDialectId,
  knownDialectId,
  readPack,
  dialectBlock,
  DIALECT_IDS,
  GENERIC_ID,
};
