# fixtures/

## sample-trailer.mp4

Mock YouTube downloader (`src/services/youtube.js`) copies this file into
`tmp/movie_<tmdb_id>.mp4` on every Stage 2 run. Mock ffmpeg (`src/services/ffmpeg.js`)
then copies that into `media/movie_<tmdb_id>_reel.mp4`.

For **Phase 1 (skeleton)** the content doesn't matter — both mocks are pure
copy operations. A tiny placeholder file is enough to satisfy `fs.copyFileSync`.

If you want a **real** tiny MP4 (useful once you flip `MOCK_FFMPEG=0`), generate
one with ffmpeg:

```bash
ffmpeg -f lavfi -i testsrc=duration=5:size=1280x720:rate=30 \
       -f lavfi -i sine=frequency=1000:duration=5 \
       -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest \
       fixtures/sample-trailer.mp4
```

This creates a 5-second 720p test pattern with a 1 kHz tone, ~200 KB.
