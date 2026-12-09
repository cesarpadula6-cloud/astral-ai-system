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

### Como Publicar Releases Multiplataforma

1. Suba o código para a branch `main` (publica automaticamente o Web App no GitHub Pages):
   ```bash
   git push origin main
   ```
2. Crie e envie uma tag semântica para compilar e publicar automaticamente Linux (`.AppImage`/`.deb`), Windows (`.exe`/`.msi`) e macOS (`.dmg` Apple Silicon & Intel):
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```

---

## Support / Apoie o Projeto

Astral AI System is 100% open-source under the [MIT License](./LICENSE). If it helps your workflow, consider supporting development:

- **GitHub Sponsors:** [github.com/sponsors/cesarpadula6-cloud](https://github.com/sponsors/cesarpadula6-cloud)
- **Ko-fi:** [ko-fi.com](https://ko-fi.com/)
- **Pix:** Available directly in the app's Landing Page support card.