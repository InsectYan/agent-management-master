'use strict';

function stripThink(text) {
  return String(text || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```(?:json)?/gi, '')
    .replace(/```/g, '')
    .trim();
}

function tryParseJsonObject(text) {
  const raw = stripThink(text);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {
    const candidate = raw.match(/\{[\s\S]*\}/)?.[0];
    if (!candidate) return null;
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      return null;
    }
  }
  return null;
}

function scriptTextOf(rawText) {
  const parsed = tryParseJsonObject(rawText);
  const fromField = String(parsed?.script_text || '').trim();
  if (fromField) return fromField;
  const stripped = stripThink(rawText);
  if (!stripped || stripped.startsWith('{')) return '';
  return stripped;
}

const { adultsConfirmed, hasActionChange, needsBeatFill } = require('../../_shared/actionLibrary');

function parseNovelScriptStep(rawText, ctx = {}) {
  const scriptText = scriptTextOf(rawText);
  const input = ctx.input || {};
  const avMode = input.av_mode === true || input.av_mode === 'true' || input.av_mode === 1;
  const chapter = [ input.body, input.asset_facts ].join('\n');
  const missingBeats = avMode && needsBeatFill(input.body) && adultsConfirmed(chapter) && !hasActionChange(scriptText);
  const ok = scriptText.length >= 20 && !missingBeats;
  const reply = missingBeats
    ? '性爱场面没有动作变化，按给出的动作模版补 3 到 5 个看得见的动作'
    : (scriptText.length >= 20 ? '已把小说转成剧本' : '没有得到剧本正文');
  const step = Number(ctx.step) || 0;
  const maxSteps = Number(ctx.maxSteps) > 0 ? Number(ctx.maxSteps) : 1;
  const canRepair = !ok && step < maxSteps - 1;
  return {
    continue: canRepair,
    done: !canRepair,
    thinking: '',
    reply,
    summary: reply,
    script_text: scriptText,
  };
}

module.exports = { parseNovelScriptStep };
