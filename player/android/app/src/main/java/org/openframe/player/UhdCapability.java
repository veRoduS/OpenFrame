package org.openframe.player;

import android.media.MediaCodecInfo;
import android.media.MediaCodecList;
import android.os.Build;
import android.util.DisplayMetrics;
import android.view.Display;

/**
 * Decides whether this screen should download 4K media copies.
 *
 * Many Android TV boxes output a 4K signal but draw apps at 1080p and let the
 * TV upscale. The WebView is drawn into that app surface, so 4K copies only
 * help when the surface itself is 4K. Videos also need a hardware H.264
 * decoder that accepts 4K at 30 fps.
 */
final class UhdCapability {
    static final int UHD = 3840;

    private UhdCapability() {}

    static boolean images(Display display) {
        DisplayMetrics real = new DisplayMetrics();
        display.getRealMetrics(real);
        return images(real.widthPixels, real.heightPixels);
    }

    static boolean images(int width, int height) {
        return Math.max(width, height) >= UHD;
    }

    static boolean video() {
        try {
            for (MediaCodecInfo info : new MediaCodecList(MediaCodecList.REGULAR_CODECS).getCodecInfos()) {
                if (info.isEncoder() || !hardware(info)) continue;
                for (String type : info.getSupportedTypes()) {
                    if (!"video/avc".equalsIgnoreCase(type)) continue;
                    MediaCodecInfo.VideoCapabilities video = info.getCapabilitiesForType(type).getVideoCapabilities();
                    if (video != null && video.areSizeAndRateSupported(UHD, 2160, 30)) return true;
                }
            }
        } catch (RuntimeException ignored) {
            // An unreadable codec list means no 4K video, never a failed start.
        }
        return false;
    }

    private static boolean hardware(MediaCodecInfo info) {
        if (Build.VERSION.SDK_INT >= 29) return info.isHardwareAccelerated();
        String name = info.getName().toLowerCase(java.util.Locale.ROOT);
        return !name.startsWith("omx.google.") && !name.startsWith("c2.android.");
    }
}
