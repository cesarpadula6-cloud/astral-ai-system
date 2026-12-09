import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const webDir = resolve(rootDir, 'src/web');
const coreDir = resolve(rootDir, 'src/core');
const distDir = resolve(rootDir, 'dist');

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

// Copy static web frontend and core ES modules into dist/
cpSync(webDir, distDir, { recursive: true });
cpSync(coreDir, resolve(distDir, 'core'), { recursive: true });

// Update core import path for standalone dist/ root (GitHub Pages & Tauri)
const distAppPath = resolve(distDir, 'app.js');
const appSource = readFileSync(distAppPath, 'utf8');
const rewritten = appSource.replace(/from\s+['"]\.\.\/core\/index\.js['"]/g, "from './core/index.js'");
writeFileSync(distAppPath, rewritten, 'utf8');

// Disable Jekyll processing on GitHub Pages
writeFileSync(resolve(distDir, '.nojekyll'), '', 'utf8');

console.log('Built static web bundle into dist/');
