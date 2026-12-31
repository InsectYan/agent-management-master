'use strict';

const SIZE_WORDS = [
  '极近特写',
  '大特写',
  '极特写',
  '中近景',
  '中全景',
  '极远景',
  '近景',
  '特写',
  '全景',
  '远景',
  '中景',
];

const BEAT_RE = /【\s*(\d+(?:\.\d+)?)\s*[—–\-－~～到至]\s*(\d+(?:\.\d+)?)\s*】/g;

function sizesIn(text) {
  const source = String(text || '');
  const found = [];
  let index = 0;
  while (index < source.length) {
    const hit = SIZE_WORDS.find(word => source.startsWith(word, index));
    if (hit) {
      found.push(hit);
      index += hit.length;
    } else {
      index += 1;
    }
  }
  return found;
}

function videoBeats(text) {
  const source = String(text || '');
  const marks = [];
  const re = new RegExp(BEAT_RE.source, 'g');
  let match = re.exec(source);
  while (match) {
    marks.push({ start: Number(match[1]), end: Number(match[2]), index: match.index });
    match = re.exec(source);
  }
  return marks.map((mark, i) => {
    const to = i + 1 < marks.length ? marks[i + 1].index : source.length;
    return {
      start: mark.start,
      end: mark.end,
      text: source.slice(mark.index, to).trim(),
    };
  }).filter(beat => Number.isFinite(beat.start) && Number.isFinite(beat.end) && beat.end > beat.start);
}

function freezeBeat(positive, side) {
  const beats = videoBeats(positive);
  if (!beats.length) return null;
  return side === 'end' ? beats[beats.length - 1] : beats[0];
}

function sizeRank(size) {
  const text = String(size || '');
  if ([ '全景', '远景', '极远景' ].includes(text)) return 3;
  if ([ '中近景', '中景', '中全景' ].includes(text)) return 2;
  if ([ '近景', '特写', '大特写', '极特写', '极近特写' ].includes(text)) return 1;
  return 0;
}

function sizeByMove(sizes, side, text) {
  if (!Array.isArray(sizes) || sizes.length < 2) return '';
  const source = String(text || '');
  const push = /推/.test(source);
  const pull = /拉/.test(source);
  if (!push && !pull) return '';
  const wantFar = side === 'end' ? pull && !push : push;
  return sizes.reduce((best, size) => {
    const better = wantFar ? sizeRank(size) > sizeRank(best) : sizeRank(size) < sizeRank(best);
    return better ? size : best;
  });
}

function freezeSize(beat, side) {
  const sizes = sizesIn(beat?.text);
  if (!sizes.length) return '';
  const moved = sizeByMove(sizes, side, beat.text);
  if (moved) return moved;
  if (side !== 'end') return sizes[0];
  const hold = String(beat.text || '').split(/[。；\n]/).filter(line => /定格|结束姿态|收尾|落点/.test(line));
  const held = hold.flatMap(line => sizesIn(line));
  if (held.length) return held[held.length - 1];
  return sizes[sizes.length - 1];
}

function clipBeat(text, limit = 420) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  if (value.length <= limit) return value;
  return `${value.slice(0, limit)}…`;
}

function freezeExcerpt(beat, side) {
  const text = String(beat?.text || '');
  const picture = (text.match(/画面：[^。]+。/) || [])[0] || '';
  const pose = side === 'end'
    ? ((text.match(/结束姿态[:：为][^。]+。/) || [])[0] || '')
    : ((text.match(/起始姿态[:：为][^。]+。/) || [])[0] || '');
  return clipBeat([ picture, pose ].filter(Boolean).join('') || text);
}

function facingLine(part) {
  if (part === 'negative') return '';
  return '镜头对准人物时，先看这一拍这个人在做什么，再写脸相对镜头的朝向。身体侧转、侧身、侧卧、侧坐、回头或过肩时，必须按语境写明是面向镜头还是侧脸，不能只写侧身。说话、对视、表情特写写面向镜头；看向另一人、侧身做事、过肩写侧脸并写朝画面哪一侧；身体侧着但头转向镜头或对方时，身体朝向和脸朝向分开写；背对或走开写背对镜头。每个入画的人都要有朝向。首帧和尾帧沿用对应那一拍的脸朝向。';
}

function frameFreezeLine(shots, part) {
  if (part !== 'frame_start' && part !== 'frame_end') return '';
  const shot = Array.isArray(shots) ? shots[0] : null;
  const positive = String(shot?.positive_zh || '').trim();
  const side = part === 'frame_end' ? 'end' : 'start';
  const beat = freezeBeat(positive, side);
  const label = side === 'end' ? '尾帧' : '首帧';
  const when = side === 'end' ? '最后一拍的落点' : '0.0 秒起幅';
  if (!beat) {
    return `${label}必须定格 shot.positive_zh 的${when}。景别、机位距离、框入范围、姿态和脸朝向都跟这一拍走。场记里的轴线侧不决定这一帧景别。这一帧看不见的鞋、裤脚和全身站位不要写。人数、左右位置、道具件数、植物盆数、花朵朵数写成具体数量，并与这一拍一致。`;
  }
  const size = freezeSize(beat, side);
  return [
    `${label}必须定格 shot.positive_zh 的${when}。`,
    size ? `这一拍景别是「${size}」。画面开头先写这个景别。` : '画面开头先写这一拍的景别。',
    '机位距离、框入范围、姿态、表情和脸朝向都跟这一拍走，不要改成别的远近，也不要把侧脸改成正脸或把正脸改成侧脸。',
    '场记里的轴线侧只锁房间和光源，不决定这一帧景别。',
    '这一帧看不见的鞋、裤脚、全身站位和人物卡全身设定不要写。',
    '人数、左右位置、道具件数、植物盆数、花朵朵数写成具体数量，并与这一拍一致。首帧和尾帧不要改数量。',
    side === 'end' ? '按这一拍结束姿态定格。' : '按这一拍起始姿态定格，不要写成这一拍结束时的景别。',
    `定格原文：${freezeExcerpt(beat, side)}`,
  ].join('');
}

module.exports = {
  frameFreezeLine,
  facingLine,
  freezeBeat,
  freezeSize,
};
