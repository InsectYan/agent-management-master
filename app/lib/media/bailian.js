/**
 * @file bailian.js
 * @description 阿里云百炼 Token Plan 生图 / 生视频。密钥须以 sk-sp- 开头，
 *              Base 为 token-plan.cn-beijing.maas.aliyuncs.com，不能和按量 DASHSCOPE 混用。
 */

'use strict';

const { Agent } = require('undici');

function fail(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function apiRoot(runtime) {
  const raw = String(runtime?.baseUrl || 'https://token-plan.cn-beijing.maas.aliyuncs.com/api/v1').replace(/\/$/, '');
  if (raw.endsWith('/compatible-mode/v1')) {
    return raw.replace(/\/compatible-mode\/v1$/, '/api/v1');
  }
  return raw;
}

function dashSize(size, fallback = '1024*1024') {
  const raw = String(size || fallback).trim();
  if (!raw) return fallback;
  return raw.replace(/[xX×]/g, '*');
}

function fetchCauseText(err) {
  const cause = err?.cause;
  const code = String(cause?.code || err?.code || '');
  const extra = cause?.message && cause.message !== err?.message ? String(cause.message) : '';
  return [ err?.message || 'fetch failed', code, extra ].filter(Boolean).join(' ');
}

async function requestJson(url, { apiKey, method = 'POST', body, headers, timeoutMs }) {
  const wait = Number(timeoutMs) > 0 ? Number(timeoutMs) : 120000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), wait);
  const dispatcher = new Agent({
    headersTimeout: wait + 30000,
    bodyTimeout: wait + 30000,
    connectTimeout: 20000,
  });
  try {
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(headers || {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
      dispatcher,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }
    if (!res.ok) {
      const msg = data?.message || data?.code || data?.error?.message || text || `HTTP ${res.status}`;
      throw fail(res.status >= 500 ? 502 : res.status, 'MEDIA_PROVIDER_ERROR', String(msg));
    }
    return data;
  } catch (err) {
    if (err.code) throw err;
    if (err.name === 'AbortError') throw fail(504, 'MEDIA_TIMEOUT', '百炼请求超时');
    throw fail(502, 'MEDIA_PROVIDER_ERROR', `百炼请求失败：${fetchCauseText(err)}`);
  } finally {
    clearTimeout(timer);
    await dispatcher.close().catch(() => {});
  }
}

function imageUrlOf(data) {
  const content = data?.output?.choices?.[0]?.message?.content;
  const first = Array.isArray(content) ? content[0] : content;
  return String(
    first?.image
    || first?.image_url
    || data?.output?.results?.[0]?.url
    || data?.output?.image_url
    || '',
  ).trim();
}

function videoUrlOf(data) {
  const output = data?.output || {};
  return String(
    output.video_url
    || output.videoUrl
    || output.results?.[0]?.url
    || output.output_video_url
    || '',
  ).trim();
}

function taskIdOf(data) {
  return String(data?.output?.task_id || data?.task_id || data?.request_id || '').trim();
}

function taskStatusOf(data) {
  return String(data?.output?.task_status || data?.task_status || '').toUpperCase();
}

function chinaTimeMs(value) {
  const raw = String(value || '').trim();
  if (!raw) return 0;
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const withZone = /Z$|[+-]\d{2}:\d{2}$/.test(normalized) ? normalized : `${normalized}+08:00`;
  const time = Date.parse(withZone);
  return Number.isFinite(time) ? time : 0;
}

function taskClock(data) {
  const submit = chinaTimeMs(data?.output?.submit_time);
  const scheduled = chinaTimeMs(data?.output?.scheduled_time);
  const ended = chinaTimeMs(data?.output?.end_time);
  const started = scheduled || submit;
  const elapsed = ended && started
    ? Math.max(0, ended - started)
    : (started ? Math.max(0, Date.now() - started) : 0);
  return {
    task_status: taskStatusOf(data),
    submit_time: String(data?.output?.submit_time || ''),
    scheduled_time: String(data?.output?.scheduled_time || ''),
    end_time: String(data?.output?.end_time || ''),
    started_at: started || 0,
    elapsed_ms: elapsed,
  };
}

function imageRefCap(model) {
  const name = String(model || '');
  if (/qwen-image-3/i.test(name)) return 3;
  if (/wan2\.7-image/i.test(name)) return 9;
  return 3;
}

function imageContent(prompt, images, model) {
  const cap = imageRefCap(model);
  const refs = (Array.isArray(images) ? images : [ images ])
    .map(item => String(item || '').trim())
    .filter(Boolean)
    .slice(0, cap);
  return [ ...refs.map(image => ({ image })), { text: prompt } ];
}

async function generateImage(runtime, prompt, size, images) {
  const data = await requestJson(`${apiRoot(runtime)}/services/aigc/multimodal-generation/generation`, {
    apiKey: runtime.apiKey,
    body: {
      model: runtime.model,
      input: {
        messages: [
          { role: 'user', content: imageContent(prompt, images, runtime.model) },
        ],
      },
      parameters: { size: dashSize(size, runtime.defaultSize || '1024*1024') },
    },
    timeoutMs: 180000,
  });
  const url = imageUrlOf(data);
  if (!url) throw fail(502, 'MEDIA_EMPTY', '百炼没有返回图片地址');
  return { url, mime: 'image/png' };
}

function videoBody(runtime, prompt, options = {}) {
  const model = String(runtime.model || '');
  const image = String(options.imageDataUri || '').trim();
  const duration = Number(options.durationSec);
  if (model === 'happywan') {
    const media = image ? [ { type: 'first_frame', url: image } ] : [];
    return {
      model,
      input: { prompt, ...(media.length ? { media } : {}) },
      parameters: {
        reference_task_type: 'auto',
        duration: Number.isFinite(duration) && duration > 0 ? Math.round(duration) : -1,
        audio: true,
      },
    };
  }
  if (model === 'happyhorse-1.1-r2v') {
    return {
      model,
      input: {
        prompt,
        ...(image ? { media: [ { type: 'reference_image', url: image } ] } : {}),
      },
    };
  }
  if (model === 'happyhorse-1.1-i2v') {
    return {
      model,
      input: { prompt, ...(image ? { img_url: image } : {}) },
    };
  }
  return {
    model,
    input: { prompt, ...(image ? { img_url: image } : {}) },
    parameters: {
      duration: Number.isFinite(duration) && duration > 0 ? Math.round(duration) : 5,
    },
  };
}

async function submitVideo(runtime, prompt, options = {}) {
  const data = await requestJson(`${apiRoot(runtime)}/services/aigc/video-generation/video-synthesis`, {
    apiKey: runtime.apiKey,
    headers: { 'X-DashScope-Async': 'enable' },
    body: videoBody(runtime, prompt, options),
    timeoutMs: 60000,
  });
  const taskId = taskIdOf(data);
  if (!taskId) {
    const url = videoUrlOf(data);
    if (url) return { url, taskId: '', done: true };
    throw fail(502, 'MEDIA_EMPTY', '百炼没有返回视频任务');
  }
  return { taskId, done: false };
}

async function readVideoTask(runtime, taskId) {
  const data = await requestJson(`${apiRoot(runtime)}/tasks/${encodeURIComponent(taskId)}`, {
    apiKey: runtime.apiKey,
    method: 'GET',
    timeoutMs: 30000,
  });
  const clock = taskClock(data);
  const status = clock.task_status;
  const url = videoUrlOf(data);
  if (status === 'SUCCEEDED' || status === 'SUCCESS') {
    if (!url) throw fail(502, 'MEDIA_EMPTY', '百炼视频完成但没有地址');
    return { ...clock, status: 'success', phase: 'saving', url };
  }
  if (status === 'FAILED' || status === 'CANCELED' || status === 'CANCELLED' || status === 'UNKNOWN') {
    const message = data?.output?.message || data?.message || '百炼视频失败';
    return { ...clock, status: 'failed', phase: 'error', error: String(message) };
  }
  return {
    ...clock,
    status: 'running',
    phase: status === 'PENDING' ? 'queued' : 'running',
  };
}

async function waitVideo(runtime, prompt, options = {}) {
  const submitted = await submitVideo(runtime, prompt, options);
  if (submitted.done && submitted.url) return { url: submitted.url, mime: 'video/mp4' };
  const deadline = Date.now() + (Number(options.timeoutMs) || 8 * 60 * 1000);
  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 4000));
    const row = await readVideoTask(runtime, submitted.taskId);
    if (row.status === 'success') return { url: row.url, mime: 'video/mp4' };
    if (row.status === 'failed') throw fail(502, 'MEDIA_PROVIDER_ERROR', row.error);
  }
  throw fail(504, 'MEDIA_TIMEOUT', '百炼视频等待超时');
}

module.exports = {
  generateImage,
  submitVideo,
  readVideoTask,
  waitVideo,
};
