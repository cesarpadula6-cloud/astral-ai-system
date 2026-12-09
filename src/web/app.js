import {
  AGENT_SLOTS,
  PROVIDER_LIST,
  PROVIDER_PRESETS,
  getProviderPreset,
  createDefaultSystemConfig,
  testAgentConnection,
  detectOllamaModels,
  runPipeline,
  createProjectZipBlob,
} from '../core/index.js';

const STORAGE_KEYS = {
  config: 'astral_ai_system_config_v1',
  theme: 'astral_ai_theme_v1',
  accent: 'astral_ai_accent_v1',
};

const state = {
  activeView: 'landing',
  selectedDiagramSlot: 'geral',
  config: loadStoredConfig(),
  detectedOllamaModels: [],
  activeOutputTab: 'geral',
  showRawOutput: false,
  isRunning: false,
  abortController: null,
  timerInterval: null,
  runStartedAt: 0,
  stepStatuses: {},
  slotTimings: {},
  lastResult: null,
  outputs: Object.fromEntries(AGENT_SLOTS.map((s) => [s.id, ''])),
};

// ============================================================================
// Persistence & Theme Helpers
// ============================================================================
function loadStoredConfig() {
  const defaults = createDefaultSystemConfig('ollama');
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.config);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const mergedSlots = {};
    for (const slot of AGENT_SLOTS) {
      mergedSlots[slot.id] = {
        ...defaults.slots[slot.id],
        ...(parsed.slots?.[slot.id] || {}),
        id: slot.id,
      };
    }
    return {
      version: 1,
      maxRetries:
        typeof parsed.maxRetries === 'number'
          ? Math.max(0, Math.min(10, parsed.maxRetries))
          : 3,
      slots: mergedSlots,
    };
  } catch {
    return defaults;
  }
}

function saveConfig() {
  localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(state.config));
  updateStudioConfigSummary();
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { r: 255, g: 255, b: 255 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function getContrastColor(hex) {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '#000000' : '#ffffff';
}

function applyTheme(theme) {
  const normalized = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', normalized);
  localStorage.setItem(STORAGE_KEYS.theme, normalized);

  const label = document.getElementById('themeToggleLabel');
  if (label) {
    label.textContent = normalized === 'light' ? 'Astral Light' : 'Astral Dark';
  }

  // Re-apply custom accent or restore default monochrome accent
  const storedAccent = localStorage.getItem(STORAGE_KEYS.accent);
  if (storedAccent) {
    applyCustomAccent(storedAccent, false);
  } else {
    clearCustomAccent(false);
  }
}

function applyCustomAccent(hex, persist = true) {
  const root = document.documentElement;
  const { r, g, b } = hexToRgb(hex);
  root.style.setProperty('--accent', hex);
  root.style.setProperty('--accent-contrast', getContrastColor(hex));
  root.style.setProperty('--accent-soft', `rgba(${r}, ${g}, ${b}, 0.14)`);
  const input = document.getElementById('accentColorInput');
  if (input) input.value = hex;
  if (persist) {
    localStorage.setItem(STORAGE_KEYS.accent, hex);
  }
}

function clearCustomAccent(persist = true) {
  const root = document.documentElement;
  root.style.removeProperty('--accent');
  root.style.removeProperty('--accent-contrast');
  root.style.removeProperty('--accent-soft');
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const input = document.getElementById('accentColorInput');
  if (input) input.value = currentTheme === 'light' ? '#000000' : '#ffffff';
  if (persist) {
    localStorage.removeItem(STORAGE_KEYS.accent);
  }
}

let toastTimer = null;
function showToast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visible'), 2600);
}

// ============================================================================
// Navigation
// ============================================================================
function navigateTo(viewName) {
  const valid = ['landing', 'config', 'studio'];
  const target = valid.includes(viewName) ? viewName : 'landing';
  state.activeView = target;

  document.querySelectorAll('.view').forEach((v) => {
    v.classList.toggle('active', v.id === `view-${target}`);
  });
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.nav === target);
  });

  if (window.location.hash !== `#${target}`) {
    history.replaceState(null, '', `#${target}`);
  }
}

// ============================================================================
// Section 1: Interactive 7-Agent Diagram
// ============================================================================
function renderInteractiveDiagram() {
  const container = document.getElementById('interactiveDiagram');
  if (!container) return;
  container.innerHTML = '';

  for (const slot of AGENT_SLOTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `diagram-node${state.selectedDiagramSlot === slot.id ? ' active' : ''}`;
    btn.setAttribute('role', 'listitem');
    btn.innerHTML = `
      <span class="diagram-node-badge">${slot.badge}</span>
      <span class="diagram-node-name">${slot.name}</span>
      <span class="diagram-node-role">${slot.role}</span>
    `;
    btn.addEventListener('click', () => {
      state.selectedDiagramSlot = slot.id;
      renderInteractiveDiagram();
    });
    container.appendChild(btn);
  }

  renderDiagramDetail();
}

function renderDiagramDetail() {
  const card = document.getElementById('diagramDetailCard');
  if (!card) return;
  const slot = AGENT_SLOTS.find((s) => s.id === state.selectedDiagramSlot) || AGENT_SLOTS[0];
  const cfg = state.config.slots[slot.id];

  card.innerHTML = `
    <div>
      <h3>${slot.badge} · Agente ${slot.name} — ${slot.role}</h3>
      <p>${slot.shortDescription}</p>
      <div class="diagram-detail-meta">
        Provedor atual: <strong>${getProviderPreset(cfg.provider).name}</strong> ·
        Modelo: <code>${escapeHtml(cfg.model)}</code> ·
        Sugestão HF: <code>${escapeHtml(slot.suggestedHFModel)}</code>
      </div>
    </div>
    <button class="btn btn-secondary btn-sm" type="button" id="jumpToSlotBtn">
      Configurar Slot ${slot.name} →
    </button>
  `;

  document.getElementById('jumpToSlotBtn')?.addEventListener('click', () => {
    navigateTo('config');
    const el = document.getElementById(`slot-card-${slot.id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('highlighted');
      setTimeout(() => el.classList.remove('highlighted'), 1600);
    }
  });
}

// ============================================================================
// Section 2: 7-Slot BYOK Configuration
// ============================================================================
function populateBulkProviderSelect() {
  const select = document.getElementById('bulkProviderSelect');
  if (!select) return;
  select.innerHTML = PROVIDER_LIST.map(
    (p) => `<option value="${p.id}">${p.name}</option>`
  ).join('');
}

function getModelSuggestionsForSlot(slot, providerId) {
  const preset = getProviderPreset(providerId);
  const models = new Set();

  if (providerId === 'ollama' && state.detectedOllamaModels.length > 0) {
    state.detectedOllamaModels.forEach((m) => models.add(m));
  }
  if (providerId === 'huggingface' && slot.suggestedHFModel) {
    models.add(slot.suggestedHFModel);
  }
  preset.suggestedModels.forEach((m) => models.add(m));
  return Array.from(models);
}

function renderSlotsConfig() {
  const grid = document.getElementById('slotsConfigGrid');
  if (!grid) return;
  grid.innerHTML = '';

  const retriesInput = document.getElementById('maxRetriesInput');
  if (retriesInput) retriesInput.value = String(state.config.maxRetries);

  for (const slot of AGENT_SLOTS) {
    const cfg = state.config.slots[slot.id];
    const preset = getProviderPreset(cfg.provider);
    const datalistId = `models-list-${slot.id}`;
    const suggestions = getModelSuggestionsForSlot(slot, cfg.provider);

    const card = document.createElement('article');
    card.className = 'slot-card';
    card.id = `slot-card-${slot.id}`;

    card.innerHTML = `
      <div class="slot-card-head">
        <div class="slot-title-group">
          <span class="slot-badge">${slot.badge}</span>
          <div>
            <h3>${slot.name}</h3>
            <div class="slot-role">${slot.role}</div>
          </div>
        </div>
        <button class="btn btn-sm btn-ghost" type="button" data-action="use-hf" title="Usar modelo sugerido no Hugging Face">
          HF Sugerido
        </button>
      </div>

      <div class="field-row-2">
        <div class="field-group">
          <label for="provider-${slot.id}">Provedor</label>
          <select id="provider-${slot.id}" data-field="provider">
            ${PROVIDER_LIST.map(
              (p) =>
                `<option value="${p.id}" ${p.id === cfg.provider ? 'selected' : ''}>${p.name}</option>`
            ).join('')}
          </select>
        </div>

        <div class="field-group">
          <label for="model-${slot.id}">Modelo</label>
          <input
            id="model-${slot.id}"
            type="text"
            list="${datalistId}"
            value="${escapeAttr(cfg.model)}"
            placeholder="${escapeAttr(preset.defaultModel)}"
            data-field="model"
          />
          <datalist id="${datalistId}">
            ${suggestions.map((m) => `<option value="${escapeAttr(m)}"></option>`).join('')}
          </datalist>
        </div>
      </div>

      <div class="field-group">
        <label for="baseUrl-${slot.id}">
          <span>Endpoint Base URL (/v1)</span>
          <span>${preset.requiresKey ? 'API Key obrigatória' : 'Sem API Key'}</span>
        </label>
        <input
          id="baseUrl-${slot.id}"
          type="url"
          value="${escapeAttr(cfg.baseUrl)}"
          placeholder="http://localhost:11434/v1"
          data-field="baseUrl"
        />
      </div>

      <div class="field-group">
        <label for="apiKey-${slot.id}">API Key</label>
        <div class="key-input-wrap">
          <input
            id="apiKey-${slot.id}"
            type="password"
            value="${escapeAttr(cfg.apiKey)}"
            placeholder="${preset.requiresKey ? 'Cole sua API Key aqui...' : 'Opcional para este provedor'}"
            autocomplete="off"
            data-field="apiKey"
          />
          <button class="btn btn-sm btn-ghost" type="button" data-action="toggle-key" aria-label="Mostrar ou ocultar chave">
            Ver
          </button>
        </div>
      </div>

      <details class="slot-advanced">
        <summary>Parâmetros avançados &amp; System Prompt</summary>
        <div class="slot-advanced-body">
          <div class="field-row-2">
            <div class="field-group">
              <label for="temp-${slot.id}">Temperature</label>
              <input id="temp-${slot.id}" type="number" step="0.1" min="0" max="2" value="${cfg.temperature}" data-field="temperature" />
            </div>
            <div class="field-group">
              <label for="tokens-${slot.id}">Max Tokens</label>
              <input id="tokens-${slot.id}" type="number" step="128" min="128" max="32768" value="${cfg.maxTokens}" data-field="maxTokens" />
            </div>
          </div>
          <div class="field-group">
            <label for="sys-${slot.id}">System Prompt</label>
            <textarea id="sys-${slot.id}" rows="4" data-field="systemPrompt">${escapeHtml(cfg.systemPrompt)}</textarea>
          </div>
          <div>
            <button class="btn btn-sm btn-ghost" type="button" data-action="reset-prompt">
              Restaurar Prompt Padrão
            </button>
          </div>
        </div>
      </details>

      <div class="slot-card-foot">
        <button class="btn btn-sm btn-secondary" type="button" data-action="test-conn">
          Testar Conexão
        </button>
        <span class="test-status" id="test-status-${slot.id}">Não testado</span>
      </div>
    `;

    // Wire inputs
    card.querySelectorAll('[data-field]').forEach((input) => {
      const field = input.dataset.field;
      const eventName = input.tagName === 'SELECT' ? 'change' : 'input';
      input.addEventListener(eventName, (e) => {
        const val = e.target.value;
        if (field === 'provider') {
          const nextPreset = getProviderPreset(val);
          cfg.provider = val;
          cfg.baseUrl = nextPreset.baseUrl;
          cfg.model =
            val === 'huggingface' && slot.suggestedHFModel
              ? slot.suggestedHFModel
              : val === 'ollama' && state.detectedOllamaModels[0]
                ? state.detectedOllamaModels[0]
                : nextPreset.defaultModel;
          saveConfig();
          renderSlotsConfig();
          renderDiagramDetail();
          return;
        }
        if (field === 'temperature') {
          cfg.temperature = Number(val);
        } else if (field === 'maxTokens') {
          cfg.maxTokens = Number(val);
        } else {
          cfg[field] = val;
        }
        saveConfig();
        renderDiagramDetail();
      });
    });

    // Wire Hugging Face quick suggestion
    card.querySelector('[data-action="use-hf"]')?.addEventListener('click', () => {
      const hf = PROVIDER_PRESETS.huggingface;
      cfg.provider = 'huggingface';
      cfg.baseUrl = hf.baseUrl;
      cfg.model = slot.suggestedHFModel || hf.defaultModel;
      saveConfig();
      renderSlotsConfig();
      showToast(`Slot ${slot.name} configurado com ${cfg.model} (Hugging Face).`);
    });

    // Wire toggle key visibility
    card.querySelector('[data-action="toggle-key"]')?.addEventListener('click', (e) => {
      const keyInput = card.querySelector(`#apiKey-${slot.id}`);
      if (!keyInput) return;
      const isHidden = keyInput.type === 'password';
      keyInput.type = isHidden ? 'text' : 'password';
      e.currentTarget.textContent = isHidden ? 'Ocultar' : 'Ver';
    });

    // Wire reset prompt
    card.querySelector('[data-action="reset-prompt"]')?.addEventListener('click', () => {
      cfg.systemPrompt = slot.defaultSystemPrompt;
      saveConfig();
      renderSlotsConfig();
      showToast(`Prompt padrão restaurado para ${slot.name}.`);
    });

    // Wire test connection
    card.querySelector('[data-action="test-conn"]')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const statusEl = card.querySelector(`#test-status-${slot.id}`);
      btn.disabled = true;
      statusEl.className = 'test-status';
      statusEl.textContent = 'Testando...';

      const res = await testAgentConnection(cfg);
      btn.disabled = false;
      if (res.ok) {
        statusEl.className = 'test-status ok';
        statusEl.textContent = `OK (${res.latencyMs}ms)`;
      } else {
        statusEl.className = 'test-status err';
        statusEl.textContent = `Erro: ${res.error}`;
      }
    });

    grid.appendChild(card);
  }
}

async function handleDetectOllama(silent = false) {
  const dot = document.getElementById('ollamaStatusDot');
  const text = document.getElementById('ollamaStatusText');
  if (text) text.textContent = 'Verificando Ollama em http://localhost:11434/api/tags...';

  const result = await detectOllamaModels('http://localhost:11434');
  if (result.ok) {
    state.detectedOllamaModels = result.models;
    dot?.classList.remove('offline');
    dot?.classList.add('online');
    if (text) {
      text.textContent =
        result.models.length > 0
          ? `Ollama online — ${result.models.length} modelo(s) detectado(s): ${result.models.slice(0, 4).join(', ')}${result.models.length > 4 ? '...' : ''}`
          : 'Ollama online, mas nenhum modelo baixado ainda (use "ollama pull llama3.2").';
    }
    renderSlotsConfig();
    if (!silent) {
      showToast(`Ollama detectado (${result.models.length} modelos).`);
    }
  } else {
    state.detectedOllamaModels = [];
    dot?.classList.remove('online');
    dot?.classList.add('offline');
    if (text) {
      text.textContent = `Ollama local indisponível (${result.error}).`;
    }
    if (!silent) {
      showToast('Ollama local não encontrado em localhost:11434.');
    }
  }
}

function handleExportConfig() {
  const blob = new Blob([JSON.stringify(state.config, null, 2)], {
    type: 'application/json',
  });
  downloadBlob(blob, 'astral-ai-config.json');
  showToast('Configuração exportada em astral-ai-config.json.');
}

function handleImportConfig(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || '{}'));
      if (!parsed.slots || typeof parsed.slots !== 'object') {
        throw new Error('Arquivo JSON sem campo "slots".');
      }
      const defaults = createDefaultSystemConfig('ollama');
      const mergedSlots = {};
      for (const slot of AGENT_SLOTS) {
        mergedSlots[slot.id] = {
          ...defaults.slots[slot.id],
          ...(parsed.slots[slot.id] || {}),
          id: slot.id,
        };
      }
      state.config = {
        version: 1,
        maxRetries:
          typeof parsed.maxRetries === 'number'
            ? Math.max(0, Math.min(10, parsed.maxRetries))
            : 3,
        slots: mergedSlots,
      };
      saveConfig();
      renderSlotsConfig();
      renderDiagramDetail();
      showToast('Configuração importada com sucesso.');
    } catch (err) {
      showToast(`Erro ao importar JSON: ${err.message}`);
    }
  };
  reader.readAsText(file);
}

// ============================================================================
// Section 3: Workspace / Studio
// ============================================================================
function updateStudioConfigSummary() {
  const providerSummary = document.getElementById('studioProviderSummary');
  const retriesPill = document.getElementById('studioRetriesPill');
  if (retriesPill) {
    retriesPill.textContent = `Max Retries: ${state.config.maxRetries}`;
  }
  if (providerSummary) {
    const providers = new Set(
      AGENT_SLOTS.map((s) => getProviderPreset(state.config.slots[s.id].provider).name)
    );
    providerSummary.textContent = `Provedores: ${Array.from(providers).join(' · ')}`;
  }
}

function renderProgressSteps() {
  const container = document.getElementById('progressSteps');
  if (!container) return;
  container.innerHTML = '';

  let completed = 0;
  for (const slot of AGENT_SLOTS) {
    const status = state.stepStatuses[slot.id] || 'idle';
    if (status === 'done') completed += 1;

    const pill = document.createElement('div');
    pill.className = `step-pill ${status}`;
    const symbol =
      status === 'done'
        ? '✓'
        : status === 'running'
          ? '●'
          : status === 'retrying'
            ? '↺'
            : status === 'error'
              ? '!'
              : '·';
    pill.innerHTML = `<span>${slot.badge} ${slot.name}</span><span>${symbol}</span>`;
    container.appendChild(pill);
  }

  const pct = Math.round((completed / AGENT_SLOTS.length) * 100);
  const fill = document.getElementById('progressFill');
  const track = fill?.parentElement;
  if (fill) fill.style.width = `${pct}%`;
  if (track) track.setAttribute('aria-valuenow', String(pct));
}

function renderOutputTabs() {
  const tabBar = document.getElementById('outputTabs');
  if (!tabBar) return;
  tabBar.innerHTML = '';

  for (const slot of AGENT_SLOTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    btn.className = `output-tab${state.activeOutputTab === slot.id ? ' active' : ''}`;
    btn.setAttribute('aria-selected', String(state.activeOutputTab === slot.id));
    const hasData = Boolean(state.outputs[slot.id]);
    btn.innerHTML = `<span class="tab-dot ${hasData ? 'has-data' : ''}"></span>${slot.badge} ${slot.name}`;
    btn.addEventListener('click', () => {
      state.activeOutputTab = slot.id;
      renderOutputTabs();
      renderOutputViewer();
    });
    tabBar.appendChild(btn);
  }
}

function renderOutputViewer() {
  const slot = AGENT_SLOTS.find((s) => s.id === state.activeOutputTab) || AGENT_SLOTS[0];
  const titleEl = document.getElementById('activeTabTitle');
  const statsEl = document.getElementById('activeTabStats');
  const viewerEl = document.getElementById('outputViewer');
  const copyBtn = document.getElementById('copyActiveOutputBtn');
  const content = state.outputs[slot.id] || '';

  if (titleEl) titleEl.textContent = `${slot.badge} · ${slot.name} (${slot.role})`;

  if (!content) {
    if (statsEl) statsEl.textContent = 'Aguardando execução';
    if (viewerEl) {
      viewerEl.innerHTML =
        '<div class="empty-state">Execute o pipeline para inspecionar a saída deste agente.</div>';
    }
    if (copyBtn) copyBtn.disabled = true;
    return;
  }

  if (copyBtn) copyBtn.disabled = false;
  const timing = state.slotTimings[slot.id];
  const lines = content.split('\n').length;
  if (statsEl) {
    statsEl.textContent = `${content.length} caracteres · ${lines} linhas${timing ? ` · ${(timing / 1000).toFixed(2)}s` : ''}`;
  }

  if (state.showRawOutput) {
    viewerEl.innerHTML = `<pre>${escapeHtml(content)}</pre>`;
  } else {
    viewerEl.innerHTML = `<div class="rendered-md">${renderSimpleMarkdown(content)}</div>`;
  }
}

function renderJudgePanel(verdict, retriesUsed, maxRetries, history = []) {
  const badge = document.getElementById('judgeStatusBadge');
  const scoreEl = document.getElementById('judgeScoreValue');
  const retryCounter = document.getElementById('judgeRetryCounter');
  const summaryEl = document.getElementById('judgeSummaryText');
  const errorsList = document.getElementById('judgeErrorsList');
  const historyList = document.getElementById('judgeHistoryList');

  if (retryCounter) retryCounter.textContent = `${retriesUsed} / ${maxRetries}`;

  if (!verdict) {
    if (badge) {
      badge.className = 'verdict-badge neutral';
      badge.textContent = 'AGUARDANDO';
    }
    if (scoreEl) scoreEl.textContent = '--/100';
    if (summaryEl) {
      summaryEl.textContent =
        'Após a conclusão do Agente Design, o Juiz avaliará a consistência entre Work, Code e Design.';
    }
    if (errorsList) {
      errorsList.innerHTML = '<li class="muted-item">Nenhum erro registrado.</li>';
    }
    if (historyList) {
      historyList.innerHTML = '<p class="muted-item">Sem execuções ainda.</p>';
    }
    return;
  }

  if (badge) {
    badge.className = `verdict-badge ${verdict.approved ? 'approved' : 'rejected'}`;
    badge.textContent = verdict.status;
  }
  if (scoreEl) scoreEl.textContent = `${verdict.score}/100`;
  if (summaryEl) summaryEl.textContent = verdict.summary || 'Avaliação concluída.';

  if (errorsList) {
    if (verdict.errors && verdict.errors.length > 0) {
      errorsList.innerHTML = verdict.errors
        .map((err) => `<li>${escapeHtml(err)}</li>`)
        .join('');
    } else {
      errorsList.innerHTML = '<li class="muted-item">Nenhum erro crítico encontrado.</li>';
    }
  }

  if (historyList) {
    if (history.length === 0) {
      historyList.innerHTML = '<p class="muted-item">Sem execuções ainda.</p>';
    } else {
      historyList.innerHTML = history
        .map(
          (item) => `
          <div class="history-item">
            <span>Tentativa #${item.attempt + 1}</span>
            <span>${item.status} (${item.score}/100)</span>
          </div>
        `
        )
        .join('');
    }
  }
}

async function handleRunPipeline() {
  const promptInput = document.getElementById('promptInput');
  const rawPrompt = promptInput?.value.trim() || '';
  if (!rawPrompt) {
    showToast('Digite um prompt antes de executar o pipeline.');
    promptInput?.focus();
    return;
  }

  state.isRunning = true;
  state.abortController = new AbortController();
  state.lastResult = null;
  state.outputs = Object.fromEntries(AGENT_SLOTS.map((s) => [s.id, '']));
  state.stepStatuses = Object.fromEntries(AGENT_SLOTS.map((s) => [s.id, 'idle']));
  state.slotTimings = {};
  state.runStartedAt = Date.now();

  const runBtn = document.getElementById('runPipelineBtn');
  const cancelBtn = document.getElementById('cancelPipelineBtn');
  const saveBtn = document.getElementById('saveProjectBtn');
  const headline = document.getElementById('progressHeadline');
  const subtext = document.getElementById('progressSubtext');
  const attemptBadge = document.getElementById('progressAttemptBadge');
  const timerEl = document.getElementById('progressTimer');

  if (runBtn) runBtn.disabled = true;
  if (cancelBtn) cancelBtn.hidden = false;
  if (saveBtn) saveBtn.disabled = true;

  renderProgressSteps();
  renderOutputTabs();
  renderOutputViewer();
  renderJudgePanel(null, 0, state.config.maxRetries, []);

  clearInterval(state.timerInterval);
  state.timerInterval = setInterval(() => {
    if (timerEl) {
      timerEl.textContent = `${((Date.now() - state.runStartedAt) / 1000).toFixed(1)}s`;
    }
  }, 100);

  const liveHistory = [];

  try {
    const result = await runPipeline(
      rawPrompt,
      state.config,
      {
        onAgentStart({ slot, attempt, maxRetries }) {
          state.stepStatuses[slot.id] = 'running';
          state.activeOutputTab = slot.id;
          if (headline) headline.textContent = `Executando ${slot.badge} · ${slot.name}`;
          if (subtext) subtext.textContent = slot.role;
          if (attemptBadge) {
            attemptBadge.textContent = `Tentativa ${attempt + 1} / ${maxRetries + 1}`;
          }
          renderProgressSteps();
          renderOutputTabs();
          renderOutputViewer();
        },
        onAgentComplete({ slot, output, durationMs }) {
          state.stepStatuses[slot.id] = 'done';
          state.outputs[slot.id] = output;
          state.slotTimings[slot.id] = durationMs;
          renderProgressSteps();
          renderOutputTabs();
          if (state.activeOutputTab === slot.id) {
            renderOutputViewer();
          }
        },
        onJudgeRetry({ attempt, maxRetries, verdict }) {
          liveHistory.push({ attempt: attempt - 1, ...verdict });
          // Reset Master..Juiz statuses for retry pass
          for (const slot of AGENT_SLOTS.slice(1)) {
            state.stepStatuses[slot.id] = 'retrying';
          }
          if (headline) {
            headline.textContent = `Juiz REPROVADO — Reiniciando a partir da Master (Retry ${attempt}/${maxRetries})`;
          }
          if (subtext) {
            subtext.textContent =
              verdict.summary || 'Injetando lista de erros do Juiz na Master.';
          }
          renderProgressSteps();
          renderJudgePanel(verdict, attempt, maxRetries, liveHistory);
          showToast(`Juiz reprovou. Iniciando correção #${attempt} pela Master.`);
        },
      },
      {
        signal: state.abortController.signal,
        maxRetries: state.config.maxRetries,
      }
    );

    state.lastResult = result;
    if (headline) {
      headline.textContent = result.verdict?.approved
        ? 'Pipeline concluído — APROVADO pelo Juiz'
        : 'Pipeline finalizado — Limite de retries atingido';
    }
    if (subtext) {
      subtext.textContent = `Tempo total: ${(result.totalDurationMs / 1000).toFixed(2)}s · Retries: ${result.retriesUsed}/${result.maxRetries}`;
    }
    renderJudgePanel(
      result.verdict,
      result.retriesUsed,
      result.maxRetries,
      result.judgeHistory
    );
    if (saveBtn) saveBtn.disabled = false;
    showToast('Pipeline finalizado com sucesso.');
  } catch (err) {
    const isCancelled = err?.name === 'AbortError';
    if (headline) {
      headline.textContent = isCancelled ? 'Execução cancelada' : 'Falha na execução do pipeline';
    }
    if (subtext) subtext.textContent = err?.message || String(err);

    // Mark currently running slot as error
    for (const slot of AGENT_SLOTS) {
      if (state.stepStatuses[slot.id] === 'running') {
        state.stepStatuses[slot.id] = isCancelled ? 'idle' : 'error';
      }
    }
    renderProgressSteps();
    showToast(isCancelled ? 'Execução cancelada.' : `Erro: ${err?.message || err}`);
  } finally {
    clearInterval(state.timerInterval);
    state.isRunning = false;
    state.abortController = null;
    if (runBtn) runBtn.disabled = false;
    if (cancelBtn) cancelBtn.hidden = true;
  }
}

// ============================================================================
// Utilities (Safe Markdown Renderer, HTML Escaping, File Download)
// ============================================================================
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, '&quot;');
}

function renderSimpleMarkdown(md) {
  const blocks = [];
  const withPlaceholders = String(md || '').replace(
    /```([a-zA-Z0-9_-]*[^\n]*)\n([\s\S]*?)```/g,
    (_, lang, code) => {
      const idx = blocks.length;
      blocks.push(
        `<pre class="code-block"><code>${escapeHtml(code.trim())}</code></pre>`
      );
      return `@@CODEBLOCK_${idx}@@`;
    }
  );

  const lines = escapeHtml(withPlaceholders).split('\n');
  const html = [];
  let inList = false;

  for (const line of lines) {
    if (/^@@CODEBLOCK_(\d+)@@$/.test(line.trim())) {
      if (inList) {
        html.push('</ul>');
        inList = false;
      }
      const idx = Number(line.trim().match(/\d+/)[0]);
      html.push(blocks[idx]);
      continue;
    }

    if (/^###\s+/.test(line)) {
      if (inList) {
        html.push('</ul>');
        inList = false;
      }
      html.push(`<h3>${formatInline(line.replace(/^###\s+/, ''))}</h3>`);
    } else if (/^##\s+/.test(line)) {
      if (inList) {
        html.push('</ul>');
        inList = false;
      }
      html.push(`<h2>${formatInline(line.replace(/^##\s+/, ''))}</h2>`);
    } else if (/^#\s+/.test(line)) {
      if (inList) {
        html.push('</ul>');
        inList = false;
      }
      html.push(`<h1>${formatInline(line.replace(/^#\s+/, ''))}</h1>`);
    } else if (/^\s*[-*]\s+/.test(line)) {
      if (!inList) {
        html.push('<ul>');
        inList = true;
      }
      html.push(`<li>${formatInline(line.replace(/^\s*[-*]\s+/, ''))}</li>`);
    } else if (line.trim() === '') {
      if (inList) {
        html.push('</ul>');
        inList = false;
      }
    } else {
      if (inList) {
        html.push('</ul>');
        inList = false;
      }
      html.push(`<p>${formatInline(line)}</p>`);
    }
  }

  if (inList) html.push('</ul>');
  return html.join('\n');
}

function formatInline(text) {
  return text
    .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// Bootstrap & Event Wiring
// ============================================================================
function init() {
  // Theme & Accent init
  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || 'dark';
  applyTheme(savedTheme);

  document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'light' ? 'dark' : 'light');
  });

  document.getElementById('accentColorInput')?.addEventListener('input', (e) => {
    applyCustomAccent(e.target.value, true);
  });

  document.getElementById('accentResetBtn')?.addEventListener('click', () => {
    clearCustomAccent(true);
    showToast('Tema monocromático restaurado.');
  });

  // Navigation buttons
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(el.dataset.nav);
    });
  });

  // Initial hash routing
  const hashView = window.location.hash.replace('#', '');
  if (['landing', 'config', 'studio'].includes(hashView)) {
    navigateTo(hashView);
  }

  // Pix copy button
  document.getElementById('copyPixBtn')?.addEventListener('click', async () => {
    const key = document.getElementById('pixKeyValue')?.textContent || '';
    try {
      await navigator.clipboard.writeText(key);
      showToast('Chave Pix copiada.');
    } catch {
      showToast('Não foi possível copiar automaticamente.');
    }
  });

  // Config view controls
  populateBulkProviderSelect();
  renderSlotsConfig();

  document.getElementById('maxRetriesInput')?.addEventListener('change', (e) => {
    state.config.maxRetries = Math.max(0, Math.min(10, Number(e.target.value) || 0));
    e.target.value = String(state.config.maxRetries);
    saveConfig();
  });

  document.getElementById('detectOllamaBtn')?.addEventListener('click', () => {
    handleDetectOllama(false);
  });

  document.getElementById('applyDemoBtn')?.addEventListener('click', () => {
    state.config = createDefaultSystemConfig('demo');
    saveConfig();
    renderSlotsConfig();
    renderDiagramDetail();
    showToast('Todos os 7 slots configurados em Modo Demo Offline.');
  });

  document.getElementById('exportConfigBtn')?.addEventListener('click', handleExportConfig);

  document.getElementById('importConfigInput')?.addEventListener('change', (e) => {
    handleImportConfig(e.target.files?.[0]);
    e.target.value = '';
  });

  document.getElementById('resetConfigBtn')?.addEventListener('click', () => {
    state.config = createDefaultSystemConfig('ollama');
    saveConfig();
    renderSlotsConfig();
    renderDiagramDetail();
    showToast('Configuração padrão restaurada.');
  });

  document.getElementById('bulkApplyBtn')?.addEventListener('click', () => {
    const providerId = document.getElementById('bulkProviderSelect')?.value || 'ollama';
    const apiKey = document.getElementById('bulkApiKeyInput')?.value ?? '';
    const customModel = document.getElementById('bulkModelInput')?.value.trim() || '';
    const preset = getProviderPreset(providerId);

    for (const slot of AGENT_SLOTS) {
      const cfg = state.config.slots[slot.id];
      cfg.provider = providerId;
      cfg.baseUrl = preset.baseUrl;
      if (apiKey) cfg.apiKey = apiKey;
      cfg.model =
        customModel ||
        (providerId === 'huggingface' && slot.suggestedHFModel
          ? slot.suggestedHFModel
          : preset.defaultModel);
    }
    saveConfig();
    renderSlotsConfig();
    renderDiagramDetail();
    showToast(`Provedor ${preset.name} aplicado aos 7 slots.`);
  });

  // Studio controls
  document.querySelectorAll('.chip-btn[data-example]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById('promptInput');
      if (input) {
        input.value = btn.dataset.example;
        input.focus();
      }
    });
  });

  document.getElementById('runPipelineBtn')?.addEventListener('click', handleRunPipeline);
  document.getElementById('cancelPipelineBtn')?.addEventListener('click', () => {
    state.abortController?.abort();
  });

  document.getElementById('toggleRawBtn')?.addEventListener('click', (e) => {
    state.showRawOutput = !state.showRawOutput;
    e.currentTarget.textContent = state.showRawOutput ? 'Ver Formatado' : 'Ver Raw';
    renderOutputViewer();
  });

  document.getElementById('copyActiveOutputBtn')?.addEventListener('click', async () => {
    const content = state.outputs[state.activeOutputTab] || '';
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      showToast('Conteúdo da aba copiado.');
    } catch {
      showToast('Não foi possível acessar a área de transferência.');
    }
  });

  document.getElementById('saveProjectBtn')?.addEventListener('click', () => {
    if (!state.lastResult) return;
    const blob = createProjectZipBlob(state.lastResult);
    downloadBlob(blob, 'astral-ai-project.zip');
    showToast('Projeto exportado (astral-ai-project.zip).');
  });

  // Initial renders
  renderInteractiveDiagram();
  updateStudioConfigSummary();
  renderProgressSteps();
  renderOutputTabs();
  renderOutputViewer();
  renderJudgePanel(null, 0, state.config.maxRetries, []);

  // Silent background check for local Ollama
  handleDetectOllama(true);
}

init();
