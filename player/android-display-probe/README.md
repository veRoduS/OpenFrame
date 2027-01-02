# OpenFrame 4K display probe

A standalone Android TV test app that shows which parts of a TV box can show true
4K. It is not the player and is never published. It installs beside OpenFrame
Player under its own package (`org.openframe.displayprobe`) and touches no player data.

## Running it

1. Connect the box to a 4K TV and set the box's display output to 4K in Android settings.
2. Install the debug APK (from the "Android 4K display probe" GitHub Actions run) and open
   **OpenFrame 4K Probe**.
3. Run tests 1 to 6. Each fills the screen; press Back to return.
4. Stand close to the TV on each test. Compare the **1 px lines** panels with the
   **2 px lines** panels:
   - Fine, distinct lines in the 1 px panels: that path reaches true 4K.
   - Flat grey, blur or shimmering bands in the 1 px panels while the 2 px panels
     still show lines: that path is upscaled from 1080p.
5. Optionally choose **Ask the TV box for a 4K display mode**, then rerun tests 1 and 5.
6. Photograph the report on the main screen (scroll it with the D-pad).

| Test | What it tells us |
| --- | --- |
| 1 App window pattern | Whether ordinary app drawing (the player's slides today) reaches 4K |
| 2 4K surface pattern | Whether a separate 4K still-image layer could |
| 3, 4 Native 4K video | Whether Media3 hardware video plays 4K H.264 / HEVC smoothly |
| 5 Web page pattern | What resolution the WebView renderer gets |
| 6 Web page 4K video | Whether today's in-page video can decode 4K |

## Building locally

Needs FFmpeg with libx264/libx265 and the Android SDK (platform 35):

```sh
./make-test-videos.sh          # writes app/build/generated-assets, never committed
./gradlew assembleDebug
```
