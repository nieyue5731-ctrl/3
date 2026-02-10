// PERF_MONITOR bridge
// Extracted from index (92).html, line ~2673

/**
 * Performance Monitor - delegates to PerfMonitor (defined later) to avoid duplication
 */
window.PERF_MONITOR = {
    record(ft) { if (window.PerfMonitor) window.PerfMonitor.frame(performance.now()); },
    getAverageFPS() { return window.PerfMonitor ? window.PerfMonitor.getAverageFPS() : 60; }
};
