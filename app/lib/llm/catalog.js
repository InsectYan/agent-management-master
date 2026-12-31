/**
 * @file catalog.js
 * @description 文本 LLM 预置配置目录（CATALOG）。出图 / 出视频见 app/lib/media/catalog.js。
 *              参考 cartoon-agent llmProfiles.js，apiKey 仅从环境变量解析，不下发客户端。
 */

'use strict';

/**
 * @typedef {Object} ProfileDef
 * @property {string} id
 * @property {string} label
 * @property {string} provider
 * @property {string} model
 * @property {string} baseUrl
 * @property {'OPENAI_API_KEY'|'ZHIPU_API_KEY'|'DEEPSEEK_API_KEY'|'ARK_API_KEY'|'TELEAI_API_KEY'|'BAILIAN_API_KEY'} [apiKeyEnv]
 * @property {boolean} [localOllama]
 * @property {string} [modelEnv]
 * @property {'responses'} [apiStyle]
 * @property {Array<{ type: string, max_keyword?: number }>} [tools]
 * @property {boolean} [disableThinking]
 * @property {number} [defaultMaxTokens]
 */

const BAILIAN_CHAT_URL = 'https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1';

/** 阿里云百炼 Token Plan 个人版文本模型。长输出留给剧本/提示词。 */
const BAILIAN_LLMS = [
  { id: 'auto', model: 'auto', label: '百炼 · auto（自动分流）', tokens: 8192 },
  { id: 'qwen4-max', model: 'qwen4-max', label: '百炼 · qwen4-max（剧本/提示词）', tokens: 32768 },
  { id: 'qwen3.8-max', model: 'qwen3.8-max', label: '百炼 · qwen3.8-max（剧本/提示词）', tokens: 32768 },
  { id: 'qwen3.7-max', model: 'qwen3.7-max', label: '百炼 · qwen3.7-max（剧本）', tokens: 32768 },
  { id: 'glm-5.4', model: 'glm-5.4', label: '百炼 · glm-5.4（剧本/提示词）', tokens: 32768 },
  { id: 'deepseek-v4-pro', model: 'deepseek-v4-pro', label: '百炼 · deepseek-v4-pro（剧本/提示词）', tokens: 32768 },
  { id: 'qwen3.7-plus', model: 'qwen3.7-plus', label: '百炼 · qwen3.7-plus（提示词）', tokens: 16384 },
  { id: 'qwen4-35b-a3b', model: 'qwen4-35b-a3b', label: '百炼 · qwen4-35b-a3b（提示词）', tokens: 16384 },
  { id: 'glm-5.3', model: 'glm-5.3', label: '百炼 · glm-5.3（剧本）', tokens: 16384 },
  { id: 'glm-5.2', model: 'glm-5.2', label: '百炼 · glm-5.2（草稿）', tokens: 16384 },
  { id: 'qwen3.8-flash', model: 'qwen3.8-flash', label: '百炼 · qwen3.8-flash（快写）', tokens: 16384 },
  { id: 'qwen3.6-flash', model: 'qwen3.6-flash', label: '百炼 · qwen3.6-flash（快写）', tokens: 8192 },
  { id: 'deepseek-v4.1-flash', model: 'deepseek-v4.1-flash', label: '百炼 · deepseek-v4.1-flash（快写）', tokens: 16384 },
  { id: 'deepseek-v4.1-flash-1214', model: 'deepseek-v4.1-flash-1214', label: '百炼 · deepseek-v4.1-flash-1214（快写）', tokens: 16384 },
  { id: 'deepseek-v4.1-flash-1017', model: 'deepseek-v4.1-flash-1017', label: '百炼 · deepseek-v4.1-flash-1017（快写）', tokens: 16384 },
  { id: 'deepseek-v4-pro-0813', model: 'deepseek-v4-pro-0813', label: '百炼 · deepseek-v4-pro-0813（剧本快照）', tokens: 32768 },
  { id: 'deepseek-v4-flash-0731', model: 'deepseek-v4-flash-0731', label: '百炼 · deepseek-v4-flash-0731（快写）', tokens: 16384 },
].map(item => ({
  id: `bailian-${item.id}`,
  label: item.label,
  provider: 'bailian',
  model: item.model,
  baseUrl: BAILIAN_CHAT_URL,
  apiKeyEnv: 'BAILIAN_API_KEY',
  defaultMaxTokens: item.tokens,
}));

/** @type {ProfileDef[]} 静态 profile 目录 */
const CATALOG = [
  {
    id: 'ollama-qwen',
    label: '本地 Ollama · qwen',
    provider: 'ollama',
    model: 'qwen3.6:latest',
    baseUrl: 'http://localhost:11434/v1',
    localOllama: true,
    modelEnv: 'OLLAMA_MODEL',
    defaultMaxTokens: 2048,
  },
  {
    id: 'ollama-qwen38-27b-turbo-heretic',
    label: '本地 Ollama · qwen3.8-27b-turbo Q4_K_M',
    provider: 'ollama',
    model: 'qwen3.8-27b-turbo-heretic:q4_k_m',
    baseUrl: 'http://localhost:11434/v1',
    localOllama: true,
    defaultMaxTokens: 16384,
  },
  {
    id: 'ollama-qwen4-35b-a3b-heretic-v3',
    label: '本地 Ollama · qwen4-35b-a3b-heretic-v3 UD-Q8_K_XL',
    provider: 'ollama',
    model: 'qwen4-35b-a3b-heretic-v3:ud-q8_k_xl',
    baseUrl: 'http://localhost:11434/v1',
    localOllama: true,
    disableThinking: true,
    defaultMaxTokens: 16384,
  },
  {
    id: 'ollama-qwen4-35b-a3b-v3',
    label: '本地 Ollama · qwen4-35b-a3b-v3 UD-Q8_K_XL（无降智）',
    provider: 'ollama',
    model: 'qwen4-35b-a3b-v3:ud-q8_k_xl',
    baseUrl: 'http://localhost:11434/v1',
    localOllama: true,
    disableThinking: true,
    defaultMaxTokens: 16384,
  },
  {
    id: 'ollama-gpt-oss',
    label: '本地 Ollama · gpt-oss:120b',
    provider: 'ollama',
    model: 'gpt-oss:120b',
    baseUrl: 'http://localhost:11434/v1',
    localOllama: true,
    defaultMaxTokens: 4096,
  },
  {
    id: 'ollama-gpt-oss-heretic',
    label: '本地 Ollama · gpt-oss-heretic:120b',
    provider: 'ollama',
    model: 'gpt-oss-heretic:120b',
    baseUrl: 'http://localhost:11434/v1',
    localOllama: true,
    defaultMaxTokens: 4096,
  },
  {
    id: 'openai-mini',
    label: 'OpenAI · gpt-4o-mini',
    provider: 'openai',
    model: 'gpt-4o-mini',
    baseUrl: 'https://api.openai.com/v1',
    apiKeyEnv: 'OPENAI_API_KEY',
    defaultMaxTokens: 4096,
  },
  {
    id: 'zhipu-flash',
    label: '智谱 · glm-4-flash',
    provider: 'zhipu',
    model: 'glm-4-flash',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    apiKeyEnv: 'ZHIPU_API_KEY',
    defaultMaxTokens: 4096,
  },
  {
    id: 'deepseek-chat',
    label: 'DeepSeek · deepseek-chat',
    provider: 'deepseek',
    model: 'deepseek-chat',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKeyEnv: 'DEEPSEEK_API_KEY',
    defaultMaxTokens: 4096,
  },
  {
    id: 'deepseek-reasoner',
    label: 'DeepSeek · deepseek-reasoner',
    provider: 'deepseek',
    model: 'deepseek-reasoner',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKeyEnv: 'DEEPSEEK_API_KEY',
    defaultMaxTokens: 8192,
  },
  {
    id: 'ark-deepseek-v4-flash',
    label: '火山方舟 · DeepSeek V4 Flash',
    provider: 'ark',
    model: 'deepseek-v4-1-flash-261017',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    apiKeyEnv: 'ARK_API_KEY',
    apiStyle: 'responses',
    tools: [ { type: 'web_search', max_keyword: 3 } ],
    defaultMaxTokens: 8192,
  },
  {
    id: 'ark-deepseek-v4-flash-economy',
    label: '火山方舟 · DeepSeek V4 Flash Economy',
    provider: 'ark',
    model: 'deepseek-v4-1-flash-economy-261017',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    apiKeyEnv: 'ARK_API_KEY',
    apiStyle: 'responses',
    tools: [ { type: 'web_search', max_keyword: 3 } ],
    defaultMaxTokens: 8192,
  },
  {
    id: 'teleai-xing41-preview',
    label: '天翼 · Xing4.1-Preview',
    provider: 'teleai',
    model: 'Xing4.1-Preview',
    baseUrl: 'https://api-maas.teleai.com.cn/v1',
    apiKeyEnv: 'TELEAI_API_KEY',
    disableThinking: true,
    defaultMaxTokens: 8192,
  },
  {
    id: 'teleai-xing40-29b',
    label: '天翼 · Xing4.0-29B-A4B',
    provider: 'teleai',
    model: 'Xing4.0-29B-A4B',
    baseUrl: 'https://api-maas.teleai.com.cn/v1',
    apiKeyEnv: 'TELEAI_API_KEY',
    disableThinking: true,
    defaultMaxTokens: 8192,
  },
  {
    id: 'teleai-telechat3',
    label: '天翼 · TeleChat3-438B-A24B',
    provider: 'teleai',
    model: 'TeleChat3-438B-A24B',
    baseUrl: 'https://api-maas.teleai.com.cn/v1',
    apiKeyEnv: 'TELEAI_API_KEY',
    disableThinking: true,
    defaultMaxTokens: 8192,
  },
  ...BAILIAN_LLMS,
];

/**
 * 读取环境变量中的 API Key
 * @param {string} name - 环境变量名
 * @returns {string}
 */
function envKey(name) {
  return (process.env[name] || '').trim();
}

/**
 * 解析 Ollama OpenAI 兼容 base URL
 * @param {ProfileDef} def
 * @returns {string}
 */
function ollamaBaseUrl(def) {
  return (process.env.OLLAMA_BASE_URL || def.baseUrl).trim();
}

/**
 * 解析 Ollama 实际模型名
 * @param {ProfileDef} def
 * @returns {string}
 */
function ollamaModel(def) {
  if (def.modelEnv) {
    const fromEnv = (process.env[def.modelEnv] || '').trim();
    if (fromEnv) return fromEnv;
  }
  return String(def.model || '').trim();
}

/**
 * 判断 profile 在当前环境下是否可用
 * @param {ProfileDef} def
 * @returns {boolean}
 */
function profileAvailable(def) {
  if (def.localOllama) {
    return ollamaBaseUrl(def).length > 0;
  }
  return envKey(def.apiKeyEnv).length > 0;
}

/**
 * 解析 profile 的 baseUrl
 * @param {ProfileDef} def
 * @returns {string}
 */
function resolveBaseUrl(def) {
  if (def.localOllama) return ollamaBaseUrl(def);
  if (def.provider === 'deepseek') {
    return (process.env.DEEPSEEK_BASE_URL || def.baseUrl).trim();
  }
  if (def.provider === 'zhipu') {
    return (process.env.ZHIPU_BASE_URL || def.baseUrl).trim();
  }
  if (def.provider === 'openai') {
    return (process.env.BASE_URL || def.baseUrl).trim();
  }
  if (def.provider === 'ark') {
    return (process.env.ARK_BASE_URL || def.baseUrl).trim();
  }
  if (def.provider === 'teleai') {
    return (process.env.TELEAI_BASE_URL || def.baseUrl).trim();
  }
  if (def.provider === 'bailian') {
    return (process.env.BAILIAN_BASE_URL || def.baseUrl).trim();
  }
  return def.baseUrl;
}

/**
 * 将静态定义转为运行时 LLM 配置（含 apiKey，仅服务端使用）
 * @param {ProfileDef} def
 * @returns {import('./types').LlmRuntimeConfig}
 */
function defToRuntime(def) {
  const apiKey = def.localOllama
    ? (process.env.OPENAI_API_KEY || 'ollama').trim()
    : envKey(def.apiKeyEnv);
  return {
    profileId: def.id,
    label: def.label,
    provider: def.provider,
    model: def.localOllama ? ollamaModel(def) : def.model,
    baseUrl: resolveBaseUrl(def),
    apiKey,
    localOllama: Boolean(def.localOllama),
    apiStyle: def.apiStyle || '',
    tools: Array.isArray(def.tools) ? def.tools : undefined,
    disableThinking: Boolean(def.disableThinking),
    defaultMaxTokens: Number(def.defaultMaxTokens) > 0
      ? Number(def.defaultMaxTokens)
      : (def.localOllama ? 2048 : 4096),
  };
}

/**
 * 列出全部 profile（供 GET /api/llm/profiles，不含 apiKey）
 * @returns {import('./types').LlmProfileOption[]}
 */
function listLlmProfiles() {
  return CATALOG.map(d => ({
    id: d.id,
    label: d.label,
    provider: d.provider,
    model: d.localOllama ? ollamaModel(d) : d.model,
    available: profileAvailable(d),
    default_max_tokens: Number(d.defaultMaxTokens) > 0
      ? Number(d.defaultMaxTokens)
      : (d.localOllama ? 2048 : 4096),
  }));
}

/**
 * 平台默认 profile ID（Priority 3）
 * @param {Object} [appSettings] - config.appSettings
 * @returns {string}
 */
function getPlatformDefaultProfileId(appSettings) {
  const fromEnv = (process.env.LLM_DEFAULT_PROFILE || appSettings?.llm?.defaultProfileId || '').trim();
  if (fromEnv) {
    const def = CATALOG.find(d => d.id === fromEnv);
    if (def && profileAvailable(def)) return fromEnv;
  }
  const preferred = (process.env.LLM_PROVIDER || appSettings?.llm?.provider || 'ollama').trim().toLowerCase();
  const pick = CATALOG.find(d => profileAvailable(d) && d.provider === preferred);
  const any = CATALOG.find(d => profileAvailable(d));
  return pick?.id ?? any?.id ?? 'ollama-qwen';
}

/**
 * 按 profileId 解析运行时配置；不可用时依次回退
 * @param {string|null|undefined} profileId
 * @param {Object} [appSettings]
 * @returns {import('./types').LlmRuntimeConfig}
 */
function resolveLlmProfile(profileId, appSettings) {
  const aliases = {
    'deepseek-reasoner': 'deepseek-reasoner',
    deepseek: 'deepseek-chat',
    'gpt-oss': 'ollama-gpt-oss',
    'gpt-oss:120b': 'ollama-gpt-oss',
    'gpt-oss-heretic:120b': 'ollama-gpt-oss-heretic',
    'qwen3.8-27b-turbo-heretic:q4_k_m': 'ollama-qwen38-27b-turbo-heretic',
    'qwen4-35b-a3b-heretic-v3:ud-q8_k_xl': 'ollama-qwen4-35b-a3b-heretic-v3',
    'qwen4-35b-a3b-heretic-v3': 'ollama-qwen4-35b-a3b-heretic-v3',
    'qwen4-35b-a3b-v3:ud-q8_k_xl': 'ollama-qwen4-35b-a3b-v3',
    'qwen4-35b-a3b-v3': 'ollama-qwen4-35b-a3b-v3',
    'deepseek-v4-1-flash-261017': 'ark-deepseek-v4-flash',
    'deepseek-v4-1-flash-economy-261017': 'ark-deepseek-v4-flash-economy',
    'Xing4.1-Preview': 'teleai-xing41-preview',
    'xing4.1-preview': 'teleai-xing41-preview',
    'Xing4.0-29B-A4B': 'teleai-xing40-29b',
    'TeleChat3-438B-A24B': 'teleai-telechat3',
  };
  const normalizedId = (profileId || '').trim();
  const id = aliases[normalizedId] || normalizedId || getPlatformDefaultProfileId(appSettings);
  const def = CATALOG.find(d => d.id === id);
  if (def && profileAvailable(def)) return defToRuntime(def);

  const fallbackId = getPlatformDefaultProfileId(appSettings);
  const fallback = CATALOG.find(d => d.id === fallbackId);
  if (fallback && profileAvailable(fallback)) return defToRuntime(fallback);

  const any = CATALOG.find(d => profileAvailable(d));
  if (any) return defToRuntime(any);

  return {
    profileId: 'env-fallback',
    label: '环境兜底',
    provider: 'ollama',
    model: appSettings?.llm?.ollamaModel || 'qwen3.6:latest',
    baseUrl: appSettings?.llm?.ollamaBaseUrl || 'http://localhost:11434/v1',
    apiKey: appSettings?.llm?.ollamaApiKeyPlaceholder || 'ollama',
    localOllama: true,
  };
}

module.exports = {
  CATALOG,
  listLlmProfiles,
  getPlatformDefaultProfileId,
  resolveLlmProfile,
  profileAvailable,
};
