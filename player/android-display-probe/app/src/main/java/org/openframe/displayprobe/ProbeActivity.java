package org.openframe.displayprobe;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.pm.PackageInfo;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Shader;
import android.media.MediaCodecInfo;
import android.media.MediaCodecList;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.util.Log;
import android.util.TypedValue;
import android.view.Display;
import android.view.Gravity;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.VideoSize;
import androidx.media3.exoplayer.DecoderCounters;
import androidx.media3.exoplayer.DecoderReuseEvaluation;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.analytics.AnalyticsListener;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Answers one question on a real TV box: which parts of the screen can reach true 4K.
 * Every test draws 1-pixel stripes beside 2-pixel stripes. On a true 4K path the
 * 1-pixel stripes look like fine lines up close; on an upscaled path they turn into
 * flat grey or a shimmering moire while the 2-pixel stripes stay visible.
 */
public class ProbeActivity extends Activity {
    private static final String TAG = "OpenFrameProbe";
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Map<String, String> results = new LinkedHashMap<>();
    private LinearLayout menu;
    private TextView report;
    private Runnable cleanup;
    private int requestedModeId;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        showMenu();
    }

    @Override public void onBackPressed() {
        if (cleanup == null) {
            super.onBackPressed();
            return;
        }
        showMenu();
    }

    @Override protected void onStop() {
        super.onStop();
        runCleanup();
    }

    private void runCleanup() {
        if (cleanup != null) {
            Runnable r = cleanup;
            cleanup = null;
            r.run();
        }
    }

    // ---------- Menu and report ----------

    private void showMenu() {
        runCleanup();
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.HORIZONTAL);
        root.setBackgroundColor(Color.rgb(18, 24, 22));
        int pad = dp(24);
        root.setPadding(pad, pad, pad, pad);

        menu = new LinearLayout(this);
        menu.setOrientation(LinearLayout.VERTICAL);
        ScrollView menuScroll = new ScrollView(this);
        menuScroll.addView(menu);
        root.addView(menuScroll, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1));

        TextView title = label("OpenFrame 4K probe", 22);
        menu.addView(title);
        menu.addView(label("Run each test, then press Back. Take a photo of the report when done.", 14));
        Button first = button("1. App window pattern", this::showWindowPattern);
        menu.addView(first);
        menu.addView(button("2. 4K surface pattern", this::showSurfacePattern));
        menu.addView(button("3. Native 4K video (H.264)", () -> showNativeVideo("test-h264.mp4", "Native H.264")));
        menu.addView(button("4. Native 4K video (HEVC)", () -> showNativeVideo("test-hevc.mp4", "Native HEVC")));
        menu.addView(button("5. Web page pattern", () -> showWebView(false)));
        menu.addView(button("6. Web page 4K video", () -> showWebView(true)));
        menu.addView(button("Ask the TV box for a 4K display mode", this::requestFourKMode));

        report = label("", 13);
        report.setTypeface(android.graphics.Typeface.MONOSPACE);
        report.setTextIsSelectable(false);
        ScrollView reportScroll = new ScrollView(this);
        reportScroll.setFocusable(true);
        reportScroll.addView(report);
        LinearLayout.LayoutParams reportParams = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 2);
        reportParams.leftMargin = pad;
        root.addView(reportScroll, reportParams);

        setContentView(root);
        first.requestFocus();
        // Window size is only known after layout.
        root.post(this::refreshReport);
    }

    private void refreshReport() {
        if (report == null) return;
        String text = buildReport();
        report.setText(text);
        for (String line : text.split("\n")) Log.i(TAG, line);
    }

    private String buildReport() {
        StringBuilder b = new StringBuilder();
        b.append("Device: ").append(Build.MANUFACTURER).append(' ').append(Build.MODEL)
                .append(" (").append(Build.DEVICE).append(")\n");
        b.append("Android ").append(Build.VERSION.RELEASE).append(", API ").append(Build.VERSION.SDK_INT).append('\n');
        UiModeManager ui = getSystemService(UiModeManager.class);
        b.append("TV mode: ").append(ui != null && ui.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION).append('\n');

        Display display = getWindowManager().getDefaultDisplay();
        Display.Mode mode = display.getMode();
        b.append("\n== Display ==\n");
        b.append("Current mode: ").append(modeText(mode)).append('\n');
        b.append("Supported modes:\n");
        for (Display.Mode m : display.getSupportedModes()) b.append("  ").append(modeText(m)).append('\n');
        if (requestedModeId != 0) b.append("Requested mode id: ").append(requestedModeId).append('\n');
        Display.HdrCapabilities hdr = display.getHdrCapabilities();
        b.append("HDR types: ").append(hdr == null ? "none" : java.util.Arrays.toString(hdr.getSupportedHdrTypes())).append('\n');

        DisplayMetrics metrics = getResources().getDisplayMetrics();
        int windowW = getWindow().getDecorView().getWidth(), windowH = getWindow().getDecorView().getHeight();
        b.append("\n== App drawing size ==\n");
        b.append("Display metrics: ").append(metrics.widthPixels).append('x').append(metrics.heightPixels)
                .append(", density ").append(metrics.densityDpi).append(" dpi (x").append(metrics.density).append(")\n");
        if (Build.VERSION.SDK_INT >= 30) {
            Rect bounds = getWindowManager().getCurrentWindowMetrics().getBounds();
            b.append("Window metrics: ").append(bounds.width()).append('x').append(bounds.height()).append('\n');
        }
        b.append("Window view: ").append(windowW).append('x').append(windowH).append('\n');
        int physicalW = Math.max(mode.getPhysicalWidth(), mode.getPhysicalHeight());
        int appW = Math.max(windowW, windowH);
        if (appW > 0) {
            if (physicalW >= 3840 && appW >= 3840) b.append("=> App draws at full 4K.\n");
            else if (physicalW >= 3840) b.append("=> TV is in 4K, but the app draws at ").append(appW).append(" wide and is upscaled.\n");
            else b.append("=> The TV box outputs ").append(physicalW).append(" wide, not 4K.\n");
        }

        b.append("\n== Video decoders ==\n");
        decoders(b, "video/avc", "H.264");
        decoders(b, "video/hevc", "HEVC");

        PackageInfo webView = WebView.getCurrentWebViewPackage();
        b.append("\n== WebView ==\n");
        b.append(webView == null ? "unknown" : webView.packageName + " " + webView.versionName).append('\n');

        b.append("\n== Test results ==\n");
        if (results.isEmpty()) b.append("No tests run yet.\n");
        for (Map.Entry<String, String> e : results.entrySet())
            b.append(e.getKey()).append(": ").append(e.getValue()).append('\n');
        return b.toString();
    }

    private static String modeText(Display.Mode m) {
        return String.format(Locale.US, "%dx%d @ %.2f Hz (id %d)", m.getPhysicalWidth(), m.getPhysicalHeight(), m.getRefreshRate(), m.getModeId());
    }

    private static void decoders(StringBuilder b, String mime, String label) {
        boolean any = false;
        for (MediaCodecInfo info : new MediaCodecList(MediaCodecList.REGULAR_CODECS).getCodecInfos()) {
            if (info.isEncoder()) continue;
            boolean supports = false;
            for (String type : info.getSupportedTypes()) if (type.equalsIgnoreCase(mime)) supports = true;
            if (!supports) continue;
            any = true;
            MediaCodecInfo.VideoCapabilities video;
            try {
                video = info.getCapabilitiesForType(mime).getVideoCapabilities();
            } catch (RuntimeException e) {
                b.append(label).append(' ').append(info.getName()).append(": capabilities unreadable\n");
                continue;
            }
            String hw = Build.VERSION.SDK_INT >= 29 ? (info.isHardwareAccelerated() ? "hardware" : "software") : "?";
            boolean k30 = video != null && video.areSizeAndRateSupported(3840, 2160, 30);
            boolean k60 = video != null && video.areSizeAndRateSupported(3840, 2160, 60);
            b.append(label).append(' ').append(info.getName()).append(" [").append(hw).append("] 4K30 ")
                    .append(k30 ? "yes" : "no").append(", 4K60 ").append(k60 ? "yes" : "no");
            if (video != null) b.append(", max ").append(video.getSupportedWidths().getUpper()).append('x').append(video.getSupportedHeights().getUpper());
            b.append('\n');
        }
        if (!any) b.append(label).append(": no decoder\n");
    }

    private void requestFourKMode() {
        Display display = getWindowManager().getDefaultDisplay();
        Display.Mode current = display.getMode(), best = null;
        for (Display.Mode m : display.getSupportedModes()) {
            if (Math.max(m.getPhysicalWidth(), m.getPhysicalHeight()) < 3840) continue;
            if (best == null || Math.abs(m.getRefreshRate() - current.getRefreshRate()) < Math.abs(best.getRefreshRate() - current.getRefreshRate()))
                best = m;
        }
        if (best == null) {
            results.put("4K mode request", "no 4K mode offered by the TV box");
            refreshReport();
            return;
        }
        requestedModeId = best.getModeId();
        WindowManager.LayoutParams attrs = getWindow().getAttributes();
        attrs.preferredDisplayModeId = requestedModeId;
        getWindow().setAttributes(attrs);
        results.put("4K mode request", "asked for " + modeText(best) + "; check the new sizes above, then rerun tests 1 and 5");
        // Mode switches take a few seconds and may blank the TV briefly.
        handler.postDelayed(this::refreshReport, 4000);
        refreshReport();
    }

    // ---------- Stripe patterns ----------

    private static Paint stripes(int period, boolean vertical) {
        Bitmap tile = vertical ? Bitmap.createBitmap(period * 2, 1, Bitmap.Config.ARGB_8888)
                : Bitmap.createBitmap(1, period * 2, Bitmap.Config.ARGB_8888);
        for (int i = 0; i < period * 2; i++) {
            int color = i < period ? Color.WHITE : Color.BLACK;
            if (vertical) tile.setPixel(i, 0, color); else tile.setPixel(0, i, color);
        }
        Paint paint = new Paint();
        paint.setAntiAlias(false);
        paint.setFilterBitmap(false);
        paint.setShader(new BitmapShader(tile, Shader.TileMode.REPEAT, Shader.TileMode.REPEAT));
        return paint;
    }

    /** Draws the same four-panel pattern at whatever size the canvas really is. */
    static void drawPattern(Canvas c, String title) {
        int w = c.getWidth(), h = c.getHeight();
        c.drawColor(Color.rgb(128, 128, 128));
        c.drawRect(0, 0, w / 2f, h / 2f, stripes(1, true));
        c.drawRect(w / 2f, 0, w, h / 2f, stripes(2, true));
        c.drawRect(0, h / 2f, w / 2f, h, stripes(1, false));
        c.drawRect(w / 2f, h / 2f, w, h, stripes(2, false));
        Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
        text.setTextSize(h / 30f);
        Paint box = new Paint();
        box.setColor(Color.argb(220, 0, 0, 0));
        String[] labels = {"1 px lines", "2 px lines", "1 px lines", "2 px lines"};
        float[][] at = {{w * .25f, h * .25f}, {w * .75f, h * .25f}, {w * .25f, h * .75f}, {w * .75f, h * .75f}};
        for (int i = 0; i < 4; i++) label(c, labels[i], at[i][0], at[i][1], text, box);
        text.setTextSize(h / 24f);
        label(c, title + " — buffer " + w + "x" + h, w / 2f, h / 2f, text, box);
    }

    private static void label(Canvas c, String s, float cx, float cy, Paint text, Paint box) {
        float tw = text.measureText(s), th = text.getTextSize();
        c.drawRect(cx - tw / 2 - th / 2, cy - th, cx + tw / 2 + th / 2, cy + th / 2, box);
        text.setColor(Color.WHITE);
        c.drawText(s, cx - tw / 2, cy, text);
    }

    private void showWindowPattern() {
        View view = new View(this) {
            @Override protected void onDraw(Canvas canvas) {
                drawPattern(canvas, "App window");
            }
        };
        setTest(view, () -> {});
        view.post(() -> results.put("1 App window pattern", "drawn at " + view.getWidth() + "x" + view.getHeight()));
    }

    private void showSurfacePattern() {
        SurfaceView surface = new SurfaceView(this);
        // A fixed 4K buffer: the compositor scales it to the screen. If that path is 1080p,
        // the 1 px panels lose their lines even though the buffer itself is 4K.
        surface.getHolder().setFixedSize(3840, 2160);
        surface.getHolder().addCallback(new SurfaceHolder.Callback() {
            @Override public void surfaceCreated(SurfaceHolder holder) {}
            @Override public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {
                Canvas canvas = holder.lockHardwareCanvas();
                try {
                    drawPattern(canvas, "4K surface");
                    results.put("2 4K surface pattern", "buffer " + canvas.getWidth() + "x" + canvas.getHeight() + " shown in a " + surface.getWidth() + "x" + surface.getHeight() + " view");
                } finally {
                    holder.unlockCanvasAndPost(canvas);
                }
            }
            @Override public void surfaceDestroyed(SurfaceHolder holder) {}
        });
        setTest(surface, () -> {});
    }

    // ---------- Native video ----------

    private void showNativeVideo(String asset, String name) {
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.BLACK);
        SurfaceView surface = new SurfaceView(this);
        frame.addView(surface, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        TextView overlay = label("Starting…", 16);
        overlay.setBackgroundColor(Color.argb(200, 0, 0, 0));
        overlay.setPadding(dp(12), dp(8), dp(12), dp(8));
        FrameLayout.LayoutParams overlayParams = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.START);
        overlayParams.setMargins(dp(16), dp(16), dp(16), dp(16));
        frame.addView(overlay, overlayParams);

        ExoPlayer player = new ExoPlayer.Builder(this).build();
        String[] decoder = {"?"}, format = {"?"}, size = {"?"}, error = {null};
        player.addAnalyticsListener(new AnalyticsListener() {
            @Override public void onVideoDecoderInitialized(EventTime t, String decoderName, long initializedTimestampMs, long initializationDurationMs) {
                decoder[0] = decoderName;
            }
            @Override public void onVideoInputFormatChanged(EventTime t, Format f, DecoderReuseEvaluation reuse) {
                format[0] = f.width + "x" + f.height + " " + f.codecs;
            }
            @Override public void onVideoSizeChanged(EventTime t, VideoSize videoSize) {
                size[0] = videoSize.width + "x" + videoSize.height;
            }
        });
        player.addListener(new Player.Listener() {
            @Override public void onPlayerError(PlaybackException e) {
                error[0] = e.getErrorCodeName() + ": " + e.getMessage();
            }
        });
        player.setVideoSurfaceView(surface);
        player.setMediaItem(MediaItem.fromUri(Uri.parse("asset:///" + asset)));
        player.setRepeatMode(Player.REPEAT_MODE_ONE);
        player.prepare();
        player.play();
        long started = System.currentTimeMillis();

        Runnable[] tick = new Runnable[1];
        tick[0] = () -> {
            String line = line(player, decoder[0], format[0], size[0], error[0], started);
            overlay.setText(name + "\n" + line);
            results.put(name, line);
            handler.postDelayed(tick[0], 1000);
        };
        handler.postDelayed(tick[0], 1000);
        setTest(frame, () -> {
            handler.removeCallbacks(tick[0]);
            results.put(name, line(player, decoder[0], format[0], size[0], error[0], started));
            player.release();
        });
    }

    private static String line(ExoPlayer player, String decoder, String format, String size, String error, long started) {
        if (error != null) return "ERROR " + error;
        DecoderCounters counters = player.getVideoDecoderCounters();
        String frames = "no frames yet";
        if (counters != null) {
            counters.ensureUpdated();
            frames = counters.renderedOutputBufferCount + " shown, " + counters.droppedBufferCount + " dropped";
        }
        long seconds = (System.currentTimeMillis() - started) / 1000;
        return "decoder " + decoder + ", input " + format + ", output " + size + ", " + frames + " in " + seconds + " s";
    }

    // ---------- WebView ----------

    private void showWebView(boolean video) {
        WebView web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);
        String name = video ? "6 Web page 4K video" : "5 Web page pattern";
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public void report(String text) {
                handler.post(() -> results.put(name, text));
            }
        }, "Probe");
        web.loadUrl("file:///android_asset/webview.html" + (video ? "?video=1" : ""));
        setTest(web, () -> {
            web.stopLoading();
            web.loadUrl("about:blank");
            web.destroy();
        });
    }

    // ---------- Helpers ----------

    private void setTest(View view, Runnable onExit) {
        runCleanup();
        report = null;
        menu = null;
        cleanup = onExit;
        setContentView(view);
    }

    private Button button(String text, Runnable action) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        b.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.topMargin = dp(6);
        b.setLayoutParams(params);
        return b;
    }

    private TextView label(String text, int sp) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextColor(Color.WHITE);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setPadding(0, dp(4), 0, dp(4));
        return t;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
