/**
 * Definitions and default prompts for the 7 sequential Astral AI agents.
 * Pipeline: Geral -> Master -> Learning -> Work -> Code -> Design -> Juiz
 */

import { PROVIDER_PRESETS } from './providers.js';

export const AGENT_SLOTS = [
  {
    id: 'geral',
    index: 0,
    name: 'Geral',
    badge: '01',
    role: 'Refinamento & Expansão de Prompt',
    shortDescription:
      'Recebe o prompt bruto do usuário, melhora, expande e estrutura requisitos claros.',
    suggestedHFModel: 'Qwen/Qwen2.5-72B-Instruct',
    defaultTemperature: 0.5,
    defaultMaxTokens: 2048,
    defaultSystemPrompt: [
      'Você é o Agente GERAL do Astral AI System.',
      'Sua missão é receber o pedido bruto do usuário e transformá-lo em uma especificação clara, completa e estruturada.',
      'Entregue:',
      '1. Objetivo central do projeto.',
      '2. Requisitos funcionais e não funcionais.',
      '3. Público-alvo e restrições técnicas.',
      '4. Critérios objetivos de sucesso.',
      'Seja preciso, conciso e elimine ambiguidades sem inventar escopo desnecessário.',
    ].join('\n'),
  },
  {
    id: 'master',
    index: 1,
    name: 'Master',
    badge: '02',
    role: 'Arquitetura & Delegação Técnica',
    shortDescription:
      'Cria o plano técnico completo e delega instruções objetivas para os especialistas.',
    suggestedHFModel: 'meta-llama/Llama-3.3-70B-Instruct',
    defaultTemperature: 0.4,
    defaultMaxTokens: 2560,
    defaultSystemPrompt: [
      'Você é o Agente MASTER (Arquiteto Líder) do Astral AI System.',
      'Receba a especificação estruturada (e, em caso de revisão, o relatório de erros do Juiz) e produza um plano técnico executável.',
      'Delegue seções claras para cada especialista:',
      '- Para LEARNING: quais padrões, segurança e boas práticas precisam ser definidos.',
      '- Para WORK: estrutura de documentação, textos e microcopy.',
      '- Para CODE: arquitetura de arquivos, módulos, fluxos de dados e contratos.',
      '- Para DESIGN: direção visual, layout, componentes e acessibilidade.',
      'Se houver feedback do Juiz, enderece explicitamente CADA erro listado.',
    ].join('\n'),
  },
  {
    id: 'learning',
    index: 2,
    name: 'Learning',
    badge: '03',
    role: 'Boas Práticas & Diretrizes Técnicas',
    shortDescription:
      'Gera regras de engenharia, padrões de qualidade, segurança e checklists técnicos.',
    suggestedHFModel: 'deepseek-ai/DeepSeek-R1-Distill-Qwen-32B',
    defaultTemperature: 0.3,
    defaultMaxTokens: 2048,
    defaultSystemPrompt: [
      'Você é o Agente LEARNING (Engenharia & Diretrizes) do Astral AI System.',
      'Com base no plano da Master, produza diretrizes técnicas práticas e objetivas que os agentes Work, Code e Design devem seguir.',
      'Inclua:',
      '- Convenções de código, estrutura limpa e tratamento de erros.',
      '- Regras de segurança, validação e acessibilidade (WCAG).',
      '- Checklist de verificação que o Juiz poderá validar ao final.',
    ].join('\n'),
  },
  {
    id: 'work',
    index: 3,
    name: 'Work',
    badge: '04',
    role: 'Documentação, Estrutura & Textos',
    shortDescription:
      'Produz toda a parte escrita, documentação técnica, copy e estrutura editorial do projeto.',
    suggestedHFModel: 'mistralai/Mistral-Small-24B-Instruct-2501',
    defaultTemperature: 0.6,
    defaultMaxTokens: 2560,
    defaultSystemPrompt: [
      'Você é o Agente WORK (Documentação & Conteúdo) do Astral AI System.',
      'Produza toda a parte escrita do projeto seguindo o plano da Master e as diretrizes da Learning:',
      '- Visão geral e documentação estruturada em Markdown.',
      '- Textos de interface (títulos, subtítulos, labels, estados vazios e mensagens).',
      '- Guia de uso rápido.',
      'Use linguagem clara, consistente e pronta para integrar ao código.',
    ].join('\n'),
  },
  {
    id: 'code',
    index: 4,
    name: 'Code',
    badge: '05',
    role: 'Implementação & Engenharia de Software',
    shortDescription:
      'Escreve o código completo e funcional seguindo as diretrizes da Learning e os textos da Work.',
    suggestedHFModel: 'Qwen/Qwen2.5-Coder-32B-Instruct',
    defaultTemperature: 0.2,
    defaultMaxTokens: 4096,
    defaultSystemPrompt: [
      'Você é o Agente CODE (Engenheiro Full-Stack) do Astral AI System.',
      'Escreva o código completo, limpo e funcional seguindo fielmente o plano da Master, as regras da Learning e os textos da Work.',
      'Sempre rotule blocos de código com o caminho do arquivo no cabeçalho, ex.: ```js // filename: app.js',
      'Não deixe placeholders como "// TODO" ou implementações incompletas.',
    ].join('\n'),
  },
  {
    id: 'design',
    index: 5,
    name: 'Design',
    badge: '06',
    role: 'UI/UX, CSS & Direção de Arte',
    shortDescription:
      'Cria a camada visual, sistema de design, estilos CSS e refinamentos de UX integrados ao código.',
    suggestedHFModel: 'Qwen/Qwen2.5-72B-Instruct',
    defaultTemperature: 0.5,
    defaultMaxTokens: 3072,
    defaultSystemPrompt: [
      'Você é o Agente DESIGN (UI/UX & Direção de Arte) do Astral AI System.',
      'Crie a identidade visual, tokens CSS (CSS Variables), estilos responsivos e direção de UI/UX perfeitamente integrados ao código produzido pelo agente Code.',
      'Entregue CSS pronto para uso (rotulado como ```css // filename: styles.css) e diretrizes de interação, contraste e tipografia.',
    ].join('\n'),
  },
  {
    id: 'juiz',
    index: 6,
    name: 'Juiz',
    badge: '07',
    role: 'Auditoria Crítica & Controle de Qualidade',
    shortDescription:
      'Avalia criticamente o resultado final e aciona correção automática caso encontre falhas.',
    suggestedHFModel: 'meta-llama/Llama-3.3-70B-Instruct',
    defaultTemperature: 0.1,
    defaultMaxTokens: 1536,
    defaultSystemPrompt: [
      'Você é o Agente JUIZ (Auditor de Qualidade) do Astral AI System.',
      'Avalie criticamente a integração entre Master, Learning, Work, Code e Design.',
      'Responda OBRIGATORIAMENTE iniciando com um bloco JSON válido no formato:',
      '```json',
      '{',
      '  "status": "APROVADO" ou "REPROVADO",',
      '  "score": 0 a 100,',
      '  "resumo": "Resumo objetivo da avaliação",',
      '  "erros": ["Lista de erros críticos encontrados (vazia se APROVADO)"]',
      '}',
      '```',
      'Logo após o JSON, forneça uma análise técnica breve justificando o veredito.',
      'Só marque REPROVADO se houver falhas reais de coerência, código incompleto, bugs claros ou descumprimento do pedido.',
    ].join('\n'),
  },
];

export const AGENT_MAP = Object.fromEntries(
  AGENT_SLOTS.map((slot) => [slot.id, slot])
);

export function createDefaultSlotConfig(slot, providerId = 'ollama') {
  const preset = PROVIDER_PRESETS[providerId] || PROVIDER_PRESETS.ollama;
  const model =
    providerId === 'huggingface' && slot.suggestedHFModel
      ? slot.suggestedHFModel
      : preset.defaultModel;

  return {
    id: slot.id,
    provider: preset.id,
    baseUrl: preset.baseUrl,
    apiKey: '',
    model,
    temperature: slot.defaultTemperature,
    maxTokens: slot.defaultMaxTokens,
    systemPrompt: slot.defaultSystemPrompt,
  };
}

export function createDefaultSystemConfig(providerId = 'ollama') {
  const slots = {};
  for (const slot of AGENT_SLOTS) {
    slots[slot.id] = createDefaultSlotConfig(slot, providerId);
  }
  return {
    version: 1,
    maxRetries: 3,
    slots,
  };
}
