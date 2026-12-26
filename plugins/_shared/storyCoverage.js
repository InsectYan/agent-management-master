'use strict';

/** 只按字数给下限，不设上限。 */
function minStoryUnits(charCount) {
  const n = Math.max(0, Number(charCount) || 0);
  if (n < 800) return 1;
  if (n < 2000) return 2;
  if (n < 4000) return 4;
  if (n < 8000) return 6;
  if (n < 12000) return 8;
  return 8 + Math.ceil((n - 12000) / 2000);
}

function normalizeOmissions(value) {
  if (!Array.isArray(value)) return [];
  const list = [];
  for (const item of value) {
    const target = String(item?.target || item?.title || '').trim();
    const reason = String(item?.reason || '').trim();
    if (!reason) continue;
    const notice = String(item?.notice || '').trim();
    list.push(notice ? { target, reason, notice } : { target, reason });
  }
  return list;
}

function sceneStartIssues(script, body) {
  const source = String(body || '');
  const compact = source.replace(/\s+/g, '');
  const scenes = Array.isArray(script?.scenes) ? script.scenes : [];
  const issues = [];
  scenes.forEach((scene, index) => {
    const nth = index + 1;
    const start = String(scene?.source_start || '').trim();
    if (!start) {
      issues.push(`第${nth}场没有起始句，这场正文覆盖对不上，不要当成并进邻场`);
      return;
    }
    if (start.length >= 6 && source.includes(start)) return;
    const piece = start.replace(/\s+/g, '').slice(0, 12);
    if (piece.length >= 6 && compact.includes(piece)) return;
    issues.push(`第${nth}场起始句对不上正文，这场没有覆盖，不要当成并进邻场`);
  });
  return issues;
}

module.exports = { minStoryUnits, normalizeOmissions, sceneStartIssues };
