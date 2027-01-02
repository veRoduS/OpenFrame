# 4K slides

Most slides only need 1080p. For the few that need more detail, mark the slide as
4K. Nothing changes for other slides or screens.

## Making a 4K slide

In the slide editor, open the **Slide** size menu and choose **Landscape 4K ·
3840×2160** or **Portrait 4K · 2160×3840**. Switching back to a standard size is
always possible.

A 4K slide keeps exactly the same layout, positions and font sizes as a standard
slide. Players already draw text, shapes, clocks and data cards at the screen's
real resolution, so those are sharp on a 4K screen in any case. What 4K adds is
images: a 4K slide sends 4K copies of its images to screens that can show them.

## 4K copies of images

- Every image uploaded larger than 1920 pixels on its long side keeps a second copy
  of up to 3840 pixels, beside the standard 1920-pixel copy. Animated images keep
  only the standard copy.
- The Media library marks images that have a 4K copy with a **4K** badge.
- Images uploaded before this change have no 4K copy, because originals are not
  kept. Upload the original file again to get one. The editor shows how many images
  on a 4K slide have no 4K copy.
- Videos have no 4K copy. On a 4K slide they play their normal Economy or Quality
  file, up to 1080p.

Standard slides never send 4K copies, so existing playlists download nothing new.

## Which screens use the 4K copy

Each player decides for itself, and falls back to the standard copies if the 4K
set does not fit its media cache.

| Player | Uses 4K image copies |
| --- | --- |
| Raspberry Pi | When a connected HDMI output prefers a 4K mode. Set `"uhdMedia": true` or `false` in the player configuration to override. |
| Android TV | When the app's drawing surface is itself 4K. |
| Older players | Never; they ignore the 4K copies. |

Many Android TV boxes send a 4K signal but draw apps at 1080p and let the TV
upscale. On those, the player correctly keeps using the 1080p copies. The
[4K display probe](../player/android-display-probe/README.md) shows what a specific
box can do.
