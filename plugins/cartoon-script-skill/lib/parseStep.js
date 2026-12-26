'use strict';

const { normalizeOmissions } = require('../../_shared/storyCoverage');
const { settleScript, repairLines } = require('./scriptGate');
const { adultsConfirmed, hasActionChange, sexualActText } = require('../../_shared/actionLibrary');

function stripThink(text) {
  return String(text || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```(?:json)?/gi, '')
    .replace(/```/g, '')
    .trim();
}

function tryParseJsonObject(text) {
  const sources = [ stripThink(text), String(text || '') ];
  for (const raw of sources) {
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      const candidate = raw.match(/\{[\s\S]*\}/)?.[0];
      if (!candidate) continue;
      try {
        const parsed = JSON.parse(candidate);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch {
        /* try next source */
      }
    }
  }
  return null;
}

function unescapeJsonString(body) {
  return body.replace(/\\(u[0-9a-fA-F]{4}|["\\/bfnrt])/g, (all, token) => {
    if (token[0] === 'u') return String.fromCharCode(parseInt(token.slice(1), 16));
    return ({ '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' })[token] || token;
  });
}

function readOneJsonString(text, at, key) {
  let i = text.indexOf(':', at + key.length);
  if (i < 0) return '';
  i += 1;
  while (i < text.length && /\s/.test(text[i])) i += 1;
  if (text[i] !== '"') return '';
  i += 1;
  let raw = '';
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\') {
      raw += ch + (text[i + 1] || '');
      i += text[i + 1] ? 2 : 1;
      continue;
    }
    if (ch === '"') break;
    raw += ch;
    i += 1;
  }
  return unescapeJsonString(raw).trim();
}

function wardrobeText(value) {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value !== 'object') return '';
  const uniform = String(value.uniform || value.base || '').trim();
  const state = String(value.state || value.status || '').trim();
  const lines = [];
  if (uniform) lines.push(uniform.startsWith('服装统一') ? uniform : `服装统一：${uniform}`);
  if (state) lines.push(state.startsWith('状态') ? state : `状态：${state}`);
  return lines.join('\n');
}

function purposeText(value) {
  const list = Array.isArray(value) ? value : [ value ];
  return list.map(item => String(item || '').trim()).filter(Boolean).join('、');
}

function sceneFrom(item) {
  const title = String(item?.title || item?.place || item?.location || '').trim();
  let summary = String(item?.summary || item?.content || item?.body || item?.text || '').trim();
  const dialogue = String(item?.dialogue || '').trim();
  if (dialogue && !summary.includes(dialogue)) summary = [ summary, dialogue ].filter(Boolean).join('\n');
  const purpose = purposeText(item?.purpose != null ? item.purpose : item?.function);
  const wardrobe = wardrobeText(item?.wardrobe);
  const sourceStart = String(item?.source_start || item?.opening || '').trim().slice(0, 240);
  const sourceEnd = String(item?.source_end || item?.closing || '').trim().slice(0, 240);
  if (!title && !summary) return null;
  const scene = { title, summary, purpose, source_start: sourceStart, source_end: sourceEnd };
  if (wardrobe) scene.wardrobe = wardrobe;
  return scene;
}

function scenesFromList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(sceneFrom).filter(Boolean);
}

/** JSON 被对白引号截断时，按 title / summary 把已经写出的场次拣回来。 */
function salvageScenes(text) {
  const source = String(text || '');
  const scenes = [];
  let from = 0;
  while (from < source.length) {
    const at = source.indexOf('"title"', from);
    if (at < 0) break;
    const title = readOneJsonString(source, at, '"title"');
    const nextTitle = source.indexOf('"title"', at + 7);
    const summaryAt = source.indexOf('"summary"', at + 7);
    const summary = summaryAt >= 0 && (nextTitle < 0 || summaryAt < nextTitle)
      ? readOneJsonString(source, summaryAt, '"summary"')
      : '';
    if (title || summary) scenes.push({ title, summary });
    from = at + 7;
  }
  return scenes;
}

function scriptDataOf(parsed) {
  const raw = parsed?.script_data;
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw === 'string') {
    try {
      const again = JSON.parse(raw);
      if (again && typeof again === 'object') return again;
    } catch {
      /* ignore */
    }
  }
  return {};
}

function parseScriptStep(rawText, ctx = {}) {
  const closed = tryParseJsonObject(rawText);
  const parsed = closed || {};
  const data = scriptDataOf(parsed);
  const input = ctx.input || {};
  const characters = Array.isArray(data.characters) ? data.characters.map(item => ({
    name: String(item?.name || '').trim(),
    look: String(item?.look || item?.appearance || '').trim(),
  })).filter(item => item.name) : [];
  let scenes = scenesFromList(data.scenes);
  if (!scenes.length) scenes = scenesFromList(parsed.scenes);
  const truncated = !closed && (scenes.length > 0 || salvageScenes(rawText).length > 0 || /"scenes"\s*:/.test(String(rawText || '')));
  if (!scenes.length) scenes = salvageScenes(rawText);
  const draft = {
    logline: String(data.logline || data.one_line || '').trim(),
    summary: String(data.summary || '').trim(),
    characters,
    scenes,
    omissions: normalizeOmissions(data.omissions != null ? data.omissions : parsed.omissions),
  };
  const avMode = input.av_mode === true || input.av_mode === 1 || input.av_mode === '1' || input.av_mode === 'true';
  const settled = settleScript(draft, input.body, 0, { requireWardrobe: avMode, coverStory: true });
  const issues = settled.issues.slice();
  if (avMode) {
    const summaries = (settled.script.scenes || []).map(scene => String(scene?.summary || '')).join('\n');
    const chapter = [ input.body, input.asset_facts, summaries ].join('\n');
    if (sexualActText(chapter) && adultsConfirmed(chapter) && !hasActionChange(summaries)) {
      issues.push('性爱场次没有动作变化，按给出的动作模版补 3 到 5 个看得见的动作');
    }
  }
  if (truncated) {
    issues.unshift('回答在写完前被截断。请把这一章的全部场次重新写成一个完整 JSON，已经写出的场次也要重写进去');
  }
  const step = Number(ctx.step) || 0;
  const maxSteps = Number(ctx.maxSteps) > 0 ? Number(ctx.maxSteps) : 1;
  const canRepair = issues.length > 0 && step < maxSteps - 1;
  const shown = issues.slice(0, 8);
  const repairNotes = issues.length
    ? shown
      .concat(issues.length > shown.length ? [ `另有 ${issues.length - shown.length} 条` ] : [])
      .concat(repairLines(settled.script, input.body))
      .join('\n')
    : '';
  const reply = issues.length
    ? shown.slice(0, 4).join('；')
    : String(parsed.reply || parsed.summary || draft.summary || '').trim();
  return {
    continue: canRepair,
    done: !canRepair,
    thinking: String(parsed.thinking || '').trim(),
    reply,
    summary: reply,
    repair_notes: repairNotes,
    script_data: {
      ...settled.script,
      summary: settled.script.summary || reply,
      accepted: issues.length === 0,
      reject_reasons: issues,
      truncated,
    },
  };
}

module.exports = { parseScriptStep };
