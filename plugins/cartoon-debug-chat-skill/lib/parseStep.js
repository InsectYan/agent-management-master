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

function parseDebugChatStep(rawText) {
  const parsed = readJsonObject(rawText);
  const reply = readText(parsed, rawText, 'reply')
    || readText(parsed, rawText, 'summary')
    || String(rawText || '').trim();
  return {
    continue: false,
    done: true,
    thinking: String(parsed.thinking || '').trim(),
    reply,
    summary: reply,
    prompt: readText(parsed, rawText, 'prompt'),
    image_text: readText(parsed, rawText, 'image_text'),
  };
}

module.exports = { parseDebugChatStep };
