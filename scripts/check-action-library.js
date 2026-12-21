'use strict';

const assert = require('assert');
const {
  sexualActText,
  needsBeatFill,
  hasActionChange,
  pickFillBeats,
  scriptAvBlock,
  sceneAvBlock,
  sexualBlock,
  adultsConfirmed,
} = require('../plugins/_shared/actionLibrary');

assert.strictEqual(sexualActText('两人在夜里做爱'), true);
assert.strictEqual(sexualActText('两人在街上走路'), false);
assert.strictEqual(needsBeatFill('两人在夜里做爱'), true);
assert.strictEqual(hasActionChange('他吻她，然后解开衣襟'), true);
assert.strictEqual(adultsConfirmed('甲二十一岁，乙二十二岁'), true);
assert.strictEqual(adultsConfirmed('甲十八岁，乙二十二岁'), false);

const beats = pickFillBeats({ count: 4, rng: () => 0.2 });
assert.ok(beats.length >= 3 && beats.length <= 5);
assert.deepStrictEqual(beats.map(item => item.order), beats.map(item => item.order).slice().sort((a, b) => a - b));
assert.ok(beats.every(item => item.id !== 'oral'));

const fill = scriptAvBlock({
  av_mode: true,
  body: '甲二十一岁，乙二十二岁。夜里两人做爱。',
  asset_facts: '甲 21岁；乙 22岁',
}, { count: 3, rng: () => 0.1 });
assert.ok(fill.includes('没有写出动作变化'));
assert.ok(fill.includes('【动作模版·'));

const skip = scriptAvBlock({ av_mode: false, body: '两人做爱' });
assert.strictEqual(skip, '');

const scene = sceneAvBlock({
  av_mode: true,
  text: '甲二十一岁，乙二十二岁。甲吻乙，然后两人做爱。',
});
assert.ok(scene.includes('这一场描述了性爱'));
assert.ok(scene.includes('动作变化的强烈描写'));
assert.ok(!fill.includes('动作变化的强烈描写'));

const shot = sexualBlock([{
  description: '甲二十一岁，乙二十二岁。两人在街上走路。',
  dialogue: '',
}]);
assert.ok(shot.includes('没有描述性爱'));
const sexual = sexualBlock([{
  description: '甲二十一岁，乙二十二岁。甲抽送。',
  dialogue: '',
  asset_facts: '甲 21岁；乙 22岁',
}]);
assert.ok(sexual.includes('动作变化的强烈描写'));

console.log('check-action-library ok');
