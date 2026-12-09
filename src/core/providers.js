/**
 * Provider presets for OpenAI-compatible endpoints (/v1/chat/completions).
 * Each of the 7 Astral AI agent slots can independently select any provider.
 */

export const PROVIDER_PRESETS = {
  ollama: {
    id: 'ollama',
    name: 'Ollama Local',
    baseUrl: 'http://localhost:11434/v1',
    requiresKey: false,
    defaultModel: 'llama3.2',
    suggestedModels: [
      'llama3.2',
      'qwen2.5-coder:7b',
      'qwen2.5:14b',
      'deepseek-r1:8b',
      'mistral',
      'gemma2:9b',
    ],
    note: 'Execução 100% local e privada. Sem API Key necessária.',
  },
  huggingface: {
    id: 'huggingface',
    name: 'Hugging Face',
    baseUrl: 'https://router.huggingface.co/v1',
    requiresKey: true,
    defaultModel: 'Qwen/Qwen2.5-72B-Instruct',
    suggestedModels: [
      'Qwen/Qwen2.5-72B-Instruct',
      'Qwen/Qwen2.5-Coder-32B-Instruct',
      'meta-llama/Llama-3.3-70B-Instruct',
      'mistralai/Mistral-Small-24B-Instruct-2501',
      'deepseek-ai/DeepSeek-R1-Distill-Qwen-32B',
    ],
    note: 'Modelos open-source nativos via Hugging Face Inference Router.',
  },
  groq: {
    id: 'groq',
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    requiresKey: true,
    defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'mixtral-8x7b-32768',
      'gemma2-9b-it',
    ],
    note: 'Inferência ultrarrápida compatível com OpenAI API.',
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    requiresKey: true,
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    suggestedModels: [
      'meta-llama/llama-3.3-70b-instruct:free',
      'qwen/qwen-2.5-coder-32b-instruct:free',
      'google/gemini-2.0-flash-exp:free',
      'anthropic/claude-3.5-sonnet',
      'openai/gpt-4o-mini',
    ],
    note: 'Roteador unificado com dezenas de modelos gratuitos e pagos.',
  },
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    requiresKey: true,
    defaultModel: 'gemini-2.0-flash',
    suggestedModels: [
      'gemini-2.0-flash',
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-1.5-pro',
    ],
    note: 'Endpoint oficial OpenAI-compatible do Google AI Studio.',
  },
  custom: {
    id: 'custom',
    name: 'Custom (OpenAI-Compatible)',
    baseUrl: 'http://localhost:8000/v1',
    requiresKey: false,
    defaultModel: 'custom-model',
    suggestedModels: [],
    note: 'Qualquer servidor compatível com /v1/chat/completions (LM Studio, vLLM, LocalAI).',
  },
  demo: {
    id: 'demo',
    name: 'Simulação Offline (Demo)',
    baseUrl: 'demo://local',
    requiresKey: false,
    defaultModel: 'astral-simulator-v1',
    suggestedModels: ['astral-simulator-v1', 'astral-simulator-strict-judge'],
    note: 'Simula respostas localmente sem API Key para testar o fluxo dos 7 agentes.',
  },
};

export const PROVIDER_LIST = Object.values(PROVIDER_PRESETS);

export function getProviderPreset(providerId) {
  return PROVIDER_PRESETS[providerId] || PROVIDER_PRESETS.custom;
}
