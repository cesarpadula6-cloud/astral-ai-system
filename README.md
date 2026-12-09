<p align="center">
  <img src="./assets/banner.svg" alt="Astral AI System Banner" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/cesarpadula6-cloud/astral-ai-system/releases/latest">
    <img src="https://img.shields.io/github/v/release/cesarpadula6-cloud/astral-ai-system?style=flat-square&color=000000&labelColor=1a1a1a" alt="GitHub Release" />
  </a>
  <a href="https://github.com/cesarpadula6-cloud/astral-ai-system/actions/workflows/build-desktop.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/cesarpadula6-cloud/astral-ai-system/build-desktop.yml?label=Desktop%20Build&style=flat-square&color=000000&labelColor=1a1a1a" alt="Desktop Build Status" />
  </a>
  <a href="https://github.com/cesarpadula6-cloud/astral-ai-system/actions/workflows/deploy-web.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/cesarpadula6-cloud/astral-ai-system/deploy-web.yml?label=GitHub%20Pages&style=flat-square&color=000000&labelColor=1a1a1a" alt="GitHub Pages Deploy" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-000000?style=flat-square&labelColor=1a1a1a" alt="License MIT" />
  </a>
  <a href="https://cesarpadula6-cloud.github.io/astral-ai-system/">
    <img src="https://img.shields.io/badge/Web%20App-Live%20Demo-000000?style=flat-square&labelColor=1a1a1a" alt="Web App Live" />
  </a>
  <img src="https://img.shields.io/badge/Platforms-Linux%20%7C%20Windows%20%7C%20macOS-000000?style=flat-square&labelColor=1a1a1a" alt="Platforms" />
</p>

<p align="center">
  <strong><a href="#-english">English</a></strong> &nbsp;·&nbsp; <strong><a href="#-português">Português</a></strong>
</p>

---

## 🇺🇸 English

**Astral AI System** is an open-source, zero-bloat **7-agent sequential AI orchestrator** engineered with pure ES Modules, HTML5, and modern CSS3. It runs both as a **static Web App on GitHub Pages** and as a **lightweight native Desktop App via Tauri** for Linux, Windows, and macOS (Intel & Apple Silicon).

### Key Features

- **7 Configurable BYOK Slots:** Assign a different OpenAI-compatible provider, API key, endpoint, and model to each agent (**Ollama Local**, **Hugging Face**, **Groq**, **OpenRouter**, **Google Gemini**, or any custom `/v1/chat/completions` server).
- **Automated Judge Correction Loop:** If the **Juiz (Judge)** agent returns `REPROVADO` with a list of errors, the pipeline automatically restarts from **Master** injecting the exact error feedback (bounded by configurable `maxRetries = 3`).
- **Auto-Detect Local Ollama Models:** Automatically queries `http://localhost:11434/api/tags` to populate installed local models.
- **Monochromatic Adaptive UI:** Default high-contrast **Astral Dark** (`#000000` / `#ffffff`), instant toggle to **Astral Light**, and a free **Custom Accent** color picker persisted in `localStorage`.
- **One-Click Project Export:** Packages **Work**, **Code**, **Design**, and **Judge** outputs into a clean `.zip` archive directly in the browser or desktop app — zero external dependencies.

### 7-Agent Architecture

```mermaid
flowchart LR
    U[User Prompt] --> G[01. Geral<br/>Prompt Refinement]
    G --> M[02. Master<br/>Tech Plan & Delegation]
    M --> L[03. Learning<br/>Guidelines & Best Practices]
    L --> W[04. Work<br/>Docs & Copywriting]
    W --> C[05. Code<br/>Full Implementation]
    C --> D[06. Design<br/>UI/UX & CSS]
    D --> J{07. Juiz<br/>Quality Audit}
    J -- APROVADO --> OUT[Export Project .zip]
    J -- "REPROVADO + Errors<br/>(retry <= maxRetries)" --> M
```

```text
User Prompt
   │
   ▼
[01 Geral] ──► [02 Master] ──► [03 Learning] ──► [04 Work] ──► [05 Code] ──► [06 Design] ──► [07 Juiz]
                    ▲                                                                             │
                    └──────────────────── REPROVADO + Error List (maxRetries = 3) ────────────────┘
```

### Web App vs Desktop App

| Capability | Web App (GitHub Pages) | Desktop App (Tauri) |
| :--- | :--- | :--- |
| **Installation** | Instant in any modern browser | Native `.AppImage` / `.deb` / `.exe` / `.msi` / `.dmg` |
| **Runtime Footprint** | Pure HTML/CSS/ES Modules (~zero overhead) | Lightweight OS WebView (no Electron bundle) |
| **Privacy & Keys** | 100% client-side `localStorage` | 100% local-first desktop storage |
| **Local Ollama Support** | Yes (`http://localhost:11434` with CORS) | Yes (seamless local desktop networking) |
| **Offline Demo Mode** | Included | Included |
| **Project `.zip` Export** | Built-in pure JS ZIP engine | Built-in pure JS ZIP engine |

### Quick Start

1. **Use Online:** Open [https://cesarpadula6-cloud.github.io/astral-ai-system/](https://cesarpadula6-cloud.github.io/astral-ai-system/)
2. **Download Desktop:** Grab the latest installer from [Releases](https://github.com/cesarpadula6-cloud/astral-ai-system/releases/latest)
3. **Run Locally:**
   ```bash
   node scripts/build-web.mjs
   npx serve dist
   ```
4. **Run Core Tests:**
   ```bash
   node --test tests/*.test.mjs
   ```

---

## 🇧🇷 Português

O **Astral AI System** é um **orquestrador multi-agente open-source com 7 slots sequenciais**, construído em JavaScript puro (ES Modules), HTML5 e CSS3 moderno sem dependências externas pesadas. Funciona tanto como **Web App estático no GitHub Pages** quanto como **App Desktop nativo leve via Tauri** para Linux, Windows e macOS (Intel & Apple Silicon).

### Principais Recursos

- **7 Slots Independentes (BYOK):** Configure provedor, endpoint, API Key e modelo diferentes para cada agente (**Ollama Local**, **Hugging Face**, **Groq**, **OpenRouter**, **Google Gemini** ou qualquer API compatível com `/v1/chat/completions`).
- **Loop de Correção do Juiz:** Caso o agente **Juiz** retorne `REPROVADO` + lista de erros, o motor reinicia automaticamente a partir da **Master** injetando o feedback técnico, respeitando o limite configurável (`maxRetries = 3`).
- **Detecção Automática do Ollama:** Consulta `http://localhost:11434/api/tags` para listar modelos locais instalados.
- **Identidade Visual Monocromática:** Tema padrão **Astral Dark** (`#000000` e `#ffffff` alto contraste), alternância para **Astral Light** e seletor **Custom Accent** salvos no `localStorage`.
- **Salvar Projeto no PC:** Exporta os arquivos de **Work**, **Code**, **Design** e o relatório do **Juiz** em um arquivo `.zip` pronto para uso.

### Como Instalar e Executar

#### Instalar com 1 Comando (Linux, macOS e Windows)

- **Linux / macOS:**
  ```bash
  curl -fsSL https://raw.githubusercontent.com/cesarpadula6-cloud/astral-ai-system/main/install.sh | sh
  ```
- **Windows (PowerShell):**
  ```powershell
  irm https://raw.githubusercontent.com/cesarpadula6-cloud/astral-ai-system/main/install.ps1 | iex
  ```
- **Para executar após instalar (em qualquer sistema):**
  ```bash
  astral-ai
  ```

#### Opção 1 — App Desktop (Linux, Windows e macOS)
1. Acesse a página de [Releases](https://github.com/cesarpadula6-cloud/astral-ai-system/releases/latest) e baixe o instalador do seu sistema:
   - **Linux:** `.AppImage` (marque como executável com `chmod +x Astral*.AppImage` e execute) ou `.deb` (`sudo dpkg -i astral-ai-system*.deb`).
   - **Windows:** `.exe` ou `.msi` (execute o instalador normalmente).
   - **macOS:** `.dmg` (Apple Silicon ou Intel — arraste o app para a pasta **Aplicativos**).

#### Opção 2 — Web App Online
Acesse diretamente pelo navegador em [https://cesarpadula6-cloud.github.io/astral-ai-system/](https://cesarpadula6-cloud.github.io/astral-ai-system/).

#### Opção 3 — Instalar e Rodar Localmente (Código-Fonte)
Pré-requisito: **Node.js 18+** instalado.
```bash
# 1. Clone o repositório
git clone https://github.com/cesarpadula6-cloud/astral-ai-system.git
cd astral-ai-system

# 2. Gere o bundle estático em dist/
node scripts/build-web.mjs

# 3. Sirva a pasta dist/ localmente
npx serve dist
```
Abra o endereço exibido no terminal (ex: `http://localhost:3000`).

#### Opção 4 — Compilar o App Desktop (Tauri) localmente
Pré-requisitos: **Node.js 18+**, **Rust** (`rustup`) e dependências nativas do Tauri no sistema.
```bash
cargo install tauri-cli
cargo tauri dev     # Executa em modo desenvolvimento
cargo tauri build   # Gera o instalador nativo do seu sistema
```