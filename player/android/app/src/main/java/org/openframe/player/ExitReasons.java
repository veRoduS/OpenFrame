package org.openframe.player;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.content.SharedPreferences;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Explains why the previous player process ended, so a screen that "randomly
 * crashed" reports the cause to the server. Only fixed, locally generated text is
 * reported: never exception messages, file paths or system descriptions.
 */
final class ExitReasons {
    /** Report the previous exit for this long after the process starts. */
    static final long REPORT_NANOS = 60L * 60 * 1_000_000_000L;
    private static final String PREFS = "diagnostics";
    private static volatile String note;
    private static final long processStarted = System.nanoTime();

    private ExitReasons() {}

    /** Call once per process before the first sync. */
    static synchronized void capture(Context context) {
        if (note != null) return;
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String crash = prefs.getString("crash", null);
        long crashAt = prefs.getLong("crashAt", 0);
        String found = "";
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            try {
                ActivityManager manager = context.getSystemService(ActivityManager.class);
                List<ApplicationExitInfo> exits = manager == null ? null
                        : manager.getHistoricalProcessExitReasons(context.getPackageName(), 0, 1);
                if (exits != null && !exits.isEmpty()) {
                    ApplicationExitInfo exit = exits.get(0);
                    if (exit.getTimestamp() > prefs.getLong("reportedExitAt", 0) && abnormal(exit.getReason())) {
                        found = describe(exit.getReason(), exit.getTimestamp(),
                                crash != null && Math.abs(exit.getTimestamp() - crashAt) < 60_000 ? crash : null);
                        prefs.edit().putLong("reportedExitAt", exit.getTimestamp()).apply();
                    }
                }
            } catch (RuntimeException ignored) { /* Diagnostics never block playback. */ }
        }
        if (found.isEmpty() && crash != null) found = describe(ApplicationExitInfo.REASON_CRASH, crashAt, crash);
        prefs.edit().remove("crash").remove("crashAt").apply();
        note = found;
    }

    /** Record an uncaught Java exception, then let Android handle it as before. */
    static void installCrashRecorder(Context context) {
        Context app = context.getApplicationContext();
        Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        if (previous instanceof Recorder) return;
        Thread.setDefaultUncaughtExceptionHandler(new Recorder(app, previous));
    }

    /** The note to send while the server has no current error, or null once it has expired. */
    static String currentNote() {
        String value = note;
        if (value == null || value.isEmpty() || System.nanoTime() - processStarted > REPORT_NANOS) return null;
        return value;
    }

    /**
     * Only unexpected stops are reported: the server shows any reported text as a
     * playback error, so updates, force-stops and menu exits stay quiet.
     */
    static boolean abnormal(int reason) {
        switch (reason) {
            case ApplicationExitInfo.REASON_CRASH:
            case ApplicationExitInfo.REASON_CRASH_NATIVE:
            case ApplicationExitInfo.REASON_ANR:
            case ApplicationExitInfo.REASON_LOW_MEMORY:
            case ApplicationExitInfo.REASON_DEPENDENCY_DIED:
            case ApplicationExitInfo.REASON_SIGNALED:
            case ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE:
            case ApplicationExitInfo.REASON_INITIALIZATION_FAILURE:
                return true;
            default:
                return false;
        }
    }

    static String describe(int reason, long timestamp, String crash) {
        String cause;
        switch (reason) {
            case ApplicationExitInfo.REASON_CRASH: cause = "the app crashed"; break;
            case ApplicationExitInfo.REASON_CRASH_NATIVE: cause = "the app crashed in native code"; break;
            case ApplicationExitInfo.REASON_ANR: cause = "Android closed it as not responding"; break;
            case ApplicationExitInfo.REASON_LOW_MEMORY: cause = "Android closed it to free memory"; break;
            case ApplicationExitInfo.REASON_DEPENDENCY_DIED: cause = "Android System WebView or another dependency was updated or stopped"; break;
            case ApplicationExitInfo.REASON_PACKAGE_UPDATED: cause = "the player app was updated"; break;
            case ApplicationExitInfo.REASON_USER_REQUESTED: cause = "it was force-stopped from settings"; break;
            case ApplicationExitInfo.REASON_USER_STOPPED: cause = "the user stopped it"; break;
            case ApplicationExitInfo.REASON_EXIT_SELF: cause = "it was exited from the player menu or closed itself"; break;
            case ApplicationExitInfo.REASON_SIGNALED: cause = "the system stopped it"; break;
            case ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE: cause = "Android stopped it for excessive resource use"; break;
            case ApplicationExitInfo.REASON_INITIALIZATION_FAILURE: cause = "it failed to start"; break;
            case ApplicationExitInfo.REASON_PERMISSION_CHANGE: cause = "a permission changed"; break;
            case ApplicationExitInfo.REASON_FREEZER: cause = "Android froze it in the background"; break;
            default: cause = "an unspecified reason"; break;
        }
        SimpleDateFormat format = new SimpleDateFormat("yyyy-MM-dd HH:mm 'UTC'", Locale.ROOT);
        format.setTimeZone(TimeZone.getTimeZone("UTC"));
        String text = "Player restarted. Last stop " + (timestamp > 0 ? format.format(new Date(timestamp)) : "at an unknown time")
                + ": " + cause + (crash == null ? "" : " (" + crash + ")") + ".";
        return text.length() > 300 ? text.substring(0, 300) : text;
    }

    /** Class names and the first OpenFrame frame only; no exception messages. */
    static String summarize(Throwable error) {
        StringBuilder result = new StringBuilder(error.getClass().getName());
        Throwable cause = error;
        for (int depth = 0; cause != null && depth < 5; depth++, cause = cause.getCause()) {
            for (StackTraceElement frame : cause.getStackTrace()) {
                if (frame.getClassName().startsWith("org.openframe.player.")) {
                    if (cause != error) result.append(" caused by ").append(cause.getClass().getName());
                    return result.append(" at ").append(frame.getClassName().substring("org.openframe.player.".length()))
                            .append('.').append(frame.getMethodName()).append(':').append(frame.getLineNumber()).toString();
                }
            }
        }
        return result.toString();
    }

    private static final class Recorder implements Thread.UncaughtExceptionHandler {
        private final Context context;
        private final Thread.UncaughtExceptionHandler previous;
        Recorder(Context context, Thread.UncaughtExceptionHandler previous) { this.context = context; this.previous = previous; }
        @Override public void uncaughtException(Thread thread, Throwable error) {
            try {
                // commit(), not apply(): the process is about to end.
                context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                        .putString("crash", summarize(error)).putLong("crashAt", System.currentTimeMillis()).commit();
            } catch (Throwable ignored) { /* Never mask the original crash. */ }
            if (previous != null) previous.uncaughtException(thread, error);
        }
    }
}
