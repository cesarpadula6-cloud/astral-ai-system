/**
 * Universal OpenAI-compatible API client (/v1/chat/completions)
 * + Ollama local model auto-detection + offline Demo simulator.
 */

/**
 * Normalizes a base URL into a full /chat/completions endpoint.
 * Examples:
 * - http://localhost:11434/v1 -> http://localhost:11434/v1/chat/completions
 * - https://api.groq.com/openai/v1/ -> https://api.groq.com/openai/v1/chat/completions
 * - https://example.com/v1/chat/completions -> https://example.com/v1/chat/completions
 */
export function normalizeChatEndpoint(baseUrl) {
  if (!baseUrl || typeof baseUrl !== 'string') {
    throw new Error('Endpoint Base URL não configurado.');
  }
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (trimmed.endsWith('/chat/completions')) {
    return trimmed;
  }
  return `${trimmed}/chat/completions`;
}

/**
 * Extracts assistant text content from an OpenAI-compatible response payload.
 */
function extractAssistantContent(data) {
  const choice = data?.choices?.[0];
  if (!choice) {
    throw new Error('Resposta da API sem campo choices[0].');
  }

  const content = choice.message?.content ?? choice.text ?? '';
  if (typeof content === 'string') {
    return content.trim();
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === 'string' ? part : part?.text ?? ''))
      .join('')
      .trim();
  }
  return String(content).trim();
}

/**
 * Generates deterministic, realistic offline simulation responses when
 * provider === 'demo' (useful for trying the 7-agent UI without API keys).
 */
async function simulateDemoResponse(config, systemPrompt, userMessage, signal) {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, 350);
    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          reject(new DOMException('Execução cancelada pelo usuário.', 'AbortError'));
        },
        { once: true }
      );
    }
  });

  const promptLower = (systemPrompt || '').toLowerCase();
  const isStrictDemo = config.model === 'astral-simulator-strict-judge';
  const isRetryAttempt = /tentativa de correção/i.test(userMessage);

  if (promptLower.includes('agente geral')) {
    return [
      '## Especificação Estruturada (Geral)',
      '',
      `**Pedido Original:** ${userMessage.slice(0, 280)}`,
      '',
      '### Objetivos',
      '- Entregar uma solução modular, leve e funcional sem dependências desnecessárias.',
      '- Garantir interface responsiva, acessível e de alto contraste.',
      '- Fornecer documentação clara de uso e arquitetura.',
      '',
      '### Critérios de Sucesso',
      '1. Código sem erros de sintaxe e pronto para execução.',
      '2. Separação clara entre lógica, conteúdo e camada visual.',
      '3. Aprovação na auditoria do Agente Juiz.',
    ].join('\n');
  }

  if (promptLower.includes('agente master')) {
    return [
      '## Plano Técnico & Delegação (Master)',
      isRetryAttempt
        ? '\n> **Modo Correção Ativo:** Feedback anterior do Juiz incorporado ao plano.\n'
        : '',
      '### Arquitetura',
      '- `index.html`: Estrutura semântica principal.',
      '- `app.js`: Estado reativo em ES Modules.',
      '- `styles.css`: Sistema visual monocromático baseado em CSS Variables.',
      '',
      '### Delegação aos Especialistas',
      '- **Learning:** Definir checklist de acessibilidade, validação de entrada e organização modular.',
      '- **Work:** Redigir documentação README, títulos e textos de interface.',
      '- **Code:** Implementar HTML e JavaScript limpos e auto-contidos.',
      '- **Design:** Criar folha de estilos responsiva com foco em legibilidade e contraste.',
    ].join('\n');
  }

  if (promptLower.includes('agente learning')) {
    return [
      '## Diretrizes Técnicas & Boas Práticas (Learning)',
      '',
      '1. **Código Limpo:** Use ES Modules, funções puras e tratamento explícito de exceções.',
      '2. **Acessibilidade:** Contraste mínimo WCAG AA, foco visível por teclado e atributos `aria-*`.',
      '3. **Segurança:** Nunca use `innerHTML` com dados não sanitizados; prefira `textContent`.',
      '4. **Manutenibilidade:** Separe variáveis de tema em `:root` e evite seletores acoplados.',
    ].join('\n');
  }

  if (promptLower.includes('agente work')) {
    return [
      '## Documentação & Copy do Projeto (Work)',
      '',
      '### Visão Geral',
      'Aplicação projetada pelo pipeline multi-agente Astral AI System com foco em clareza, velocidade e design minimalista.',
      '',
      '### Microcopy de Interface',
      '- **Título Principal:** Projeto Gerado pelo Astral AI',
      '- **Botão Primário:** Iniciar Agora',
      '- **Estado Vazio:** Nenhum item registrado ainda. Adicione o primeiro acima.',
    ].join('\n');
  }

  if (promptLower.includes('agente code')) {
    return [
      '## Implementação Completa (Code)',
      '',
      '```html // filename: index.html',
      '<!DOCTYPE html>',
      '<html lang="pt-BR">',
      '<head>',
      '  <meta charset="UTF-8" />',
      '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
      '  <title>Projeto Astral AI</title>',
      '  <link rel="stylesheet" href="styles.css" />',
      '</head>',
      '<body>',
      '  <main class="container">',
      '    <h1>Projeto Gerado pelo Astral AI</h1>',
      '    <p id="status">Pronto para execução.</p>',
      '    <button id="actionBtn" type="button">Iniciar Agora</button>',
      '  </main>',
      '  <script type="module" src="app.js"></script>',
      '</body>',
      '</html>',
      '```',
      '',
      '```js // filename: app.js',
      'const statusEl = document.getElementById("status");',
      'const actionBtn = document.getElementById("actionBtn");',
      '',
      'let clicks = 0;',
      'actionBtn?.addEventListener("click", () => {',
      '  clicks += 1;',
      '  statusEl.textContent = `Execução confirmada (${clicks}x).`;',
      '});',
      '```',
    ].join('\n');
  }

  if (promptLower.includes('agente design')) {
    return [
      '## Sistema Visual & CSS (Design)',
      '',
      '```css // filename: styles.css',
      ':root {',
      '  --bg: #000000;',
      '  --fg: #ffffff;',
      '  --border: #2a2a2a;',
      '}',
      '* { box-sizing: border-box; margin: 0; padding: 0; }',
      'body {',
      '  background: var(--bg);',
      '  color: var(--fg);',
      '  font-family: system-ui, -apple-system, sans-serif;',
      '  min-height: 100vh;',
      '  display: grid;',
      '  place-items: center;',
      '}',
      '.container {',
      '  border: 1px solid var(--border);',
      '  padding: 2rem;',
      '  max-width: 540px;',
      '  width: 92%;',
      '}',
      'button {',
      '  margin-top: 1rem;',
      '  background: var(--fg);',
      '  color: var(--bg);',
      '  border: 1px solid var(--fg);',
      '  padding: 0.65rem 1.25rem;',
      '  cursor: pointer;',
      '}',
      '```',
    ].join('\n');
  }

  if (promptLower.includes('agente juiz')) {
    if (isStrictDemo && !isRetryAttempt) {
      return [
        '```json',
        JSON.stringify(
          {
            status: 'REPROVADO',
            score: 64,
            resumo:
              'Primeira passagem simulada reprovada propositalmente para demonstrar o Loop de Correção do Juiz.',
            erros: [
              'Adicionar aria-live="polite" no elemento de status para acessibilidade.',
              'Incluir estado :focus-visible explícito no CSS do botão principal.',
            ],
          },
          null,
          2
        ),
        '```',
        '',
        'O pipeline deve retornar à Master para incorporar os ajustes de acessibilidade.',
      ].join('\n');
    }

    return [
      '```json',
      JSON.stringify(
        {
          status: 'APROVADO',
          score: 96,
          resumo:
            'Todos os entregáveis (Work, Code e Design) estão consistentes, completos e alinhados às diretrizes.',
          erros: [],
        },
        null,
        2
      ),
      '```',
      '',
      'Veredito final: pipeline concluído com sucesso e pronto para exportação.',
    ].join('\n');
  }

  return 'OK';
}

/**
 * Universal OpenAI-compatible chat completion caller.
 * Works with Ollama Local, Hugging Face, Groq, OpenRouter, Gemini, and custom endpoints.
 *
 * @param {object} config - Slot config { provider, baseUrl, apiKey, model, temperature, maxTokens }
 * @param {string} systemPrompt - System instructions for the agent
 * @param {string} userMessage - Input content for the agent
 * @param {object} [options] - Optional { signal, timeoutMs }
 * @returns {Promise<string>} Assistant text output
 */
export async function callAgentAPI(
  config,
  systemPrompt,
  userMessage,
  options = {}
) {
  if (!config) {
    throw new Error('Configuração do agente ausente.');
  }

  if (config.provider === 'demo' || config.baseUrl === 'demo://local') {
    return simulateDemoResponse(config, systemPrompt, userMessage, options.signal);
  }

  if (!config.model || !config.model.trim()) {
    throw new Error('Modelo não informado para este slot.');
  }

  const endpoint = normalizeChatEndpoint(config.baseUrl);
  const headers = {
    'Content-Type': 'application/json',
  };

  if (config.apiKey && config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }

  if (config.provider === 'openrouter') {
    headers['HTTP-Referer'] =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://github.com/cesarpadula6-cloud/astral-ai-system';
    headers['X-Title'] = 'Astral AI System';
  }

  const body = {
    model: config.model.trim(),
    messages: [
      { role: 'system', content: systemPrompt || '' },
      { role: 'user', content: userMessage || '' },
    ],
    temperature:
      typeof config.temperature === 'number' ? config.temperature : 0.4,
    max_tokens:
      typeof config.maxTokens === 'number' && config.maxTokens > 0
        ? config.maxTokens
        : 2048,
    stream: false,
  };

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 120000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Execução cancelada pelo usuário.', 'AbortError');
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = `HTTP ${response.status} ${response.statusText}`;
      try {
        const errPayload = await response.json();
        detail =
          errPayload?.error?.message ||
          errPayload?.message ||
          errPayload?.detail ||
          detail;
      } catch {
        const text = await response.text().catch(() => '');
        if (text) detail = `${detail}: ${text.slice(0, 220)}`;
      }
      throw new Error(detail);
    }

    const data = await response.json();
    return extractAssistantContent(data);
  } catch (err) {
    if (err?.name === 'AbortError') {
      if (options.signal?.aborted) {
        throw new DOMException('Execução cancelada pelo usuário.', 'AbortError');
      }
      throw new Error(`Tempo limite excedido (${Math.round(timeoutMs / 1000)}s) em ${endpoint}.`);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    if (options.signal) {
      options.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * Tests connectivity and credentials for a single slot configuration.
 */
export async function testAgentConnection(config, options = {}) {
  const startedAt = Date.now();
  try {
    const reply = await callAgentAPI(
      { ...config, maxTokens: 32, temperature: 0 },
      'Você é um verificador de conexão. Responda apenas com "OK".',
      'Ping de conexão Astral AI System.',
      { ...options, timeoutMs: options.timeoutMs ?? 25000 }
    );
    return {
      ok: true,
      latencyMs: Date.now() - startedAt,
      reply: reply.slice(0, 80),
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      reply: null,
      error: err?.message || String(err),
    };
  }
}

/**
 * Detects locally installed Ollama models via http://localhost:11434/api/tags.
 */
export async function detectOllamaModels(baseOrigin = 'http://localhost:11434') {
  const cleanOrigin = baseOrigin
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/v1$/, '');
  const url = `${cleanOrigin}/api/tags`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4500);

  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    const models = Array.isArray(data?.models)
      ? data.models.map((m) => m.name || m.model).filter(Boolean)
      : [];
    return { ok: true, models, error: null };
  } catch (err) {
    return {
      ok: false,
      models: [],
      error:
        err?.name === 'AbortError'
          ? 'Ollama não respondeu em http://localhost:11434.'
          : err?.message || 'Não foi possível conectar ao Ollama local.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
