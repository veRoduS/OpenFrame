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
media: a 4K slide sends 4K copies of its images and videos to screens that can
show them.

## 4K copies of media

- **Images.** Every image uploaded larger than 1920 pixels on its long side now keeps
  a second copy of up to 3840 pixels, in addition to the standard 1920-pixel copy.
  Animated images keep only the standard copy.
- **Videos.** Choose **4K · 2160p + 1080p** under **Video quality** in Media before
  uploading. The server makes the normal 1080p copy and, when the source is larger
  than 1080p, a 4K copy (H.264, 30 fps, 12 Mbit/s peak, up to 96 MiB). Encoding takes
  about twice as long as Quality.
- The Media library marks items that have a 4K copy with a **4K** badge.
- Media uploaded before this change has no 4K copy, because originals are not kept.
  Upload the original file again to get one. The editor shows how many items on a 4K
  slide have no 4K copy.

Standard slides never send 4K copies, so existing playlists download nothing new.

## Which screens use the 4K copy

Each player decides for itself, and falls back to the standard copy if the 4K set
does not fit its media cache.

| Player | 4K images | 4K video |
| --- | --- | --- |
| Raspberry Pi | When a connected HDMI output prefers a 4K mode. Set `"uhdMedia": true` or `false` in the player configuration to override. | Never. Pi boards lack hardware 4K H.264 decoding. |
| Android TV | When the app's drawing surface is itself 4K. | When the surface is 4K and the box has a hardware H.264 decoder for 4K at 30 fps. |
| Older players | No, they ignore the 4K copies. | No. |

Many Android TV boxes send a 4K signal but draw apps at 1080p and let the TV
upscale. On those, the player correctly keeps using the 1080p copies. The
[4K display probe](../player/android-display-probe/README.md) shows what a specific
box can do. Playing 4K video through a native video layer on such boxes is planned
separately, after that check.
