package org.openframe.player;

import android.app.ApplicationExitInfo;
import org.junit.Test;
import static org.junit.Assert.*;

public class ExitReasonsTest {
    @Test public void reportsOnlyUnexpectedStops() {
        assertTrue(ExitReasons.abnormal(ApplicationExitInfo.REASON_CRASH));
        assertTrue(ExitReasons.abnormal(ApplicationExitInfo.REASON_LOW_MEMORY));
        assertTrue(ExitReasons.abnormal(ApplicationExitInfo.REASON_DEPENDENCY_DIED));
        assertTrue(ExitReasons.abnormal(ApplicationExitInfo.REASON_ANR));
        assertFalse(ExitReasons.abnormal(ApplicationExitInfo.REASON_PACKAGE_UPDATED));
        assertFalse(ExitReasons.abnormal(ApplicationExitInfo.REASON_USER_REQUESTED));
        assertFalse(ExitReasons.abnormal(ApplicationExitInfo.REASON_EXIT_SELF));
    }

    @Test public void describesTheCauseWithFixedTextWithinTheServerLimit() {
        String text = ExitReasons.describe(ApplicationExitInfo.REASON_DEPENDENCY_DIED, 1767052800000L, null);
        assertEquals("Player restarted. Last stop 2025-12-30 00:00 UTC: Android System WebView or another dependency was updated or stopped.", text);
        String crash = ExitReasons.describe(ApplicationExitInfo.REASON_CRASH, 0, "x".repeat(1000));
        assertTrue(crash.length() <= 300);
        assertTrue(crash.contains("unknown time"));
    }

    @Test public void crashSummaryNamesClassesAndOurFrameButNotMessages() {
        IllegalStateException error = new IllegalStateException("token secret-123");
        error.setStackTrace(new StackTraceElement[]{
                new StackTraceElement("android.view.View", "draw", "View.java", 10),
                new StackTraceElement("org.openframe.player.PlayerActivity", "openPlayer", "PlayerActivity.java", 42)});
        String summary = ExitReasons.summarize(error);
        assertEquals("java.lang.IllegalStateException at PlayerActivity.openPlayer:42", summary);
        assertFalse(summary.contains("secret"));
        RuntimeException wrapped = new RuntimeException("outer", error);
        wrapped.setStackTrace(new StackTraceElement[0]);
        assertEquals("java.lang.RuntimeException caused by java.lang.IllegalStateException at PlayerActivity.openPlayer:42", ExitReasons.summarize(wrapped));
    }
}
