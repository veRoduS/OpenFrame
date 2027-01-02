package org.openframe.player;

import android.util.DisplayMetrics;
import android.view.Display;

/**
 * Decides whether this screen should download 4K image copies.
 *
 * Many Android TV boxes output a 4K signal but draw apps at 1080p and let the
 * TV upscale. The WebView is drawn into that app surface, so 4K copies only
 * help when the surface itself is 4K.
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
}
