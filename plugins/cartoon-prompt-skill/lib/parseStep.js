'use strict';

const { applyPhraseMap } = require('../../_shared/actionLibrary');

function phrase(text) {
  return applyPhraseMap(String(text || '').trim());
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

function unescapeJsonString(body) {
  return body.replace(/\\(u[0-9a-fA-F]{4}|["\\/bfnrt])/g, (all, token) => {
    if (token[0] === 'u') return String.fromCharCode(parseInt(token.slice(1), 16));
    return ({ '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' })[token] || token;
  });
}

function closesJsonString(text, quoteAt) {
  let j = quoteAt + 1;
  while (j < text.length && /\s/.test(text[j])) j += 1;
  if (j >= text.length) return true;
  return text[j] === ',' || text[j] === '}' || text[j] === ']';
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
    if (ch === '"' && closesJsonString(text, i)) break;
    raw += ch;
    i += 1;
  }
  return unescapeJsonString(raw).replace(/\n*【后期与对白备注】[\s\S]*$/u, '').trim();
}

/** JSON 被截断或夹了空模板时，取该字段里最长的一段。 */
function readJsonStringField(text, field) {
  const source = String(text || '');
  const key = `"${field}"`;
  let from = 0;
  let best = '';
  while (from < source.length) {
    const at = source.indexOf(key, from);
    if (at < 0) break;
    const value = readOneJsonString(source, at, key);
    if (value.length > best.length) best = value;
    from = at + key.length;
  }
  return best;
}

function usablePositive(text) {
  const value = String(text || '').trim();
  if (value.length < 20) return false;
  if (/写在这里|已写入/.test(value) && value.length < 40) return false;
  return true;
}

function usableFrame(text) {
  return usablePositive(text);
}

function quotedDialogue(text) {
  const lines = [];
  const re = /[「“"]([^」”"]+)[」”"]/g;
  let match;
  while ((match = re.exec(String(text || '')))) {
    const line = match[1].replace(/\s+/g, '').trim();
    if (line) lines.push(line);
  }
  return lines;
}

function missingDialogueLines(positive, dialogue) {
  const hay = String(positive || '').replace(/\s+/g, '');
  return quotedDialogue(dialogue).filter(line => !hay.includes(line));
}

function shotDialogue(meta) {
  const shots = Array.isArray(meta?.input?.shots) ? meta.input.shots : [];
  return shots.map(item => String(item?.dialogue || '')).join('\n');
}

function promptPart(meta) {
  const part = String(meta?.input?.prompt_part || '').trim();
  if (part === 'positive' || part === 'frame_start' || part === 'frame_end' || part === 'negative') return part;
  return '';
}

function durationSecOf(text) {
  const matched = String(text || '').match(/【时长】[^\n]*?(\d+(?:\.\d+)?)\s*秒/);
  return matched ? Number(matched[1]) : NaN;
}

function timelineEndSecOf(text) {
  const source = String(text || '');
  const block = (source.split('【时间轴】')[1] || source);
  const ends = [];
  const patterns = [
    /【\s*\d+(?:\.\d+)?\s*[—–\-－~～到至]\s*(\d+(?:\.\d+)?)\s*】/g,
    /(?:^|\n)\s*\d+(?:\.\d+)?\s*s?\s*[-—–~～到至]\s*(\d+(?:\.\d+)?)\s*s?/g,
  ];
  for (const re of patterns) {
    let match = re.exec(block);
    while (match) {
      const value = Number(match[1]);
      if (Number.isFinite(value)) ends.push(value);
      match = re.exec(block);
    }
  }
  return ends.length ? Math.max(...ends) : NaN;
}

function shotHasPeople(meta) {
  const shots = Array.isArray(meta?.input?.shots) ? meta.input.shots : [];
  return shots.some(item => String(item?.description || item?.dialogue || item?.positive_zh || '').trim());
}

function positiveGateIssues(positive, meta) {
  const text = String(positive || '');
  const issues = [];
  if (!text.includes('【场记】')) issues.push('缺少【场记】');
  if (!text.includes('【时长】')) issues.push('缺少【时长】');
  if (!text.includes('【时间轴】')) issues.push('缺少【时间轴】');
  const duration = durationSecOf(text);
  const end = timelineEndSecOf(text);
  if (text.includes('【时长】') && text.includes('【时间轴】')) {
    if (!Number.isFinite(duration) || !Number.isFinite(end)) {
      issues.push('【时长】秒数或时间轴结束秒读不出来');
    } else if (Math.abs(duration - end) > 0.05) {
      issues.push(`【时长】${duration} 秒与时间轴结束 ${end} 秒不一致`);
    }
  }
  if (shotHasPeople(meta) && !/面向镜头|侧脸|背对/.test(text)) {
    issues.push('镜头对准人物时要写面向镜头、侧脸或背对');
  }
  return issues;
}

function parsePromptStep(rawText, meta = {}) {
  const part = promptPart(meta);
  const parsed = tryParseJsonObject(rawText) || {};
  let prompts = Array.isArray(parsed.prompts) ? parsed.prompts.map((item, index) => {
    const positive = String(item?.positive_zh || item?.positive || item?.positive_z || '').replace(/\n*【后期与对白备注】[\s\S]*$/u, '').trim();
    return {
      index: Number.isInteger(item?.index) ? item.index : index,
      positive_zh: phrase(positive),
      frame_start_zh: phrase(item?.frame_start_zh),
      frame_end_zh: phrase(item?.frame_end_zh),
      negative_zh: String(item?.negative_zh || '').trim(),
      production_note: String(item?.production_note || '').trim(),
    };
  }).filter(item => item.positive_zh || item.frame_start_zh || item.frame_end_zh || item.negative_zh) : [];
  if (!prompts.some(item => usablePositive(item.positive_zh))) {
    const positive = readJsonStringField(rawText, 'positive_zh') || readJsonStringField(rawText, 'positive') || readJsonStringField(rawText, 'positive_z');
    const frameStart = phrase(readJsonStringField(rawText, 'frame_start_zh'));
    const frameEnd = phrase(readJsonStringField(rawText, 'frame_end_zh'));
    const negative = readJsonStringField(rawText, 'negative_zh');
    const recovered = usablePositive(positive)
      || (part === 'frame_start' && usableFrame(frameStart))
      || (part === 'frame_end' && usableFrame(frameEnd))
      || (part === 'negative' && String(negative || '').trim());
    if (recovered) {
      prompts = [{
        index: 0,
        positive_zh: phrase(positive),
        frame_start_zh: frameStart || phrase((prompts[0] || {}).frame_start_zh),
        frame_end_zh: frameEnd || phrase((prompts[0] || {}).frame_end_zh),
        negative_zh: negative || String((prompts[0] || {}).negative_zh || '').trim(),
        production_note: readJsonStringField(rawText, 'production_note') || String((prompts[0] || {}).production_note || '').trim(),
      }];
    }
  } else {
    prompts = prompts.map(item => ({
      ...item,
      frame_start_zh: item.frame_start_zh || phrase(readJsonStringField(rawText, 'frame_start_zh')),
      frame_end_zh: item.frame_end_zh || phrase(readJsonStringField(rawText, 'frame_end_zh')),
    }));
  }
  const structureReady = part === 'positive'
    ? prompts.some(item => usablePositive(item.positive_zh))
    : part === 'frame_start'
      ? prompts.some(item => usableFrame(item.frame_start_zh))
      : part === 'frame_end'
        ? prompts.some(item => usableFrame(item.frame_end_zh))
        : part === 'negative'
          ? prompts.some(item => String(item.negative_zh || '').trim())
          : prompts.some(item => usablePositive(item.positive_zh) && item.frame_start_zh && item.frame_end_zh);
  const checksDialogue = part === 'positive' || part === '';
  const missingDialogue = checksDialogue
    ? missingDialogueLines(prompts.map(item => item.positive_zh).join('\n'), shotDialogue(meta))
    : [];
  const gateIssues = (part === 'positive' || part === '')
    ? positiveGateIssues(prompts.map(item => item.positive_zh).join('\n'), meta)
    : [];
  const step = Number(meta.step) || 0;
  const maxSteps = Number(meta.maxSteps) || 1;
  const lastStep = step >= maxSteps - 1;
  const gatesReady = missingDialogue.length === 0 && gateIssues.length === 0;
  const complete = structureReady && (gatesReady || lastStep);
  const reply = !structureReady
    ? (part === 'frame_start'
      ? '首帧提示词还没写全。frame_start_zh 要有内容。'
      : part === 'frame_end'
        ? '尾帧提示词还没写全。frame_end_zh 要有内容。'
        : part === 'positive'
          ? '视频提示词还没写全。positive_zh 要有内容。'
          : '视频提示词还没写全。positive_zh、frame_start_zh、frame_end_zh 都要有内容，不能只回复已写入。')
    : missingDialogue.length
      ? `漏了对白原句：${missingDialogue.join('｜')}。把这些原句写进对应时间片的对白，不要用情节总结代替。`
      : gateIssues.length
        ? `提示词缺项：${gateIssues.join('；')}。按缺项重写，不要只交总结。`
        : (String(parsed.reply || parsed.summary || '').trim() || `写了 ${prompts.length} 条提示词`);
  return {
    continue: !complete,
    done: complete,
    thinking: String(parsed.thinking || '').trim(),
    reply,
    summary: reply,
    prompts,
  };
}

module.exports = { parsePromptStep, missingDialogueLines };
