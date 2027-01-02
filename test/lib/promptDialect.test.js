'use strict';

const { strict: assert } = require('node:assert');
const { resolve, matchDialectId } = require('../../plugins/_shared/promptDialect');

describe('test/lib/promptDialect.test.js', () => {
  it('空名和未知名称走 generic', () => {
    assert.equal(matchDialectId(''), 'generic');
    assert.equal(matchDialectId('某种老旧模型'), 'generic');
    assert.equal(resolve('').dialect_id, 'generic');
  });

  it('H3 视频与生图分开', () => {
    assert.equal(matchDialectId('满血-h3-首尾帧生视频'), 'minimax-h3-video');
    assert.equal(matchDialectId('满血-h3-文生视频'), 'minimax-h3-video');
    assert.equal(matchDialectId('轻量-h3-参考生视频 [RefMod]'), 'minimax-h3-video');
    assert.equal(matchDialectId('MiniMax-H3-Image 生图'), 'minimax-h3-image');
    assert.equal(matchDialectId('本地 MiniMax H3 生图'), 'minimax-h3-image');
  });

  it('Qwen 与线上模型', () => {
    assert.equal(matchDialectId('qwen-image-2.1-文生图'), 'qwen-image-21');
    assert.equal(matchDialectId('Qwen-Image-2.1-图生图-Heretic'), 'qwen-image-21');
    assert.equal(matchDialectId('百炼 · qwen-image-3.0-pro（设定图/分镜）'), 'online-image');
    assert.equal(matchDialectId('wan2.7-image-pro'), 'online-image');
    assert.equal(matchDialectId('wan3.0-video'), 'online-video');
    assert.equal(matchDialectId('HappyHorse 文生视频'), 'online-video');
    assert.equal(matchDialectId('HappyWan'), 'online-video');
  });

  it('显式 dialect_id 优先，未知编号回落 generic', () => {
    assert.equal(resolve('随便', '', 'online-video').dialect_id, 'online-video');
    assert.equal(resolve('随便', '', 'not-a-dialect').dialect_id, 'generic');
  });

  it('generic 正文不含专有参考图编号', () => {
    const pack = resolve('').packText;
    assert.equal(/Picture|图1|image1/i.test(pack), false);
  });
});
