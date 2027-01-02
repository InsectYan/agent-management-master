'use strict';

const { normalizeOmissions } = require('../../_shared/storyCoverage');

const SHOT_SIZES = [ '极远景', '远景', '全景', '中景', '近景', '特写', '大特写' ];
const CAMERA_MOVES = [ '固定', '推', '急推', '拉', '急拉', '摇', '移', '跟', '升', '降', '甩', '震颤', '旋转' ];
const DEFAULT_DURATION_SEC = 10;

function videoMaxSecOf(meta = {}) {
  const n = Number(meta?.input?.video_max_sec);
  return [ 5, 10, 15, 20 ].includes(n) ? n : 15;
}

function clampDurationSec(value, fallback = DEFAULT_DURATION_SEC, maxSec = 15) {
  const n = Number(value);
  const max = [ 5, 10, 15, 20 ].includes(Number(maxSec)) ? Number(maxSec) : 15;
  if (!Number.isFinite(n)) return Math.min(max, Math.max(2, fallback));
  return Math.min(max, Math.max(2, Math.round(n)));
}

function speechSeconds(dialogue) {
  const chars = String(dialogue || '').replace(/\s+/g, '').replace(/[「」“”‘’]/g, '').length;
  if (!chars) return 0;
  return Math.ceil(chars / 4);
}

function fitDurationSec(proposed, dialogue, fallback = DEFAULT_DURATION_SEC, maxSec = 15) {
  const n = Number(proposed);
  const raw = Number.isFinite(n) ? Math.round(n) : fallback;
  const video = clampDurationSec(raw, fallback, maxSec);
  const speech = speechSeconds(dialogue);
  if (!speech) return video;
  const withSpeech = Math.max(video, speech);
  const chosen = raw > video ? Math.max(withSpeech, raw) : withSpeech;
  return Math.min(Math.max(maxSec, 20), chosen);
}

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
      return JSON.parse(raw);
    } catch {
      const candidate = raw.match(/\{[\s\S]*\}/)?.[0];
      if (!candidate) continue;
      try {
        return JSON.parse(candidate);
      } catch {
        /* try next source */
      }
    }
  }
  return null;
}

function normalizeOneShotSize(value) {
  const text = String(value || '').trim();
  if (SHOT_SIZES.includes(text)) return text;
  if (/大特写|极特写/.test(text)) return '大特写';
  if (/特写|微距/.test(text)) return '特写';
  if (/近景/.test(text)) return '近景';
  if (/中景|半身/.test(text)) return '中景';
  if (/全景|全身/.test(text)) return '全景';
  if (/极远|大远/.test(text)) return '极远景';
  if (/远景/.test(text)) return '远景';
  return '中景';
}

/** 主景别多选：数组 / 逗号串 / 单值 → 去重列表 */
function normalizeShotSizes(value) {
  let raw = [];
  if (Array.isArray(value)) raw = value;
  else if (value != null && value !== '') raw = String(value).split(/[,，、|/]+/);
  const list = [];
  for (const item of raw) {
    const size = normalizeOneShotSize(item);
    if (size && !list.includes(size)) list.push(size);
  }
  return list.length ? list : [ '中景' ];
}

function matchCameraMove(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (CAMERA_MOVES.includes(text)) return text;
  if (/急推|快速推/.test(text)) return '急推';
  if (/急拉|快速拉/.test(text)) return '急拉';
  if (/推/.test(text)) return '推';
  if (/拉/.test(text)) return '拉';
  if (/摇/.test(text)) return '摇';
  if (/移|横移/.test(text)) return '移';
  if (/跟/.test(text)) return '跟';
  if (/升/.test(text)) return '升';
  if (/降/.test(text)) return '降';
  if (/甩/.test(text)) return '甩';
  if (/震|抖/.test(text)) return '震颤';
  if (/旋|环绕/.test(text)) return '旋转';
  if (/固定/.test(text)) return '固定';
  return '';
}

function normalizeCameraMoves(value, fallback = '固定') {
  let raw = [];
  if (Array.isArray(value)) raw = value;
  else if (value != null && value !== '') raw = String(value).split(/[,，、|/→>]+/);
  const list = [];
  for (const item of raw) {
    const move = matchCameraMove(item);
    if (move && !list.includes(move)) list.push(move);
  }
  if (!list.length) return [ matchCameraMove(fallback) || '固定' ];
  return list;
}

function objectEnd(text, open) {
  let depth = 0;
  let quote = false;
  let escape = false;
  for (let i = open; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === '\\') {
        escape = true;
        continue;
      }
      if (ch === '"') quote = false;
      continue;
    }
    if (ch === '"') {
      quote = true;
      continue;
    }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function readLooseString(text, key) {
  const token = `"${key}"`;
  const at = text.indexOf(token);
  if (at < 0) return '';
  let i = text.indexOf(':', at + token.length);
  if (i < 0) return '';
  i += 1;
  while (i < text.length && /\s/.test(text[i])) i += 1;
  if (text[i] !== '"') return '';
  i += 1;
  let raw = '';
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\') {
      raw += text[i + 1] || '';
      i += text[i + 1] ? 2 : 1;
      continue;
    }
    if (ch === '"') break;
    raw += ch;
    i += 1;
  }
  return raw.trim();
}

function clipFragment(fragment) {
  const source = String(fragment || '');
  const text = [
    readLooseString(source, 'description'),
    readLooseString(source, 'coverage'),
    readLooseString(source, 'summary'),
    readLooseString(source, 'dialogue'),
  ].find(Boolean) || source.replace(/\s+/g, ' ').trim();
  const clip = text.replace(/\s+/g, ' ').trim();
  if (!clip) return '后半段没有写完';
  return clip.length > 80 ? `${clip.slice(0, 80)}…` : clip;
}

/** 模型写到字数上限时 JSON 会被截断。闭合的镜头留下，没闭合的那条记下来。 */
function salvageShotItems(text) {
  const raw = stripThink(text);
  const key = raw.search(/"shots"\s*:/);
  if (key < 0) return { shots: [], dropped: '' };
  const start = raw.indexOf('[', key);
  if (start < 0) return { shots: [], dropped: '' };
  const shots = [];
  let dropped = '';
  let i = start + 1;
  while (i < raw.length) {
    while (i < raw.length && ' \n\r\t,'.includes(raw[i])) i += 1;
    if (i >= raw.length || raw[i] === ']') break;
    if (raw[i] !== '{') break;
    const end = objectEnd(raw, i);
    if (end < 0) {
      dropped = raw.slice(i);
      break;
    }
    try {
      shots.push(JSON.parse(raw.slice(i, end + 1)));
    } catch {
      dropped = raw.slice(i);
      break;
    }
    i = end + 1;
  }
  return { shots, dropped };
}

function sourceIndexes(value) {
  const raw = Array.isArray(value) ? value : [];
  const list = [];
  raw.forEach(item => {
    const n = Number(item);
    if (Number.isInteger(n) && n > 0 && !list.includes(n)) list.push(n);
  });
  return list;
}

function parseStoryboardStep(rawText, meta = {}) {
  const closed = tryParseJsonObject(rawText);
  const parsed = closed || {};
  const expandOne = meta?.input?.expand_one === true
    || meta?.input?.expand_one === 'true'
    || meta?.input?.expand_one === 1
    || meta?.input?.expand_one === '1';
  const maxSec = videoMaxSecOf(meta);
  const seedDuration = fitDurationSec(
    meta?.input?.seed_shot?.duration_sec,
    meta?.input?.seed_shot?.dialogue,
    DEFAULT_DURATION_SEC,
    maxSec,
  );
  let sourceShots = Array.isArray(parsed.shots) ? parsed.shots : [];
  let droppedFragment = '';
  if (!closed && !expandOne) {
    const salvaged = salvageShotItems(rawText);
    if (!sourceShots.length) sourceShots = salvaged.shots;
    droppedFragment = salvaged.dropped;
  }
  const shots = (expandOne ? sourceShots.slice(0, 1) : sourceShots).map(item => {
    const sizes = normalizeShotSizes(
      item?.shot_sizes != null ? item.shot_sizes : item?.shot_size,
    );
    const moves = normalizeCameraMoves(item?.camera_moves != null ? item.camera_moves : item?.camera_move);
    const sceneIndex = Number(item?.scene_index);
    return {
      description: String(item?.description || item?.coverage || item?.summary || item?.text || '').trim(),
      scene_index: Number.isInteger(sceneIndex) && sceneIndex > 0 ? sceneIndex : undefined,
      duration_sec: fitDurationSec(item?.duration_sec, item?.dialogue, expandOne ? seedDuration : DEFAULT_DURATION_SEC, maxSec),
      shot_size: sizes.join(','),
      shot_sizes: sizes,
      camera_moves: moves,
      camera_move: moves.join(','),
      dialogue: String(item?.dialogue || '').trim(),
      source_indexes: sourceIndexes(item?.source_indexes),
      wardrobe_state: String(item?.wardrobe_state || '').trim(),
    };
  }).filter(item => item.description);
  const reply = String(parsed.reply || parsed.summary || '').trim() || `拆出 ${shots.length} 段剧情`;
  const omissions = normalizeOmissions(parsed.omissions);
  if (droppedFragment) {
    omissions.push({
      target: '分镜',
      notice: '分镜删减',
      reason: `回答写到一半被截断，最后一条没闭合的镜头没有保存：${clipFragment(droppedFragment)}`,
    });
  }
  return {
    continue: false,
    done: true,
    thinking: String(parsed.thinking || '').trim(),
    reply,
    summary: reply,
    shots,
    omissions,
  };
}

module.exports = { parseStoryboardStep, clampDurationSec, normalizeShotSizes, videoMaxSecOf };
