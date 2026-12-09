import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AGENT_SLOTS,
  PROVIDER_PRESETS,
  createDefaultSystemConfig,
  normalizeChatEndpoint,
  parseJudgeVerdict,
  runPipeline,
  buildProjectFiles,
  buildZipBytes,
} from '../src/core/index.js';

test('normalizeChatEndpoint normalizes OpenAI-compatible preset URLs', () => {
  assert.equal(
    normalizeChatEndpoint(PROVIDER_PRESETS.ollama.baseUrl),
    'http://localhost:11434/v1/chat/completions'
  );
  assert.equal(
    normalizeChatEndpoint('https://api.groq.com/openai/v1/'),
    'https://api.groq.com/openai/v1/chat/completions'
  );
  assert.equal(
    normalizeChatEndpoint('https://example.com/v1/chat/completions'),
    'https://example.com/v1/chat/completions'
  );
});

test('parseJudgeVerdict parses JSON and text verdicts accurately', () => {
  const rejected = parseJudgeVerdict(
    '```json\n{"status":"REPROVADO","score":55,"resumo":"Falta CSS","erros":["CSS ausente"]}\n```'
  );
  assert.equal(rejected.approved, false);
  assert.equal(rejected.status, 'REPROVADO');
  assert.deepEqual(rejected.errors, ['CSS ausente']);

  const approved = parseJudgeVerdict(
    '```json\n{"status":"APROVADO","score":98,"resumo":"Perfeito","erros":[]}\n```'
  );
  assert.equal(approved.approved, true);
  assert.equal(approved.status, 'APROVADO');
});

test('pipeline runs 7 agents sequentially and restarts from Master on Judge REPROVADO', async () => {
  const config = createDefaultSystemConfig('ollama');
  config.maxRetries = 3;

  const sequence = [];
  const started = [];
  const completed = [];
  const retries = [];
  let judgeCalls = 0;
  let masterRetryInput = '';

  const mockCaller = async (slotConfig, _sys, userMsg) => {
    sequence.push(slotConfig.id);
    if (slotConfig.id === 'master' && judgeCalls > 0) {
      masterRetryInput = userMsg;
    }
    if (slotConfig.id === 'juiz') {
      judgeCalls += 1;
      if (judgeCalls === 1) {
        return '```json\n{"status":"REPROVADO","score":60,"resumo":"Ajustar botão","erros":["Adicionar foco visível"]}\n```';
      }
      return '```json\n{"status":"APROVADO","score":95,"resumo":"Tudo certo","erros":[]}\n```';
    }
    return `Output of ${slotConfig.id}`;
  };

  const result = await runPipeline(
    'Criar app minimalista',
    config,
    {
      onAgentStart: (ev) => started.push(ev.slot.id),
      onAgentComplete: (ev) => completed.push(ev.slot.id),
      onJudgeRetry: (ev) => retries.push(ev),
    },
    { apiCaller: mockCaller }
  );

  // Geral runs once, then Master..Juiz run twice (1 retry)
  assert.deepEqual(sequence, [
    'geral',
    'master', 'learning', 'work', 'code', 'design', 'juiz',
    'master', 'learning', 'work', 'code', 'design', 'juiz',
  ]);
  assert.equal(started.length, 13);
  assert.equal(completed.length, 13);
  assert.equal(retries.length, 1);
  assert.equal(result.retriesUsed, 1);
  assert.equal(result.verdict.approved, true);
  assert.match(masterRetryInput, /Adicionar foco visível/);
});

test('pipeline stops at maxRetries to prevent infinite loops', async () => {
  const config = createDefaultSystemConfig('ollama');
  config.maxRetries = 2;

  let judgeCalls = 0;
  const mockCaller = async (slotConfig) => {
    if (slotConfig.id === 'juiz') {
      judgeCalls += 1;
      return '```json\n{"status":"REPROVADO","score":40,"resumo":"Erro persistente","erros":["Bug crítico"]}\n```';
    }
    return `Output of ${slotConfig.id}`;
  };

  const result = await runPipeline('Prompt teste', config, {}, { apiCaller: mockCaller });

  // 1 initial attempt + 2 retries = 3 judge evaluations total
  assert.equal(judgeCalls, 3);
  assert.equal(result.retriesUsed, 2);
  assert.equal(result.maxRetriesReached, true);
  assert.equal(result.verdict.approved, false);
});

test('exporter builds valid PKZIP archive containing Work, Code, and Design files', () => {
  const files = buildProjectFiles({
    rawPrompt: 'Teste',
    outputs: {
      geral: 'G',
      master: 'M',
      learning: 'L',
      work: '# Docs',
      code: '```js // filename: main.js\nconsole.log(1);\n```',
      design: '```css // filename: theme.css\nbody { color: #fff; }\n```',
      juiz: 'APROVADO',
    },
    verdict: { status: 'APROVADO', score: 100 },
    retriesUsed: 0,
    maxRetries: 3,
  });

  assert.ok(files.some((f) => f.path === 'work/documentacao.md'));
  assert.ok(files.some((f) => f.path === 'code/main.js'));
  assert.ok(files.some((f) => f.path === 'design/theme.css'));

  const zipBytes = buildZipBytes(files);
  // PKZIP local header signature 0x50 0x4b 0x03 0x04
  assert.equal(zipBytes[0], 0x50);
  assert.equal(zipBytes[1], 0x4b);
  assert.equal(zipBytes[2], 0x03);
  assert.equal(zipBytes[3], 0x04);
  assert.equal(AGENT_SLOTS.length, 7);
});
