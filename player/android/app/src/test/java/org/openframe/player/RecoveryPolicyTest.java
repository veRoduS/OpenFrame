package org.openframe.player;

import org.junit.Test;
import static org.junit.Assert.*;

public class RecoveryPolicyTest {
    private static final long NOW = 50_000_000L;

    @Test public void attemptsResetOutsideTheWindow() {
        assertEquals(2, RecoveryPolicy.attempts(NOW, NOW - 1000, 2));
        assertEquals(0, RecoveryPolicy.attempts(NOW, NOW - RecoveryPolicy.WINDOW_MS - 1, 3));
        assertEquals(0, RecoveryPolicy.attempts(NOW, NOW + 1000, 3)); // Clock moved backwards.
        assertEquals(0, RecoveryPolicy.attempts(NOW, NOW, -4));
    }

    @Test public void fastAttemptsBackOffThenWaitForTheWindowWithoutGivingUp() {
        assertEquals(5000, RecoveryPolicy.delayMs(NOW, NOW, 0));
        assertEquals(10000, RecoveryPolicy.delayMs(NOW, NOW, 1));
        assertEquals(15000, RecoveryPolicy.delayMs(NOW, NOW, 2));
        long start = NOW - 2 * 60_000L;
        long wait = RecoveryPolicy.delayMs(NOW, start, 3);
        // Retry lands just after the window ends, so the next attempt counts as a fresh window.
        assertTrue(wait > RecoveryPolicy.WINDOW_MS - 2 * 60_000L);
        assertEquals(0, RecoveryPolicy.attempts(NOW + wait, start, 3));
        assertEquals(60_000L, RecoveryPolicy.delayMs(NOW, NOW - RecoveryPolicy.WINDOW_MS, 3));
        assertTrue(RecoveryPolicy.delayMs(NOW, NOW + 5000, 3) <= RecoveryPolicy.WINDOW_MS);
    }

    @Test public void silentPageUsesTheLatestOfVisibilityAndLastReport() {
        long limit = RecoveryPolicy.SILENT_PAGE_NANOS;
        assertFalse(RecoveryPolicy.pageSilent(limit, 0, 0));
        assertTrue(RecoveryPolicy.pageSilent(limit + 1, 0, 0));
        assertFalse(RecoveryPolicy.pageSilent(limit + 10, 0, 20));
        // A resume restarts the clock even if the last report is old.
        assertFalse(RecoveryPolicy.pageSilent(limit * 3, limit * 2 + 5, 1));
    }

    @Test public void webViewMajorToleratesUnusualVersionNames() {
        assertEquals(131, RecoveryPolicy.webViewMajor("131.0.6778.135"));
        assertEquals(99, RecoveryPolicy.webViewMajor("99"));
        assertEquals(120, RecoveryPolicy.webViewMajor("120-beta"));
        assertEquals(-1, RecoveryPolicy.webViewMajor("dev"));
        assertEquals(-1, RecoveryPolicy.webViewMajor(""));
        assertEquals(-1, RecoveryPolicy.webViewMajor(null));
    }

    @Test public void dailyRefreshRunsOnlyInQuietHoursAfterALongRun() {
        long day = RecoveryPolicy.DAILY_REFRESH_AFTER_MS;
        assertTrue(RecoveryPolicy.dailyRefreshDue(day, 3));
        assertTrue(RecoveryPolicy.dailyRefreshDue(day * 3, 4));
        assertFalse(RecoveryPolicy.dailyRefreshDue(day, 5));
        assertFalse(RecoveryPolicy.dailyRefreshDue(day, 2));
        assertFalse(RecoveryPolicy.dailyRefreshDue(day - 1, 3));
        // A page rebuilt at 03:00 is not due again during the same quiet hours.
        assertFalse(RecoveryPolicy.dailyRefreshDue(2 * 60 * 60 * 1000L, 4));
    }
}
