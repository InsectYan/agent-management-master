/**
 * @file chat.js
 * @description OpenAI 兼容 Chat Completions（fetch），供 Pi / LangChain / Loop / ReAct 共用。
 */

'use strict';

const { Agent } = require('undici');
const { resolveLlmTimeout, applyLocalChatOptions } = require('./localLlm');

function llmDispatcher(timeoutMs) {
  const budget = Math.max(Number(timeoutMs) || 0, 60000) + 15000;
  return new Agent({
    headersTimeout: budget,
    bodyTimeout: budget,
    connectTimeout: 15000,
  });
}

/**
 * @typedef {Object} ChatMessage
 * @property {'system'|'user'|'assistant'} role
 * @property {string} content
 */

/**
 * @typedef {Object} LlmChatHooks
 * @property {(payload: { phase: string, label: string, delta?: string }) => void} [onStatus]
 * @property {(payload: { delta: string, text: string }) => void} [onDelta]
 */

/**
 * 从 LLM 文本中提取 JSON 对象（支持 markdown 代码块）
 * @param {string} text
 * @returns {Record<string, unknown>|null}
 */
function extractJsonObject(text) {
  if (!text) return null;
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const candidate = (fenced ? fenced[1] : text).trim();
  try {
    const parsed = JSON.parse(candidate);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(candidate.slice(start, end + 1));
        return parsed && typeof parsed === 'object' ? parsed : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Hook 失败不中断 LLM 调用
 * @param {LlmChatHooks} [hooks]
 * @param {Object} payload
 */
function emitStatus(hooks, payload) {
  try {
    hooks?.onStatus?.(payload);
  } catch {
    // ignore
  }
}

function bindAbortSignal(parent, controller) {
  if (!parent) return () => {};
  if (parent.aborted) {
    controller.abort();
    return () => {};
  }
  const onAbort = () => controller.abort();
  parent.addEventListener('abort', onAbort, { once: true });
  return () => parent.removeEventListener('abort', onAbort);
}

function abortErrorMessage(signal, kind, timeoutMs, llm, base) {
  const cancelled = signal?.aborted;
  const label = kind === 'stream' ? '流式调用' : '调用';
  return cancelled
    ? `LLM ${label}已取消（profile=${llm.profileId}, model=${llm.model}, base=${base}）`
    : `LLM ${label}超时（${timeoutMs}ms）（profile=${llm.profileId}, model=${llm.model}, base=${base}）`;
}

/**
 * 非流式 Chat Completions
 * @param {Object} options
 * @param {import('./types').LlmRuntimeConfig} options.llm
 * @param {ChatMessage[]} options.messages
 * @param {number} [options.temperature]
 * @param {number} [options.maxTokens]
 * @param {LlmChatHooks} [options.hooks]
 * @param {number} [options.timeoutMs]
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<{ text: string, usage?: Record<string, number>, raw: unknown }>}
 */
function completionBody(llm, messages, temperature, maxTokens, stream, enableThinking) {
  const body = applyLocalChatOptions(llm, {
    model: llm.model,
    messages,
    temperature,
    max_tokens: maxTokens,
    stream: Boolean(stream),
  }, { enableThinking });
  if (String(llm?.provider || '').toLowerCase() !== 'teleai') return body;
  const limit = Number(body.max_tokens);
  if (limit > 0) {
    body.max_completion_tokens = limit;
    delete body.max_tokens;
  }
  if (enableThinking) body.chat_template_kwargs = { enable_thinking: true };
  else if (llm.disableThinking) body.chat_template_kwargs = { enable_thinking: false };
  return body;
}

function messageText(message) {
  const content = message?.content;
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map(part => (typeof part === 'string' ? part : part?.text || '')).join('');
}

function usesOllamaNative(llm) {
  return Boolean(llm?.localOllama) || String(llm?.provider || '').toLowerCase() === 'ollama';
}

function reasoningText(value) {
  if (typeof value === 'string') return value;
  if (!Array.isArray(value)) return '';
  return value.map(part => (typeof part === 'string' ? part : part?.text || part?.thinking || '')).join('');
}

function reasoningFromMessage(message) {
  if (!message || typeof message !== 'object') return '';
  return reasoningText(message.reasoning_content ?? message.reasoning ?? message.thinking);
}

function parseSourceText(content, thinking) {
  const body = String(content || '').trim();
  if (body) return body;
  return String(thinking || '').trim();
}

function streamedVisibleText(thinking, content) {
  const think = String(thinking || '');
  const body = String(content || '');
  if (think && body) return `<think>${think}</think>\n${body}`;
  if (think) return `<think>${think}</think>`;
  return body;
}

function emitChatDelta(hooks, delta, thinking, content) {
  try {
    hooks?.onDelta?.({
      delta,
      text: streamedVisibleText(thinking, content),
      thinking: String(thinking || ''),
    });
  } catch {
    // ignore
  }
}

function usesArkResponses(llm) {
  return String(llm?.apiStyle || '') === 'responses' || String(llm?.provider || '').toLowerCase() === 'ark';
}

function arkInput(messages) {
  return (messages || []).map(message => {
    const role = message?.role === 'assistant' || message?.role === 'system' ? message.role : 'user';
    return {
      role,
      content: [ { type: 'input_text', text: String(message?.content || '') } ],
    };
  });
}

function arkRequestBody(llm, messages, temperature, maxTokens, stream) {
  const body = {
    model: llm.model,
    stream: Boolean(stream),
    input: arkInput(messages),
    temperature,
  };
  const limit = Number(maxTokens);
  if (limit > 0) body.max_output_tokens = limit;
  if (Array.isArray(llm.tools) && llm.tools.length) body.tools = llm.tools;
  return body;
}

function arkMessageText(raw) {
  const chunks = [];
  const output = raw?.output || raw?.response?.output || [];
  for (const item of output) {
    const content = Array.isArray(item?.content) ? item.content : [];
    for (const part of content) {
      const type = String(part?.type || '');
      if (part?.text && (type === 'output_text' || type === 'text' || !type)) chunks.push(String(part.text));
    }
  }
  if (!chunks.length && typeof raw?.output_text === 'string') chunks.push(raw.output_text);
  return chunks.join('');
}

function arkErrorMessage(raw, statusText) {
  const err = raw?.error;
  if (typeof err === 'string' && err) return err;
  if (err && typeof err === 'object') return err.message || JSON.stringify(err);
  return raw?.message || statusText || 'LLM 请求失败';
}

function arkStreamDelta(parsed) {
  const type = String(parsed?.type || '');
  if (type === 'response.output_text.delta' || type.endsWith('.output_text.delta')) {
    return String(parsed?.delta || '');
  }
  return '';
}

async function llmChatArk(options) {
  const { llm, messages, temperature = 0.7, maxTokens = 2048, hooks, timeoutMs, signal, stream } = options;
  const base = (llm.baseUrl || '').replace(/\/$/, '');
  const url = `${base}/responses`;
  const effectiveTimeout = resolveLlmTimeout(llm, timeoutMs);
  emitStatus(hooks, { phase: 'llm', label: stream ? '正在流式生成…' : '正在调用模型…' });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);
  const unbind = bindAbortSignal(signal, controller);
  const dispatcher = llmDispatcher(effectiveTimeout);

  try {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${llm.apiKey || ''}`,
        },
        body: JSON.stringify(arkRequestBody(llm, messages, temperature, maxTokens, stream)),
        signal: controller.signal,
        dispatcher,
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new Error(abortErrorMessage(signal, stream ? 'stream' : 'chat', effectiveTimeout, llm, base));
      }
      const cause = err?.cause?.message || err?.cause?.code || '';
      const detail = cause ? `${err.message}: ${cause}` : err.message;
      throw new Error(`${detail}（profile=${llm.profileId}, model=${llm.model}, base=${base}）`);
    }

    if (!stream) {
      const raw = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`LLM ${res.status}: ${arkErrorMessage(raw, res.statusText)}`);
      return { text: arkMessageText(raw).trim(), usage: raw?.usage, raw };
    }

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`LLM stream ${res.status}: ${errBody.slice(0, 200)}`);
    }
    const reader = res.body?.getReader();
    if (!reader) return llmChatArk({ ...options, stream: false });

    const decoder = new TextDecoder();
    let buffer = '';
    let text = '';
    let completedText = '';
    while (true) {
      let chunk;
      try {
        chunk = await reader.read();
      } catch (err) {
        if (err?.name === 'AbortError') {
          throw new Error(abortErrorMessage(signal, 'stream', effectiveTimeout, llm, base));
        }
        throw err;
      }
      const { done, value } = chunk;
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload);
          if (parsed?.type === 'response.failed' || parsed?.error) {
            throw new Error(`LLM stream: ${arkErrorMessage(parsed, '生成失败')}`);
          }
          const delta = arkStreamDelta(parsed);
          if (delta) {
            text += delta;
            hooks?.onDelta?.({ delta, text });
          }
          const full = arkMessageText(parsed?.response || parsed);
          if (full) completedText = full;
        } catch (err) {
          if (String(err?.message || '').startsWith('LLM stream:')) throw err;
        }
      }
    }
    if (!text.trim() && completedText) text = completedText;
    return { text: text.trim(), raw: null };
  } finally {
    clearTimeout(timer);
    unbind();
    await dispatcher.close().catch(() => {});
  }
}

async function llmChat(options) {
  if (usesArkResponses(options.llm)) return llmChatArk({ ...options, stream: false });
  if (usesOllamaNative(options.llm)) {
    return llmChatOllama(options);
  }
  const { llm, messages, temperature = 0.7, maxTokens = 2048, hooks, timeoutMs, signal, enableThinking } = options;
  const base = (llm.baseUrl || '').replace(/\/$/, '');
  const url = `${base}/chat/completions`;
  const effectiveTimeout = resolveLlmTimeout(llm, timeoutMs);

  emitStatus(hooks, { phase: 'llm', label: enableThinking ? '正在思考并生成…' : '正在调用模型…' });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);
  const unbind = bindAbortSignal(signal, controller);
  const dispatcher = llmDispatcher(effectiveTimeout);

  try {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${llm.apiKey || 'ollama'}`,
        },
        body: JSON.stringify(completionBody(llm, messages, temperature, maxTokens, false, enableThinking)),
        signal: controller.signal,
        dispatcher,
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new Error(abortErrorMessage(signal, 'chat', effectiveTimeout, llm, base));
      }
      const cause = err?.cause?.message || err?.cause?.code || '';
      const detail = cause ? `${err.message}: ${cause}` : err.message;
      throw new Error(`${detail}（profile=${llm.profileId}, model=${llm.model}, base=${base}）`);
    } finally {
      clearTimeout(timer);
      unbind();
    }

    const raw = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = raw?.error?.message || raw?.message || res.statusText || 'LLM 请求失败';
      throw new Error(`LLM ${res.status}: ${msg}`);
    }

    const message = raw?.choices?.[0]?.message;
    const thinking = reasoningFromMessage(message).trim();
    const text = parseSourceText(messageText(message), thinking);
    return { text, thinking, usage: raw?.usage, raw };
  } finally {
    await dispatcher.close().catch(() => {});
  }
}

/**
 * 本机 Ollama 的 OpenAI 兼容接口会忽略 think:false，把正文留在 reasoning，content 为空。
 * 原生 /api/chat 会真正关掉思考，直接返回 JSON。
 * @param {Object} options
 */
async function llmChatOllama(options) {
  const { llm, messages, temperature = 0.7, maxTokens = 2048, hooks, timeoutMs, signal, enableThinking } = options;
  const origin = String(llm.baseUrl || '').replace(/\/$/, '').replace(/\/v1$/, '');
  const url = `${origin}/api/chat`;
  const effectiveTimeout = resolveLlmTimeout(llm, timeoutMs);

  emitStatus(hooks, { phase: 'llm', label: enableThinking ? '正在思考并生成…' : '正在调用模型…' });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);
  const unbind = bindAbortSignal(signal, controller);
  const dispatcher = llmDispatcher(effectiveTimeout);

  try {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: llm.model,
          messages,
          think: Boolean(enableThinking),
          stream: false,
          options: { temperature, num_predict: maxTokens },
        }),
        signal: controller.signal,
        dispatcher,
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new Error(abortErrorMessage(signal, 'chat', effectiveTimeout, llm, origin));
      }
      const cause = err?.cause?.message || err?.cause?.code || '';
      const detail = cause ? `${err.message}: ${cause}` : err.message;
      throw new Error(`${detail}（profile=${llm.profileId}, model=${llm.model}, base=${origin}）`);
    } finally {
      clearTimeout(timer);
      unbind();
    }

    const raw = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = raw?.error || raw?.message || res.statusText || 'LLM 请求失败';
      throw new Error(`LLM ${res.status}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`);
    }
    const thinking = reasoningFromMessage(raw?.message).trim();
    const text = parseSourceText(raw?.message?.content, thinking);
    return { text, thinking, raw };
  } finally {
    await dispatcher.close().catch(() => {});
  }
}

/**
 * 本机 Ollama 原生流式：思考走 thinking 字段，正文走 content。
 * @param {Object} options
 */
async function llmChatStreamOllama(options) {
  const { llm, messages, temperature = 0.7, maxTokens = 2048, hooks, timeoutMs, signal, enableThinking } = options;
  const origin = String(llm.baseUrl || '').replace(/\/$/, '').replace(/\/v1$/, '');
  const url = `${origin}/api/chat`;
  const effectiveTimeout = resolveLlmTimeout(llm, timeoutMs);

  emitStatus(hooks, { phase: 'llm', label: enableThinking ? '正在思考并生成…' : '正在流式生成…' });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);
  const unbind = bindAbortSignal(signal, controller);
  const dispatcher = llmDispatcher(effectiveTimeout);

  try {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: llm.model,
          messages,
          think: Boolean(enableThinking),
          stream: true,
          options: { temperature, num_predict: maxTokens },
        }),
        signal: controller.signal,
        dispatcher,
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new Error(abortErrorMessage(signal, 'stream', effectiveTimeout, llm, origin));
      }
      const cause = err?.cause?.message || err?.cause?.code || '';
      const detail = cause ? `${err.message}: ${cause}` : err.message;
      throw new Error(`${detail}（profile=${llm.profileId}, model=${llm.model}, base=${origin}）`);
    }

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`LLM stream ${res.status}: ${errBody.slice(0, 200)}`);
    }

    const reader = res.body?.getReader();
    if (!reader) {
      return llmChatOllama({ ...options, hooks });
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let thinking = '';
    let text = '';

    const consumeLine = (line) => {
      const trimmed = String(line || '').trim();
      if (!trimmed) return;
      let parsed;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        return;
      }
      if (parsed?.error) {
        const msg = typeof parsed.error === 'string' ? parsed.error : JSON.stringify(parsed.error);
        throw new Error(`LLM stream: ${msg}`);
      }
      const thinkPiece = reasoningFromMessage(parsed?.message);
      const contentPiece = String(parsed?.message?.content || '');
      if (thinkPiece) {
        thinking += thinkPiece;
        emitChatDelta(hooks, thinkPiece, thinking, text);
      }
      if (contentPiece) {
        text += contentPiece;
        emitChatDelta(hooks, contentPiece, thinking, text);
      }
    };

    while (true) {
      let chunk;
      try {
        chunk = await reader.read();
      } catch (err) {
        if (err?.name === 'AbortError') {
          throw new Error(abortErrorMessage(signal, 'stream', effectiveTimeout, llm, origin));
        }
        throw err;
      }
      const { done, value } = chunk;
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) consumeLine(line);
    }
    if (buffer.trim()) consumeLine(buffer);

    return { text: parseSourceText(text, thinking), thinking: thinking.trim(), raw: null };
  } finally {
    clearTimeout(timer);
    unbind();
    await dispatcher.close().catch(() => {});
  }
}

/**
 * 流式 Chat Completions（SSE delta 推送给 hooks.onDelta）
 * @param {Object} options
 * @param {import('./types').LlmRuntimeConfig} options.llm
 * @param {ChatMessage[]} options.messages
 * @param {number} [options.temperature]
 * @param {number} [options.maxTokens]
 * @param {LlmChatHooks} options.hooks
 * @param {number} [options.timeoutMs]
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<{ text: string, raw: unknown }>}
 */
async function llmChatStream(options) {
  if (usesArkResponses(options.llm)) return llmChatArk({ ...options, stream: true });
  if (usesOllamaNative(options.llm)) return llmChatStreamOllama(options);
  const { llm, messages, temperature = 0.7, maxTokens = 2048, hooks, timeoutMs, signal, enableThinking } = options;
  const base = (llm.baseUrl || '').replace(/\/$/, '');
  const url = `${base}/chat/completions`;
  const effectiveTimeout = resolveLlmTimeout(llm, timeoutMs);

  emitStatus(hooks, { phase: 'llm', label: enableThinking ? '正在思考并生成…' : '正在流式生成…' });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);
  const unbind = bindAbortSignal(signal, controller);
  const dispatcher = llmDispatcher(effectiveTimeout);

  try {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${llm.apiKey || 'ollama'}`,
        },
        body: JSON.stringify(completionBody(llm, messages, temperature, maxTokens, true, enableThinking)),
        signal: controller.signal,
        dispatcher,
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new Error(abortErrorMessage(signal, 'stream', effectiveTimeout, llm, base));
      }
      const cause = err?.cause?.message || err?.cause?.code || '';
      const detail = cause ? `${err.message}: ${cause}` : err.message;
      throw new Error(`${detail}（profile=${llm.profileId}, model=${llm.model}, base=${base}）`);
    }

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`LLM stream ${res.status}: ${errBody.slice(0, 200)}`);
    }

    const reader = res.body?.getReader();
    if (!reader) {
      return llmChat({ llm, messages, temperature, maxTokens, hooks, timeoutMs, signal, enableThinking });
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let thinking = '';
    let text = '';

    while (true) {
      let chunk;
      try {
        chunk = await reader.read();
      } catch (err) {
        if (err?.name === 'AbortError') {
          throw new Error(abortErrorMessage(signal, 'stream', effectiveTimeout, llm, base));
        }
        throw err;
      }
      const { done, value } = chunk;
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload);
          const delta = parsed?.choices?.[0]?.delta;
          const thinkPiece = reasoningFromMessage(delta);
          const contentPiece = messageText(delta);
          if (thinkPiece) {
            thinking += thinkPiece;
            emitChatDelta(hooks, thinkPiece, thinking, text);
          }
          if (contentPiece) {
            text += contentPiece;
            emitChatDelta(hooks, contentPiece, thinking, text);
          }
        } catch {
          // 忽略不完整 chunk
        }
      }
    }

    return { text: parseSourceText(text, thinking), thinking: thinking.trim(), raw: null };
  } finally {
    clearTimeout(timer);
    unbind();
    await dispatcher.close().catch(() => {});
  }
}

/**
 * 判断 LLM 是否可用（有 baseUrl 且 apiKey 或 Ollama 占位）
 * @param {import('./types').LlmRuntimeConfig} llm
 * @returns {boolean}
 */
function llmAvailable(llm) {
  return Boolean((llm?.baseUrl || '').trim());
}

module.exports = {
  llmChat,
  llmChatStream,
  extractJsonObject,
  llmAvailable,
};
