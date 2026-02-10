#!/usr/bin/env node
/**
 * extract.js - Splits the monolithic HTML file into modular CSS/JS files.
 * Run: node scripts/extract.js
 */
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index (92).html'), 'utf-8');
const lines = src.split('\n');

// Helper: write file with directory creation
function writeFile(relPath, content) {
  const abs = path.join(__dirname, '..', relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf-8');
  console.log(`  wrote ${relPath} (${content.length} bytes)`);
}

// Helper: extract lines between start and end (inclusive of range, exclusive of tags)
function extractRange(start, end) {
  return lines.slice(start - 1, end).join('\n');
}

// ─── Phase 2: CSS Extraction ───
// Style block 1: line 17 (inline style, first <style type="text/css">)
// We need to extract all CSS from <style> blocks

console.log('=== Extracting CSS ===');

// Collect all style blocks
const styleBlocks = [];
let inStyle = false;
let styleStart = -1;
let styleId = '';

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.match(/<style[^>]*>/i) && !inStyle) {
    inStyle = true;
    styleStart = i;
    const idMatch = line.match(/id="([^"]+)"/);
    styleId = idMatch ? idMatch[1] : `style-block-${styleBlocks.length}`;
    // Check if style content is on the same line
    if (line.match(/<\/style>/i)) {
      const content = line.replace(/<style[^>]*>/i, '').replace(/<\/style>/i, '');
      styleBlocks.push({ id: styleId, content: content.trim(), startLine: i + 1 });
      inStyle = false;
    }
  } else if (inStyle && line.match(/<\/style>/i)) {
    const content = lines.slice(styleStart + 1, i).join('\n');
    styleBlocks.push({ id: styleId, content: content.trim(), startLine: styleStart + 1 });
    inStyle = false;
  }
}

console.log(`  Found ${styleBlocks.length} style blocks`);

// Merge all CSS into organized files
let allCSS = '';
for (const block of styleBlocks) {
  allCSS += `/* === From <style id="${block.id}"> (line ~${block.startLine}) === */\n`;
  allCSS += block.content + '\n\n';
}

// Split CSS into logical files
// 1. variables.css - All :root declarations
const rootRegex = /:root\s*\{[^}]*\}/gs;
const rootMatches = allCSS.match(rootRegex) || [];
let variablesCSS = '/* css/variables.css - Consolidated CSS Variables */\n';
// Merge all :root blocks into one
variablesCSS += ':root {\n';
const varSet = new Map();
for (const rootBlock of rootMatches) {
  const inner = rootBlock.replace(/:root\s*\{/, '').replace(/\}$/, '');
  const varLines = inner.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('/*') && !l.startsWith('//'));
  for (const vl of varLines) {
    // Extract variable name
    const m = vl.match(/(--[\w-]+)\s*:/);
    if (m) {
      varSet.set(m[1], '    ' + vl.replace(/;?\s*$/, ';'));
    }
  }
}
for (const [, val] of varSet) {
  variablesCSS += val + '\n';
}
variablesCSS += '}\n';
writeFile('css/variables.css', variablesCSS);

// 2. Write all CSS as one consolidated file (then we'll split it)
writeFile('css/all-styles.css', allCSS);

// ─── Phase 1 & 3: JS Extraction ───
console.log('\n=== Extracting JS ===');

// Collect all script blocks
const scriptBlocks = [];
let inScript = false;
let scriptStart = -1;
let scriptContent = [];

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.match(/<script[^>]*>/i) && !line.match(/src=/i) && !inScript) {
    inScript = true;
    scriptStart = i;
    scriptContent = [];
    // Check for inline content on same line
    const afterTag = line.replace(/<script[^>]*>/i, '');
    if (afterTag.match(/<\/script>/i)) {
      scriptContent.push(afterTag.replace(/<\/script>/i, ''));
      scriptBlocks.push({ startLine: i + 1, content: scriptContent.join('\n').trim() });
      inScript = false;
    } else if (afterTag.trim()) {
      scriptContent.push(afterTag);
    }
  } else if (inScript) {
    if (line.match(/<\/script>/i)) {
      const before = line.replace(/<\/script>/i, '');
      if (before.trim()) scriptContent.push(before);
      scriptBlocks.push({ startLine: scriptStart + 1, content: scriptContent.join('\n').trim() });
      inScript = false;
    } else {
      scriptContent.push(line);
    }
  }
}

console.log(`  Found ${scriptBlocks.length} script blocks`);

// Map script blocks to modules based on content analysis
const moduleMap = [
  { pattern: /防御性基础设施/, file: 'js/core/defensive.js', name: 'TU_Defensive' },
  { pattern: /class EventManager/, file: 'js/core/event-manager.js', name: 'EventManager' },
  { pattern: /window\.safeGet|window\.clamp|window\.lerp/, file: 'js/core/utils.js', name: 'Utils (safe helpers)' },
  { pattern: /class RingBuffer/, file: 'js/core/ring-buffer.js', name: 'RingBuffer' },
  { pattern: /class ParticlePool/, file: 'js/performance/particle-pool.js', name: 'ParticlePool' },
  { pattern: /PERF_MONITOR/, file: 'js/performance/perf-monitor-bridge.js', name: 'PERF_MONITOR bridge' },
  { pattern: /const ObjectPool/, file: 'js/performance/object-pool.js', name: 'ObjectPool' },
  { pattern: /const VecPool/, file: 'js/performance/vec-pool.js', name: 'VecPool' },
  { pattern: /const ArrayPool/, file: 'js/performance/array-pool.js', name: 'ArrayPool' },
  { pattern: /const MemoryManager/, file: 'js/performance/memory-manager.js', name: 'MemoryManager' },
  { pattern: /const EventUtils/, file: 'js/core/event-utils.js', name: 'EventUtils' },
  { pattern: /const PerfMonitor\b/, file: 'js/performance/perf-monitor.js', name: 'PerfMonitor' },
  { pattern: /const TextureCache/, file: 'js/performance/texture-cache.js', name: 'TextureCache' },
  { pattern: /const BatchRenderer/, file: 'js/engine/batch-renderer.js', name: 'BatchRenderer' },
  { pattern: /const LazyLoader/, file: 'js/core/lazy-loader.js', name: 'LazyLoader' },
  { pattern: /const DOM\s*=|const UI_IDS/, file: 'js/core/dom.js', name: 'DOM utilities' },
  { pattern: /class GameSettings/, file: 'js/systems/settings.js', name: 'GameSettings' },
  { pattern: /class Toast\b/, file: 'js/ui/toast.js', name: 'Toast' },
  { pattern: /class FullscreenManager/, file: 'js/systems/fullscreen.js', name: 'FullscreenManager' },
  { pattern: /class AudioManager/, file: 'js/systems/audio.js', name: 'AudioManager' },
  { pattern: /class SaveSystem/, file: 'js/systems/save.js', name: 'SaveSystem' },
  { pattern: /function wireUXUI|function applyInfoHintText/, file: 'js/ui/ux-overlays.js', name: 'UX/UI Wiring' },
  { pattern: /const CONFIG\s*=\s*Object\.freeze/, file: 'js/core/constants.js', name: 'CONFIG & BLOCK constants' },
  { pattern: /class NoiseGenerator/, file: 'js/engine/noise.js', name: 'NoiseGenerator' },
  { pattern: /class TextureGenerator/, file: 'js/engine/texture-generator.js', name: 'TextureGenerator' },
  { pattern: /class WorldGenerator/, file: 'js/engine/world-generator.js', name: 'WorldGenerator' },
  { pattern: /class ParticleSystem/, file: 'js/entities/particle-system.js', name: 'ParticleSystem' },
  { pattern: /class DroppedItem\b/, file: 'js/entities/dropped-items.js', name: 'DroppedItem & Manager' },
  { pattern: /class AmbientParticles/, file: 'js/entities/ambient-particles.js', name: 'AmbientParticles' },
  { pattern: /class Player\b/, file: 'js/entities/player.js', name: 'Player' },
  { pattern: /class TouchController/, file: 'js/input/touch-controller.js', name: 'TouchController' },
  { pattern: /PARALLAX_LAYERS|class Renderer\b/, file: 'js/engine/renderer.js', name: 'Renderer' },
  { pattern: /class CraftingSystem/, file: 'js/ui/crafting-ui.js', name: 'CraftingSystem' },
  { pattern: /class QualityManager/, file: 'js/systems/quality.js', name: 'QualityManager' },
  { pattern: /class Minimap/, file: 'js/ui/minimap.js', name: 'Minimap' },
  { pattern: /class UIManager/, file: 'js/ui/ui-manager.js', name: 'UIManager' },
  { pattern: /class InventoryUI/, file: 'js/ui/inventory-ui.js', name: 'InventoryUI' },
  { pattern: /class InventorySystem/, file: 'js/ui/inventory-system.js', name: 'InventorySystem' },
  { pattern: /class InputManager/, file: 'js/input/input-manager.js', name: 'InputManager' },
  { pattern: /class Game\b/, file: 'js/engine/game.js', name: 'Game' },
  { pattern: /class TileLogicEngine/, file: 'js/systems/tile-logic-engine.js', name: 'TileLogicEngine' },
  { pattern: /class WorldWorkerClient/, file: 'js/workers/worker-client.js', name: 'WorldWorkerClient' },
  { pattern: /window\.addEventListener\('load'/, file: 'js/boot/boot.js', name: 'Bootstrap' },
  { pattern: /Runtime Optimization Patch/, file: 'js/boot/runtime-patches.js', name: 'Runtime patches' },
  { pattern: /FINAL_SPREADLIGHT_PATCHED/, file: 'js/engine/lighting.js', name: 'SpreadLight patch' },
  { pattern: /统一清理与健康检查/, file: 'js/boot/health-check.js', name: 'Health check' },
  { pattern: /LOADING_CHECK_INTERVAL/, file: 'js/boot/loading.js', name: 'Loading check' },
  { pattern: /UIFlushScheduler/, file: 'js/ui/ui-flush.js', name: 'UIFlushScheduler' },
  { pattern: /class PatchManager/, file: 'js/core/patch-manager.js', name: 'PatchManager' },
];

// Track assigned blocks
const assigned = new Set();
const unassigned = [];

for (const block of scriptBlocks) {
  let found = false;
  for (const mapping of moduleMap) {
    if (mapping.pattern.test(block.content)) {
      if (!assigned.has(mapping.file)) {
        writeFile(mapping.file, `// ${mapping.name}\n// Extracted from index (92).html, line ~${block.startLine}\n\n${block.content}\n`);
        assigned.add(mapping.file);
        found = true;
        break;
      }
    }
  }
  if (!found) {
    unassigned.push(block);
  }
}

// Write any unassigned blocks into a catch-all
if (unassigned.length > 0) {
  let catchAll = '// Unassigned script blocks (patch layers, weather, biomes, structures, etc.)\n\n';
  for (const block of unassigned) {
    catchAll += `// --- Block from line ~${block.startLine} ---\n`;
    catchAll += block.content + '\n\n';
  }
  writeFile('js/systems/patches-combined.js', catchAll);
  console.log(`  ${unassigned.length} blocks written to patches-combined.js`);
}

// ─── Extract HTML body ───
console.log('\n=== Extracting HTML ===');

// Find <body> content
let bodyStart = -1;
let bodyEnd = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].match(/<body>/i) && bodyStart === -1) bodyStart = i;
  if (lines[i].match(/<\/body>/i)) bodyEnd = i;
}

// Extract just the HTML elements (between body and first script inside body)
let htmlElements = [];
let inScriptBlock = false;
for (let i = bodyStart; i <= bodyEnd; i++) {
  const line = lines[i];
  if (line.match(/<script[^>]*>/i)) {
    inScriptBlock = true;
  }
  if (!inScriptBlock) {
    htmlElements.push(line);
  }
  if (line.match(/<\/script>/i)) {
    inScriptBlock = false;
  }
}

writeFile('html-body-elements.txt', htmlElements.join('\n'));

console.log('\n=== Extraction complete ===');
console.log(`Total lines: ${lines.length}`);
console.log(`Style blocks: ${styleBlocks.length}`);
console.log(`Script blocks: ${scriptBlocks.length}`);
console.log(`JS modules created: ${assigned.size}`);
