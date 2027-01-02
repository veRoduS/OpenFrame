#!/usr/bin/env sh
# Generates the 4K test videos bundled into the display probe APK.
# Top half: 1-pixel (left) and 2-pixel (right) vertical stripes at 3840x2160.
# Bottom half: a moving test pattern, so dropped frames are visible.
# Output goes to app/build/generated-assets so no media is committed.
set -eu
cd "$(dirname "$0")"
out=app/build/generated-assets
mkdir -p "$out"
seconds=10
pattern="color=c=gray:s=3840x2160:r=30:d=${seconds},format=gray,geq=lum='if(lt(Y,1080),if(lt(X,1920),255*mod(X,2),255*mod(floor(X/2),2)),128)'"
filter="[0:v]format=yuv420p[bg];[1:v]format=yuv420p[mv];[bg][mv]overlay=x=960:y=1080,format=yuv420p"
ffmpeg -hide_banner -loglevel error -nostdin -y \
  -f lavfi -i "$pattern" -f lavfi -i "testsrc2=s=1920x1080:r=30:d=${seconds}" \
  -filter_complex "$filter" -c:v libx264 -preset faster -profile:v high -level:v 5.1 \
  -crf 16 -maxrate 40M -bufsize 60M -g 30 -movflags +faststart -an "$out/test-h264.mp4"
ffmpeg -hide_banner -loglevel error -nostdin -y \
  -f lavfi -i "$pattern" -f lavfi -i "testsrc2=s=1920x1080:r=30:d=${seconds}" \
  -filter_complex "$filter" -c:v libx265 -preset faster -x265-params log-level=error \
  -tag:v hvc1 -crf 18 -g 30 -movflags +faststart -an "$out/test-hevc.mp4"
ls -l "$out"
