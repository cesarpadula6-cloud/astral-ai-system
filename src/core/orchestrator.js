/**
 * Astral AI System — 7-Agent Sequential Orchestrator with Judge Correction Loop.
 *
 * Pipeline:
 *   Geral -> [ Master -> Learning -> Work -> Code -> Design -> Juiz ]
 *                ^                                                |
 *                +---- if REPROVADO & attempt < maxRetries -------+
 */

import { AGENT_SLOTS } from './agents.js';
import { callAgentAPI } from './api.js';

/**
 * Parses the Judge agent's raw output into a structured verdict object.
 * Supports JSON fenced blocks, raw JSON, or plain-text fallback.
 */
export function parseJudgeVerdict(rawOutput) {
  const text = String(rawOutput || '').trim();
  if (!text) {
    return {
      status: 'REPROVADO',
      approved: false,
      score: 0,
      summary: 'O Juiz retornou uma resposta vazia.',
      errors: ['Resposta vazia do Agente Juiz.'],
      raw: text,
    };
  }

  // 1. Try fenced ```json ... ``` block or first JSON object
  const jsonMatch =
    text.match(/```json\s*([\s\S]*?)```/i) ||
    text.match(/(\{[\s\S]*"status"[\s\S]*\})/i);

  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1].trim());
      const rawStatus = String(parsed.status || '').toUpperCase();
      const isRejected =
        rawStatus.includes('REPROVADO') || rawStatus.includes('REJECT');
      const isApproved =
        !isRejected &&
        (rawStatus.includes('APROVADO') || rawStatus.includes('APPROV'));

      const errors = Array.isArray(parsed.erros || parsed.errors)
        ? (parsed.erros || parsed.errors).map((e) => String(e).trim()).filter(Boolean)
        : [];

      const approved = isApproved && (!isRejected);
      return {
        status: approved ? 'APROVADO' : 'REPROVADO',
        approved,
        score:
          typeof parsed.score === 'number'
            ? Math.max(0, Math.min(100, parsed.score))
            : approved
              ? 90
              : 50,
        summary: String(parsed.resumo || parsed.summary || '').trim(),
        errors,
        raw: text,
      };
    } catch {
      // Fallback to text heuristics below
    }
  }

  // 2. Plain text fallback
  const hasReprovado = /\bREPROVADO\b|\bREJECTED\b/i.test(text);
  const hasAprovado = /\bAPROVADO\b|\bAPPROVED\b/i.test(text);
  const approved = hasAprovado && !hasReprovado;

  const errors = [];
  if (!approved) {
    const lines = text.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (/^[-*•\d+.)]\s+/.test(trimmed)) {
        errors.push(trimmed.replace(/^[-*•\d+.)]\s+/, '').trim());
      }
    }
    if (errors.length === 0) {
      errors.push(text.slice(0, 400));
    }
  }

  return {
    status: approved ? 'APROVADO' : 'REPROVADO',
    approved,
    score: approved ? 85 : 50,
    summary: text.split('\n')[0].slice(0, 240),
    errors,
    raw: text,
  };
}

/**
 * Builds the contextual user message for each slot in the pipeline.
 */
function buildAgentInput(slotId, context) {
  const { rawPrompt, outputs, judgeFeedback, attempt } = context;

  switch (slotId) {
    case 'geral':
      return rawPrompt;

    case 'master': {
      const sections = [
        '### Especificação Estruturada (Agente Geral)',
        outputs.geral,
      ];
      if (attempt > 0 && judgeFeedback) {
        sections.push(
          '',
          `### ATENÇÃO — TENTATIVA DE CORREÇÃO #${attempt}`,
          'A entrega anterior foi **REPROVADA** pelo Agente Juiz.',
          'Você DEVE corrigir o plano técnico e instruir os especialistas a resolverem TODOS os erros abaixo:',
          '',
          judgeFeedback
        );
      }
      return sections.join('\n');
    }

    case 'learning':
      return [
        '### Especificação (Geral)',
        outputs.geral,
        '',
        '### Plano Técnico (Master)',
        outputs.master,
      ].join('\n');

    case 'work':
      return [
        '### Especificação (Geral)',
        outputs.geral,
        '',
        '### Plano Técnico (Master)',
        outputs.master,
        '',
        '### Diretrizes Técnicas (Learning)',
        outputs.learning,
      ].join('\n');

    case 'code':
      return [
        '### Plano Técnico (Master)',
        outputs.master,
        '',
        '### Diretrizes Técnicas (Learning)',
        outputs.learning,
        '',
        '### Documentação & Textos (Work)',
        outputs.work,
      ].join('\n');

    case 'design':
      return [
        '### Plano Técnico (Master)',
        outputs.master,
        '',
        '### Diretrizes Técnicas (Learning)',
        outputs.learning,
        '',
        '### Documentação & Textos (Work)',
        outputs.work,
        '',
        '### Código Produzido (Code)',
        outputs.code,
      ].join('\n');

    case 'juiz':
      return [
        '### Pedido Original do Usuário',
        rawPrompt,
        '',
        '### Especificação (Geral)',
        outputs.geral,
        '',
        '### Plano Técnico (Master)',
        outputs.master,
        '',
        '### Diretrizes (Learning)',
        outputs.learning,
        '',
        '### Documentação & Textos (Work)',
        outputs.work,
        '',
        '### Código (Code)',
        outputs.code,
        '',
        '### Design & UI/UX (Design)',
        outputs.design,
      ].join('\n');

    default:
      return rawPrompt;
  }
}

export class AstralOrchestrator {
  /**
   * @param {object} config - Full system config { maxRetries, slots: { geral, master, ... } }
   * @param {object} [callbacks] - { onAgentStart, onAgentComplete, onJudgeRetry }
   * @param {function} [apiCaller] - Custom API caller (defaults to callAgentAPI, useful for tests)
   */
  constructor(config, callbacks = {}, apiCaller = callAgentAPI) {
    this.config = config;
    this.callbacks = callbacks;
    this.apiCaller = apiCaller;
  }

  async _runSlot(slot, context, signal) {
    const slotConfig = this.config?.slots?.[slot.id];
    if (!slotConfig) {
      throw new Error(`Configuração ausente para o slot "${slot.name}".`);
    }

    const systemPrompt = slotConfig.systemPrompt || slot.defaultSystemPrompt;
    const userMessage = buildAgentInput(slot.id, context);
    const startedAt = Date.now();

    this.callbacks.onAgentStart?.({
      slot,
      index: slot.index,
      attempt: context.attempt,
      maxRetries: context.maxRetries,
      timestamp: startedAt,
    });

    const output = await this.apiCaller(slotConfig, systemPrompt, userMessage, {
      signal,
    });

    const durationMs = Date.now() - startedAt;
    context.outputs[slot.id] = output;

    this.callbacks.onAgentComplete?.({
      slot,
      index: slot.index,
      attempt: context.attempt,
      output,
      durationMs,
      timestamp: Date.now(),
    });

    return output;
  }

  /**
   * Executes the full 7-agent pipeline with automatic Judge correction loop.
   *
   * @param {string} rawPrompt - Raw user prompt
   * @param {object} [options] - { signal, maxRetries }
   */
  async run(rawPrompt, options = {}) {
    const cleanedPrompt = String(rawPrompt || '').trim();
    if (!cleanedPrompt) {
      throw new Error('Informe um prompt antes de iniciar o pipeline.');
    }

    const maxRetries =
      typeof options.maxRetries === 'number'
        ? Math.max(0, options.maxRetries)
        : typeof this.config?.maxRetries === 'number'
          ? Math.max(0, this.config.maxRetries)
          : 3;

    const signal = options.signal;
    const startedAt = Date.now();

    const context = {
      rawPrompt: cleanedPrompt,
      maxRetries,
      attempt: 0,
      outputs: {
        geral: '',
        master: '',
        learning: '',
        work: '',
        code: '',
        design: '',
        juiz: '',
      },
      judgeFeedback: '',
    };

    const judgeHistory = [];

    // Stage 0: Geral runs once to refine and structure the user's request
    await this._runSlot(AGENT_SLOTS[0], context, signal);

    // Stages 1..6: Master -> Learning -> Work -> Code -> Design -> Juiz
    const corePipeline = AGENT_SLOTS.slice(1);
    let finalVerdict = null;
    let retriesUsed = 0;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      context.attempt = attempt;

      for (const slot of corePipeline) {
        await this._runSlot(slot, context, signal);
      }

      finalVerdict = parseJudgeVerdict(context.outputs.juiz);
      judgeHistory.push({
        attempt,
        ...finalVerdict,
      });

      if (finalVerdict.approved) {
        break;
      }

      if (attempt < maxRetries) {
        retriesUsed += 1;
        const errorsList =
          finalVerdict.errors.length > 0
            ? finalVerdict.errors.map((err, i) => `${i + 1}. ${err}`).join('\n')
            : finalVerdict.summary || context.outputs.juiz;

        context.judgeFeedback = [
          `**Resumo do Juiz:** ${finalVerdict.summary || 'Ajustes necessários.'}`,
          '**Lista de Erros a Corrigir:**',
          errorsList,
        ].join('\n');

        this.callbacks.onJudgeRetry?.({
          attempt: retriesUsed,
          maxRetries,
          verdict: finalVerdict,
          errors: finalVerdict.errors,
          feedback: context.judgeFeedback,
          timestamp: Date.now(),
        });
      }
    }

    return {
      rawPrompt: cleanedPrompt,
      outputs: { ...context.outputs },
      verdict: finalVerdict,
      judgeHistory,
      retriesUsed,
      maxRetries,
      maxRetriesReached: !finalVerdict?.approved && retriesUsed >= maxRetries,
      totalDurationMs: Date.now() - startedAt,
    };
  }
}

export async function runPipeline(rawPrompt, config, callbacks = {}, options = {}) {
  const orchestrator = new AstralOrchestrator(config, callbacks, options.apiCaller);
  return orchestrator.run(rawPrompt, options);
}
