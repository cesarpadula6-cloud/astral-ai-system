# Contributing to Astral AI System

Thank you for your interest in contributing to **Astral AI System**!

## Philosophy

- **Zero heavy dependencies:** Keep `src/core/` and `src/web/` in pure ES Modules, HTML5, and modern CSS3.
- **Monochromatic clarity:** Respect the CSS Variables theme system (`Astral Dark`, `Astral Light`, and `Custom Accent`).
- **OpenAI API compatibility:** All provider integrations must remain compatible with `/v1/chat/completions`.

## Local Development

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/cesarpadula6-cloud/astral-ai-system.git
   cd astral-ai-system
   ```
2. Build the static web bundle:
   ```bash
   node scripts/build-web.mjs
   ```
3. Run the unit tests:
   ```bash
   node --test tests/*.test.mjs
   ```

## Submitting a Pull Request

1. Create a descriptive branch (`feat/new-provider` or `fix/judge-parser`).
2. Keep commits focused and clear.
3. Ensure `node --test tests/*.test.mjs` and `node scripts/build-web.mjs` pass cleanly.
4. Open a Pull Request using the repository template.
