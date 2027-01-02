'use strict';

const fs = require('fs');
const path = require('path');

const PACK_DIR = path.join(__dirname, 'packs');
const GENERIC_ID = 'generic';

const DIALECT_IDS = [
  'generic',
  'minimax-h3-video',
  'minimax-h3-image',
  'qwen-image-21',
  'online-image',
  'online-video',
];

function textOf(value) {
  return String(value || '').trim();
}

function isImagePart(part) {
  const value = textOf(part);
  return value === 'frame_start' || value === 'frame_end' || value === 'start' || value === 'end' || value === 'image';
}

function isH3Name(text) {
  return /minimax|h3/i.test(text);
}

function isH3ImageName(text) {
  if (!isH3Name(text)) return false;
  if (/视频/.test(text) || /\[RefMod\]/i.test(text)) return false;
  return /图/.test(text) || /image/i.test(text) || /生图/.test(text);
}

function isH3VideoName(text) {
  if (/\[RefMod\]/i.test(text)) return true;
  if (!isH3Name(text)) return false;
  if (isH3ImageName(text)) return false;
  return true;
}

function matchDialectId(name, part) {
  const text = textOf(name);
  if (!text) return GENERIC_ID;

  if (/qwen-image-3/i.test(text) || /wan2\.7-image/i.test(text)) return 'online-image';
  if (/qwen[-_]?image[-_. ]?2\.?1/i.test(text)) return 'qwen-image-21';
  if (/wan3\.0-video|HappyHorse|HappyWan/i.test(text)) return 'online-video';

  if (isH3ImageName(text)) return 'minimax-h3-image';
  if (isH3Name(text) && isImagePart(part) && !/视频/.test(text) && !/\[RefMod\]/i.test(text)) {
    return 'minimax-h3-image';
  }
  if (isH3VideoName(text) && isH3Name(text)) return 'minimax-h3-video';
  if (/\[RefMod\]/i.test(text) || /文生视频|图生视频/i.test(text)) return 'minimax-h3-video';

  return GENERIC_ID;
}

function knownDialectId(value) {
  const id = textOf(value);
  return DIALECT_IDS.includes(id) ? id : '';
}

function readPack(dialectId) {
  const id = knownDialectId(dialectId) || GENERIC_ID;
  const filePath = path.join(PACK_DIR, `${id}.md`);
  if (!fs.existsSync(filePath)) {
    return fs.readFileSync(path.join(PACK_DIR, `${GENERIC_ID}.md`), 'utf8').trim();
  }
  return fs.readFileSync(filePath, 'utf8').trim();
}

function resolve(name, part, dialectId) {
  const forced = knownDialectId(dialectId);
  const id = forced || matchDialectId(name, part);
  return {
    dialect_id: id,
    packText: readPack(id),
  };
}

module.exports = {
  DIALECT_IDS,
  GENERIC_ID,
  matchDialectId,
  knownDialectId,
  readPack,
  resolve,
};
