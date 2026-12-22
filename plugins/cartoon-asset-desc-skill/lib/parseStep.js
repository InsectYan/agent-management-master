'use strict';

const { readJsonObject } = require('../../_shared/productionSource');

function unescapeJson(value) {
  return String(value || '')
    .replace(/\\n/g, '\n')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
    .trim();
}

function readField(rawText, key) {
  const source = String(rawText || '');
  const matched = source.match(new RegExp(`"${key}"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"`));
  if (!matched) return '';
  return unescapeJson(matched[1]);
}

function readText(parsed, rawText, key) {
  const direct = parsed && parsed[key] != null ? String(parsed[key]) : '';
  return (direct || readField(rawText, key)).replace(/\r\n/g, '\n').trim();
}

function parseDescStep(rawText) {
  const parsed = readJsonObject(rawText);
  const description = readText(parsed, rawText, 'description')
    || readText(parsed, rawText, 'prompt');
  const consistencyNote = readText(parsed, rawText, 'consistency_note');
  const gridCameraNote = readText(parsed, rawText, 'grid_camera_note');
  const overheadNote = readText(parsed, rawText, 'overhead_note');
  const reply = String(parsed.reply || parsed.summary || description).trim();
  return {
    continue: false,
    done: true,
    thinking: String(parsed.thinking || '').trim(),
    reply,
    summary: reply,
    description,
    prompt: description,
    consistency_note: consistencyNote,
    grid_camera_note: gridCameraNote,
    overhead_note: overheadNote,
  };
}

module.exports = { parseDescStep };
