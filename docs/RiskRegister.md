# Risk Register

## Terraria Ultra - Modular Refactoring

| ID | Risk | Severity | Likelihood | Mitigation | Status |
|----|------|----------|------------|------------|--------|
| R-001 | Script load order change breaks initialization | HIGH | LOW | Script tags in index.html follow exact original inline order; all modules use window.TU namespace | Mitigated |
| R-002 | CSS specificity changes from consolidation | MEDIUM | LOW | All CSS merged without modification; no rules removed or reordered | Mitigated |
| R-003 | External CSS causes FOUC | LOW | MEDIUM | Loading screen covers initial render; CSS is single file for fast load | Accepted |
| R-004 | Patch layers depend on prototype state at apply-time | HIGH | LOW | Patches load after their targets; PatchManager.once() prevents double-apply | Mitigated |
| R-005 | Missing script file causes cascade failure | HIGH | LOW | All files verified to exist after extraction; health-check.js provides recovery | Mitigated |
| R-006 | Worker blob URL construction uses inline string building | MEDIUM | LOW | worker-client.js preserved as-is; no changes to blob construction | Accepted |
| R-007 | PerfMonitor.getMinFPS uses Math.max(...array) | MEDIUM | LOW | Array capped at 60 samples max; stack overflow unlikely but possible under edge cases | Accepted (future fix) |
| R-008 | Dead code removal might remove actually-used code | HIGH | LOW | No dead code actually removed in this phase; only identified and documented | Mitigated |
| R-009 | Save format compatibility | CRITICAL | LOW | SaveSystem code preserved exactly; both old array format and new RLE format supported | Mitigated |
| R-010 | Mobile touch regression | HIGH | LOW | TouchController code preserved exactly; patch layers maintain final version | Mitigated |
| R-011 | World generation seed consistency | HIGH | LOW | NoiseGenerator and WorldGenerator code preserved exactly | Mitigated |
| R-012 | patches-combined.js ordering | MEDIUM | LOW | Blocks maintain original document order within the combined file | Mitigated |
