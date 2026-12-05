// Zero-dependency bundler that compiles the modular ES codebase into a single
// self-contained offline HTML file (works via file:// double-click in any browser).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ENTRY = 'js/main.js';
const OUT_FILE = path.join(ROOT, 'cosmic-observatory-standalone.html');

function normId(relPath) {
  return relPath.replace(/\\/g, '/');
}

function resolveImport(fromId, spec) {
  const baseDir = path.posix.dirname(fromId);
  return path.posix.normalize(path.posix.join(baseDir, spec));
}

// Recursively collect all reachable ES modules from ENTRY
const modules = new Map();

function transformModule(id, source) {
  const exportedNames = new Set();
  const deps = [];

  // 1. Transform static ES imports (supports single-line & multi-line named imports)
  let code = source.replace(
    /import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;?/g,
    (_, bindings, spec) => {
      const targetId = resolveImport(id, spec);
      deps.push(targetId);
      const destructured = bindings
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => s.replace(/\s+as\s+/, ': '))
        .join(', ');
      return `const { ${destructured} } = __require(${JSON.stringify(targetId)});`;
    }
  );

  // 2. Transform export const / let / var / function / class declarations
  code = code.replace(
    /^export\s+(const|let|var)\s+([A-Za-z_$][\w$]*)/gm,
    (_, kw, name) => {
      exportedNames.add(name);
      return `${kw} ${name}`;
    }
  );
  code = code.replace(
    /^export\s+(async\s+)?function\s+([A-Za-z_$][\w$]*)/gm,
    (_, asyncKw, name) => {
      exportedNames.add(name);
      return `${asyncKw || ''}function ${name}`;
    }
  );
  code = code.replace(
    /^export\s+class\s+([A-Za-z_$][\w$]*)/gm,
    (_, name) => {
      exportedNames.add(name);
      return `class ${name}`;
    }
  );

  if (exportedNames.size > 0) {
    const assigns = [...exportedNames].map((n) => `exports.${n} = ${n};`).join('\n');
    code += `\n${assigns}\n`;
  }

  return { code, deps };
}

function collect(id) {
  if (modules.has(id)) return;
  const absPath = path.join(ROOT, id);
  const src = fs.readFileSync(absPath, 'utf8');
  const { code, deps } = transformModule(id, src);
  // Reserve slot before recursing to avoid cycles
  modules.set(id, code);
  for (const dep of deps) {
    collect(dep);
  }
}

collect(normId(ENTRY));

// Assemble clean inline bundle runtime
const moduleEntries = [];
for (const [id, code] of modules.entries()) {
  moduleEntries.push(
    `__modules[${JSON.stringify(id)}] = function(exports, __require) {\n${code}\n};`
  );
}

const bundleJs = `(() => {
  'use strict';
  const __modules = Object.create(null);
  const __cache = Object.create(null);
  function __require(id) {
    if (__cache[id]) return __cache[id].exports;
    const fn = __modules[id];
    if (!fn) throw new Error('Missing bundled module: ' + id);
    const mod = (__cache[id] = { exports: {} });
    fn(mod.exports, __require);
    return mod.exports;
  }

${moduleEntries.join('\n\n')}

  __require(${JSON.stringify(normId(ENTRY))});
})();`;

// Escape </script> inside inline script just in case
const safeJs = bundleJs.replace(/<\/script>/gi, '<\\/script>');

const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const styleCss = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');

const standaloneHtml = indexHtml
  .replace(
    /<link\s+rel="stylesheet"\s+href="style\.css"\s*\/?>/i,
    `<style>\n${styleCss}\n  </style>`
  )
  .replace(
    /<script\s+type="module"\s+src="js\/main\.js"\s*><\/script>/i,
    `<script>\n${safeJs}\n  </script>`
  );

fs.writeFileSync(OUT_FILE, standaloneHtml, 'utf8');

// Verify syntax of the generated JS bundle using Node's Function parser
new Function(bundleJs);

const kb = (Buffer.byteLength(standaloneHtml, 'utf8') / 1024).toFixed(1);
console.log(`Built ${OUT_FILE} (${kb} KB, ${modules.size} modules) — JS syntax OK!`);
