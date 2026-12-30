package org.openframe.player;

/** Pure timing rules for unattended playback recovery, shared with JVM tests. */
final class RecoveryPolicy {
    static final long WINDOW_MS = 10 * 60 * 1000L;
    static final int FAST_ATTEMPTS = 3;
    /** Reload a page that has sent no playback status for this long while visible. */
    static final long SILENT_PAGE_NANOS = 60_000_000_000L;
    static final long WATCHDOG_INTERVAL_MS = 15_000L;

    /** Rebuild a healthy page once a day so WebView memory cannot accumulate for weeks. */
    static final long DAILY_REFRESH_AFTER_MS = 20L * 60 * 60 * 1000;
    static final int DAILY_REFRESH_START_HOUR = 3, DAILY_REFRESH_END_HOUR = 5;

    private RecoveryPolicy() {}

    /** Attempts already used in the current window; a stale or future window counts as none. */
    static int attempts(long now, long windowStart, int stored) {
        long since = now - windowStart;
        return since < 0 || since > WINDOW_MS ? 0 : Math.max(0, stored);
    }

    /**
     * Delay before the next rebuild. The first three attempts in a window back off
     * quickly; after that, wait for the window to end so recovery stays bounded to
     * three attempts per ten minutes but never stops for good.
     */
    static long delayMs(long now, long windowStart, int attempts) {
        if (attempts < FAST_ATTEMPTS) return 5000L * (attempts + 1);
        long remaining = WINDOW_MS - (now - windowStart);
        return Math.max(60_000L, Math.min(WINDOW_MS, remaining + 1000L));
    }

    /**
     * True when the visible page should have reported by now. Baselines are
     * System.nanoTime values; 0 means "never" for the last report.
     */
    static boolean pageSilent(long now, long visibleSince, long lastReport) {
        long baseline = Math.max(visibleSince, lastReport);
        return now - baseline > SILENT_PAGE_NANOS;
    }

    /**
     * True during the quiet hours once the current page has run long enough. The
     * uptime threshold also limits refreshes to one per night: a rebuilt page starts
     * from zero and is not due again until the next night.
     */
    static boolean dailyRefreshDue(long pageUptimeMs, int localHour) {
        return pageUptimeMs >= DAILY_REFRESH_AFTER_MS
                && localHour >= DAILY_REFRESH_START_HOUR && localHour < DAILY_REFRESH_END_HOUR;
    }

    /** Leading major version of a WebView versionName, or -1 when it cannot be read. */
    static int webViewMajor(String versionName) {
        if (versionName == null) return -1;
        int end = 0;
        while (end < versionName.length() && end < 6 && Character.isDigit(versionName.charAt(end))) end++;
        if (end == 0) return -1;
        return Integer.parseInt(versionName.substring(0, end));
    }
}
