# Behavior Changes

## Terraria Ultra - Modular Refactoring

This document lists all intentional behavior changes introduced by the refactoring.

---

### BC-001: Loading Screen Text Language
- **Old behavior**: Chinese text ("初始化魔法引擎...")
- **New behavior**: English text ("Initializing...") in index.html; JS modules still contain Chinese strings
- **Reason**: Accessibility and i18n preparation
- **Impact**: Visual only, no gameplay effect
- **Verification**: Load the game and observe loading screen text

### BC-002: HTML Structure
- **Old behavior**: `<script>` blocks between `</head>` and `<body>` (invalid HTML)
- **New behavior**: All scripts placed inside `<body>` after HTML elements
- **Reason**: HTML5 validity
- **Impact**: None - browsers already handled this gracefully
- **Verification**: W3C HTML validator should report no errors

### BC-003: ARIA Attributes Added
- **Old behavior**: Limited accessibility markup
- **New behavior**: Added `role="dialog"`, `aria-label`, `aria-live`, `role="progressbar"`, `role="application"`, `role="toolbar"`, `aria-keyshortcuts`
- **Reason**: Accessibility compliance
- **Impact**: Screen readers can now navigate the UI
- **Verification**: Use screen reader to verify dialog announcements

### BC-004: CSS Loading
- **Old behavior**: 6 inline `<style>` blocks (render-blocking, immediate)
- **New behavior**: Single external `<link>` stylesheet
- **Reason**: Maintainability, caching, separation of concerns
- **Impact**: Slight FOUC possible on very slow connections (mitigated by loading screen)
- **Verification**: Load game on throttled network; loading screen should appear immediately

---

## No Gameplay Behavior Changes

The following systems are confirmed **unchanged**:
- World generation algorithm and seed behavior
- Player physics (movement, sprint, jump, coyote time)
- Block mining and placement mechanics
- Lighting BFS algorithm
- Water physics simulation
- Save/load format and compatibility
- Crafting recipes
- Inventory management
- Weather system
- Audio synthesis
- Mobile touch controls
- Quality auto-adjustment
- All UI interactions
