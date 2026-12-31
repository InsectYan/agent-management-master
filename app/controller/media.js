/**
 * @file media.js
 * @description 多模态模型 catalog 与生成（不含 apiKey）。
 */

'use strict';

const Controller = require('egg').Controller;
const { listMediaProfiles, getPlatformDefaultMediaProfileId } = require('../lib/media/catalog');
const { generateMedia, readMediaTask } = require('../lib/media/generate');

class MediaController extends Controller {
  /** GET /api/media/profiles */
  async profiles() {
    const profiles = listMediaProfiles();
    const defaultId = getPlatformDefaultMediaProfileId(this.config.appSettings);
    this.ctx.body = {
      profiles,
      default_profile_id: defaultId,
      default_available: profiles.find(p => p.id === defaultId)?.available ?? false,
    };
  }

  /** POST /api/media/generate  { kind, prompt, media_profile, size? } */
  async generate() {
    const body = this.ctx.request.body || {};
    try {
      const result = await generateMedia({
        kind: body.kind || 'image',
        prompt: body.prompt,
        requestProfileId: body.media_profile,
        size: body.size,
        durationSec: body.duration_sec,
        imageDataUri: body.image_data_uri,
        imageDataUris: body.image_data_uris,
        wait: body.wait !== false,
        appSettings: this.config.appSettings,
      });
      this.ctx.body = result;
    } catch (err) {
      this.ctx.status = err.status || 500;
      this.ctx.body = {
        error: err.message || '生成失败',
        code: err.code || 'MEDIA_GENERATE_FAILED',
      };
    }
  }

  /** GET /api/media/tasks/:id */
  async task() {
    try {
      this.ctx.body = await readMediaTask({
        taskId: this.ctx.params.id,
        requestProfileId: this.ctx.query.media_profile,
        appSettings: this.config.appSettings,
      });
    } catch (err) {
      this.ctx.status = err.status || 500;
      this.ctx.body = {
        error: err.message || '查询失败',
        code: err.code || 'MEDIA_TASK_FAILED',
      };
    }
  }
}

module.exports = MediaController;
