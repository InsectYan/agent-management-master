'use strict';

const { strict: assert } = require('node:assert');
const { parsePromptStep } = require('../../plugins/cartoon-prompt-skill/lib/parseStep');

const shot = {
  description: '林晚站在书桌前看向镜头，轻轻点头。',
  dialogue: '林晚：「你来了。」',
};

function draft(positive) {
  return JSON.stringify({
    done: true,
    continue: false,
    reply: '已写入',
    prompts: [{
      index: 0,
      positive_zh: positive,
      negative_zh: '禁止水印，禁止字幕',
      production_note: '对白原句：林晚「你来了。」',
    }],
  });
}

const good = [
  '【场记】日，内，书房。林晚1人。',
  '【时长】本段视频 4.5 秒',
  '【时间轴】',
  '【0.0—4.5】中景。林晚站在书桌前，面向镜头。对白：林晚「你来了。」',
].join('\n');

describe('test/lib/parsePromptStep.test.js', () => {
  it('缺【时间轴】会重试', () => {
    const raw = draft('【场记】日，内，书房。\n【时长】本段视频 4.5 秒\n林晚站在书桌前，面向镜头。对白：林晚「你来了。」');
    const parsed = parsePromptStep(raw, { step: 0, maxSteps: 3, input: { prompt_part: 'positive', shots: [ shot ] } });
    assert.equal(parsed.continue, true);
    assert.equal(parsed.done, false);
    assert.match(parsed.reply, /时间轴/);
  });

  it('漏对白仍会重试', () => {
    const raw = draft('【场记】日，内，书房。\n【时长】本段视频 4.5 秒\n【时间轴】\n【0.0—4.5】中景。林晚站在书桌前，面向镜头。对白：无');
    const parsed = parsePromptStep(raw, { step: 0, maxSteps: 3, input: { prompt_part: 'positive', shots: [ shot ] } });
    assert.equal(parsed.continue, true);
    assert.match(parsed.reply, /漏了对白原句/);
  });

  it('合格稿一次通过', () => {
    const parsed = parsePromptStep(draft(good), { step: 0, maxSteps: 3, input: { prompt_part: 'positive', shots: [ shot ] } });
    assert.equal(parsed.continue, false);
    assert.equal(parsed.done, true);
    assert.equal(parsed.prompts[0].positive_zh.includes('你来了'), true);
  });

  it('模型把 positive_zh 写成 positive_z 时仍能读出正文', () => {
    const raw = JSON.stringify({
      done: true,
      continue: false,
      reply: '已写入',
      prompts: [{
        index: 0,
        positive_z: good,
        negative_zh: '禁止水印，禁止字幕',
        production_note: '对白原句：林晚「你来了。」',
      }],
    });
    const parsed = parsePromptStep(raw, { step: 0, maxSteps: 3, input: { prompt_part: 'positive', shots: [ shot ] } });
    assert.equal(parsed.done, true);
    assert.equal(parsed.prompts[0].positive_zh.includes('你来了'), true);
  });

  it('最后一步仍收束，避免死循环', () => {
    const raw = draft('【场记】日，内，书房。\n【时长】本段视频 4.5 秒\n林晚站在书桌前。');
    const parsed = parsePromptStep(raw, { step: 2, maxSteps: 3, input: { prompt_part: 'positive', shots: [ shot ] } });
    assert.equal(parsed.continue, false);
    assert.equal(parsed.done, true);
  });
});
