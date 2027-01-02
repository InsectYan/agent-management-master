'use strict';

const { strict: assert } = require('node:assert');
const { parseStoryboardStep, clampDurationSec } = require('../../plugins/cartoon-storyboard-skill/lib/parseStep');

describe('test/lib/storyboardDuration.test.js', () => {
  it('无对白的 3 秒保持 3', () => {
    const raw = JSON.stringify({
      shots: [{ description: '林晚站定对视。', duration_sec: 3, dialogue: '' }],
    });
    const parsed = parseStoryboardStep(raw, { input: { video_max_sec: 15 } });
    assert.equal(parsed.shots[0].duration_sec, 3);
  });

  it('超过上限收到上限', () => {
    assert.equal(clampDurationSec(18, 10, 15), 15);
    const raw = JSON.stringify({
      shots: [{ description: '林晚走过长廊。', duration_sec: 18, dialogue: '' }],
    });
    const parsed = parseStoryboardStep(raw, { input: { video_max_sec: 10 } });
    assert.equal(parsed.shots[0].duration_sec, 10);
  });

  it('不再把短镜头抬到 5 秒', () => {
    assert.equal(clampDurationSec(3), 3);
    assert.equal(clampDurationSec(2), 2);
  });
});
