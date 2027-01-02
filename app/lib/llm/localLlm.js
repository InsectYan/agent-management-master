/**
 * @file localLlm.js
 * @description 本地 / 云端 LLM 两套限制：本地收窄（超时、token、关 think），云端放宽。
 *              本地判定不限于 Ollama：provider 或 baseUrl 指向本机即视为本地。
 */

'use strict';

/** 本地默认超时：单次 6 小时。长提示词不要在 15 分钟被客户端掐断。 */
const LOCAL_TIMEOUT_MS = 21600000;
/** 云端默认超时：相对原 180s 放宽 */
const REMOTE_TIMEOUT_MS = 300000;
const LOCAL_DEFAULT_MAX_TOKENS = 2048;
const REMOTE_DEFAULT_MAX_TOKENS = 4096;
/** 主应用可选上限：128k */
const MAX_TOKENS_CEILING = 131072;

const LOCAL_PROVIDERS = new Set([
  'ollama',
  'lmstudio',
  'llamacpp',
  'llama.cpp',
  'vllm',
  'localai',
  'local-ai',
  'local',
]);

/**
 * 是否本机 / 局域网自建模型（含 Ollama、LM Studio、vLLM 等）
 * @param {import('./types').LlmRuntimeConfig|null|undefined} llm
 * @returns {boolean}
 */
function isLocalLlm(llm) {
  if (!llm || typeof llm !== 'object') return false;
  if (llm.localOllama) return true;
  const provider = String(llm.provider || '').trim().toLowerCase();
  if (LOCAL_PROVIDERS.has(provider)) return true;
  const base = String(llm.baseUrl || '').toLowerCase();
  return /localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|host\.docker\.internal/.test(base);
}

/**
 * 解析单次 Chat 超时。显式 timeoutMs>0 优先；否则本地 10 分钟、云端 5 分钟。
 * @param {import('./types').LlmRuntimeConfig|null|undefined} llm
 * @param {number|undefined} timeoutMs
 * @returns {number}
 */
function resolveLlmTimeout(llm, timeoutMs) {
  const n = Number(timeoutMs);
  if (Number.isFinite(n) && n > 0) return n;
  return isLocalLlm(llm) ? LOCAL_TIMEOUT_MS : REMOTE_TIMEOUT_MS;
}

/**
 * 解析请求入参 / 主应用配置的 max_tokens。无效则返回 undefined。
 * @param {unknown} value
 * @returns {number|undefined}
 */
function parseOverrideMaxTokens(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.min(Math.round(n), MAX_TOKENS_CEILING);
}

/**
 * 解析 max_tokens：主应用覆盖 > 本地 localMaxTokens > 云端/技能 maxTokens > 模型目录默认。
 * @param {import('./types').LlmRuntimeConfig|null|undefined} llm
 * @param {{ maxTokens?: number, localMaxTokens?: number, overrideMaxTokens?: number }} [opts]
 * @returns {number}
 */
function resolveMaxTokens(llm, opts = {}) {
  const override = parseOverrideMaxTokens(opts.overrideMaxTokens);
  if (override) return override;

  const local = isLocalLlm(llm);
  if (local) {
    const localN = Number(opts.localMaxTokens);
    if (Number.isFinite(localN) && localN > 0) return localN;
  }
  const n = Number(opts.maxTokens);
  if (Number.isFinite(n) && n > 0) return n;
  const catalogN = Number(llm?.defaultMaxTokens);
  if (Number.isFinite(catalogN) && catalogN > 0) return catalogN;
  return local ? LOCAL_DEFAULT_MAX_TOKENS : REMOTE_DEFAULT_MAX_TOKENS;
}

/**
 * 本地模型默认关闭 think，把 token 留给正文 JSON。
 * Skill 打开 enableThinking 时改为开启思考通道。
 * @param {import('./types').LlmRuntimeConfig|null|undefined} llm
 * @param {Record<string, unknown>} payload
 * @param {{ enableThinking?: boolean }} [opts]
 * @returns {Record<string, unknown>}
 */
function applyLocalChatOptions(llm, payload, opts = {}) {
  if (!isLocalLlm(llm)) return payload;
  return {
    ...payload,
    think: Boolean(opts.enableThinking),
  };
}

module.exports = {
  LOCAL_TIMEOUT_MS,
  REMOTE_TIMEOUT_MS,
  LOCAL_DEFAULT_MAX_TOKENS,
  REMOTE_DEFAULT_MAX_TOKENS,
  MAX_TOKENS_CEILING,
  isLocalLlm,
  resolveLlmTimeout,
  parseOverrideMaxTokens,
  resolveMaxTokens,
  applyLocalChatOptions,
};
