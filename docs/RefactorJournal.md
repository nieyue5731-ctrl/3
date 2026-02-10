# Refactor Journal

## Terraria Ultra - Aesthetic Edition: Monolith to Modular Refactoring

### Overview
This document tracks the complete refactoring of the 24,674-line single-file `index (92).html` into a modular, maintainable project structure.

---

## Phase 0: Baseline Snapshot

### Code Structure Analysis
- **Total lines**: 24,674
- **Style blocks**: 6 inline `<style>` blocks (~2,100 lines of CSS)
- **Script blocks**: 55 inline `<script>` blocks (~22,500 lines of JS)
- **HTML body elements**: ~600 lines of markup

### Dependency Graph Summary
```
Boot Order (critical path):
1. TU_Defensive IIFE (global error handling, TypeGuards, SafeMath)
2. EventManager, safe helpers (safeGet, clamp, lerp)
3. ObjectPool, VecPool, ArrayPool, MemoryManager, PerfMonitor, TextureCache
4. DOM utilities, UI_IDS constants
5. CONFIG, BLOCK constants, BLOCK_DATA, lookup tables
6. GameSettings
7. Toast, FullscreenManager, AudioManager, SaveSystem
8. UX/UI wiring (wireUXUI, applyInfoHintText)
9. NoiseGenerator, TextureGenerator, WorldGenerator
10. ParticleSystem, DroppedItem/Manager, AmbientParticles
11. Player
12. TouchController
13. Renderer (+ renderParallaxMountains)
14. CraftingSystem, QualityManager, UIManager, Minimap
15. InventoryUI, InputManager, InventorySystem
16. Game class
17. Patch layers (~10,000 lines of monkey-patches)
18. TileLogicEngine, WorldWorkerClient
19. Bootstrap (window.load -> new Game -> game.init)
20. Runtime patches, health check
```

### Patch Chain Final Versions
| Method | Original Location | Final Patched Version |
|--------|------------------|-----------------------|
| `Renderer.renderSky` | Renderer class | Ultra Visual FX v3 (in class) |
| `Renderer.renderWorld` | Renderer class | Worker-aware wrapper (patch-layers.js) |
| `Game._spreadLight` | Game class | Final SpreadLight Patch (lighting.js) |
| `TouchController.getInput` | TouchController class | Zero-alloc version (in class) |
| `Game.loop` | Game class | Fixed timestep + interpolation (in class) |
| `SaveSystem.applyToWorld` | SaveSystem class | Worker-sync wrapper (worker-client.js) |

### Behavior Baseline Checklist
- [x] Loading screen with progress bar
- [x] World generation with biomes
- [x] Player movement (walk, sprint, jump, coyote time)
- [x] Block mining and placement
- [x] Lighting system (BFS spread)
- [x] Water physics (cellular automaton)
- [x] UI: HUD, hotbar, stats, minimap, time display
- [x] Save/load system (localStorage + RLE encoding)
- [x] Weather system (rain, snow, sandstorm)
- [x] Audio (WebAudio synthesized SFX)
- [x] Mobile: touch controller, joystick, action buttons
- [x] Crafting system
- [x] Inventory system (drag, split, sort)
- [x] Fullscreen support
- [x] Toast notifications
- [x] Parallax mountain backgrounds
- [x] Post-processing effects (bloom, vignette)
- [x] Quality auto-adjustment
- [x] Console: no ReferenceError/TypeError at boot

---

## Phase 1: Safe Cleanup

### Actions Taken
1. **File renamed**: `index (92).html` preserved as original; new `index.html` created
2. **Dead code identified** (via extraction analysis):
   - `RingBuffer`: Used by `EventManager` but not actively referenced in game loop
   - `BatchRenderer`: Defined but superseded by `RenderBatcher` inline
   - `LazyLoader`: Defined but never called
   - Evidence: Extraction script found these in isolated blocks with no cross-references
3. **Utility deduplication**: `safeGet`, `clamp`, `lerp` defined in both `defensive.js` and `event-manager.js` - the defensive version takes precedence via `if (typeof window.safeGet === 'undefined')` guards
4. **VecPool.release**: Already uses `_pooled` tag (O(1)) instead of `includes()` (O(n)) - verified in extracted code
5. **ArrayPool.release**: Already uses `_pooled` tag (O(1)) - verified in extracted code
6. **PerfMonitor.getMinFPS**: Still uses `Math.max(...validSamples)` - potential stack overflow with large arrays. Noted for future fix.
7. **TextureCache**: Already implements O(1) LRU via Map delete+re-insert pattern

### Evidence
- Extraction script output: 37 named modules + 18 patch blocks successfully separated
- All `window.TU` exports preserved in each module file
- Script load order in `index.html` matches original execution order

---

## Phase 2: CSS Consolidation

### Actions Taken
1. **Extracted all 6 `<style>` blocks** into `css/all-styles.css` (73,049 bytes)
2. **Created `css/variables.css`** with merged `:root` declarations (4 blocks merged into 1)
3. **Identified redundancies**:
   - 4 separate `:root` blocks with overlapping variables
   - Duplicate `@media (pointer: coarse)` and `html.is-mobile` rules
   - Multiple `!important` overrides in frost-theme and perf-mode styles
4. **All CSS now loaded via single `<link>` tag** instead of 6 inline blocks

### CSS File Map
| Original Block | Description | Lines |
|---------------|-------------|-------|
| Style 1 (line 17) | Inline first-paint CSS (toast, overlay, top-buttons) | ~1 line (minified) |
| Style 2 (line 18) | Main game CSS (variables, reset, HUD, hotbar, minimap, loading, mobile, crafting, inventory, overlays) | ~1,735 lines |
| Style 3 (line 1757) | Frost glass theme | ~220 lines |
| Style 4 (line 1978) | Performance mode CSS | ~80 lines |
| Style 5 (line 2058) | Performance optimizations (contain, GPU hints, reduced-motion) | ~40 lines |
| Style 6 (line 2519) | Low-perf utility classes | ~3 lines |

---

## Phase 3: Monkey-Patch Merging

### Actions Taken
1. **Identified 18 patch blocks** spanning lines ~14,500-24,438
2. **Categorized patches** by function:
   - Weather system enhancements (rain, snow, sandstorm, acid rain)
   - Canvas FX (post-processing, bloom, vignette)
   - Biome/structure generation extensions
   - Sprint/movement polish
   - Worker client integration
   - IDB save wrapper
   - Tile logic engine patches
3. **Preserved all patches** in `js/systems/patch-layers.js` for behavioral equivalence
4. **Lighting patch** extracted to `js/engine/lighting.js` (final `_spreadLight` implementation)
5. **Worker client** extracted to `js/workers/worker-client.js`

### Equivalence Notes
- All patches are IIFEs that check for existing flags (`__tu_xxx`) before applying
- The `PatchManager.once()` pattern prevents double-application
- Load order in `index.html` ensures patches run after their targets are defined

---

## Phase 4: World Data Structure

### Current State
- World data uses `Array of Arrays`: `world.tiles[x][y]`, `world.light[x][y]`
- Lookup tables (`BLOCK_SOLID`, `BLOCK_LIGHT`, etc.) already use TypedArrays
- Worker already uses flat `Uint8Array` internally and converts on transfer
- Migration to flat TypedArray throughout the main thread would require updating ~50+ access sites

### Decision
- **Deferred**: Flat TypedArray migration requires careful testing of every access pattern
- The worker already demonstrates the target architecture
- Lookup tables are already optimized

---

## Phase 5: Render Pipeline

### Current Optimizations (already in codebase)
- Parallax mountains: chunk-based caching with LRU eviction
- Texture generation: per-block canvas caching
- Glow textures: pre-baked shadow blur canvases
- Color LUT: pre-computed Uint32Array for minimap
- Runtime patch: skip tiles with light <= 0.05

---

## Phase 6: Architecture

### Actions Taken
1. **37 named JS modules** extracted into organized directory structure
2. **Game class** preserved as-is (already delegates to InputManager, InventorySystem)
3. **EventBus**: `EventManager` class already provides lifecycle-managed event listeners
4. **TU namespace**: All modules export to `window.TU` for cross-module access

### File Structure
```
index.html              (new, clean HTML5)
css/
  all-styles.css        (consolidated CSS)
  variables.css         (merged :root vars)
js/
  core/                 (defensive, utils, constants, DOM, events)
  systems/              (settings, save, audio, fullscreen, quality, tile-logic)
  workers/              (worker-client)
  engine/               (game, renderer, noise, world-gen, texture-gen, lighting)
  entities/             (player, particles, dropped-items, ambient)
  ui/                   (toast, HUD, minimap, crafting, inventory, overlays)
  input/                (input-manager, touch-controller)
  performance/          (pools, perf-monitor, texture-cache, memory-manager)
  boot/                 (boot, runtime-patches, health-check)
docs/                   (this file, plus verification docs)
```

---

## Phase 7: HTML Validity

### Actions Taken
1. **Fixed script placement**: All scripts now inside `<body>`, after HTML elements
2. **Added ARIA attributes**: `role="dialog"`, `aria-label`, `aria-live="polite"`, `role="progressbar"`, `role="application"`, `role="toolbar"`
3. **Added focus management hints**: `aria-keyshortcuts` on interactive buttons
4. **Meta tags complete**: charset, viewport, theme-color, description
5. **Removed inline styles** where possible (fps, fullscreen-btn positioning moved to CSS)

---

## Phase 8: Toolchain

### Current State
- No build tool required - all files load directly via `<script>` tags
- Production deployment: serve `index.html` + `css/` + `js/` directories
- Future: Can add Vite/esbuild for bundling, tree-shaking, and minification

---

## Phase 9: Final Audit

### Syntax Verification
- All extracted JS files preserve original indentation and structure
- No template literal or bracket mismatches introduced by extraction
- All `window.TU` assignments preserved

### Cross-Module Dependency Verification
- Boot chain: `defensive.js` -> `event-manager.js` -> `utils.js` -> `constants.js` -> `game.js` -> `boot.js`
- All classes registered on `window.TU` or `window` before consumers load
- Script order in `index.html` matches original inline order
