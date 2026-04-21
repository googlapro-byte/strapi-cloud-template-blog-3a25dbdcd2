---
name: video-analyze-local
description: Analyze a video (YouTube URL or local file) using a local pipeline — yt-dlp to download, ffmpeg to extract audio and frames, Whisper for audio transcription, and Claude vision for frame analysis. Use when the user wants to "repeat what's in the video", summarize a tutorial, extract code/commands shown on screen, or get a structured walkthrough of a video. Produces markdown combining transcript + on-screen content (code snippets, terminal output, UI state, diagrams).
---

# Video Analyze — Local Pipeline

End-to-end local pipeline: download → audio transcript (Whisper) → keyframes (ffmpeg) → vision analysis (Claude) → merged markdown.

## When to Use

- User drops a YouTube link and asks to "repeat/reproduce what's on the video"
- User wants a structured walkthrough of a tutorial video with code extracted
- User wants searchable notes from a video

## Required Tools

Check availability before starting. If missing, ask the user whether to install or switch to the `video-analyze-gemini` skill.

```bash
command -v yt-dlp && command -v ffmpeg && command -v jq
```

Transcription backend — pick whichever is available (check in this order):

1. **OpenAI Whisper API** — needs `$OPENAI_API_KEY`. Fastest, best quality, costs money.
2. **Local `whisper`** (`pip install openai-whisper`) — free, CPU-slow/GPU-fast.
3. **`whisper.cpp`** (`whisper-cli` binary) — free, fast on CPU.

Vision backend — **Claude API** via `$ANTHROPIC_API_KEY`. Required.

If `$ANTHROPIC_API_KEY` is missing, stop and ask the user to export it.

## Workflow

Make a TodoWrite list covering the steps below, then execute sequentially.

### 1. Prepare Workspace

```bash
WORK_DIR="$(mktemp -d -t video-analyze-XXXX)"
echo "$WORK_DIR"
```

Keep the path — all artefacts land here. Clean up at the end only if the user asks.

### 2. Download Video

For a YouTube URL:

```bash
yt-dlp \
  -f "bestvideo[height<=720]+bestaudio/best[height<=720]" \
  --merge-output-format mp4 \
  -o "$WORK_DIR/video.%(ext)s" \
  --write-info-json \
  --write-auto-subs --sub-lang en,uk,ru --convert-subs vtt \
  "<URL>"
```

Cap at 720p — frames don't need more and it saves bandwidth. The `--write-auto-subs` flag grabs YouTube's auto-captions as a free transcript fallback.

For a local file — skip this step; set `VIDEO=<path>` directly.

### 3. Get Duration & Metadata

```bash
ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$WORK_DIR/video.mp4"
```

If duration > 30 minutes, warn the user about cost/time and confirm before continuing.

### 4. Transcribe Audio

**Prefer existing subs** — if `yt-dlp` grabbed a `.vtt`, parse it instead of re-transcribing:

```bash
ls "$WORK_DIR"/*.vtt 2>/dev/null
```

Otherwise extract audio and transcribe.

```bash
ffmpeg -y -i "$WORK_DIR/video.mp4" -vn -ac 1 -ar 16000 -c:a libmp3lame -q:a 4 "$WORK_DIR/audio.mp3"
```

**OpenAI Whisper API** (preferred):

```bash
curl -s https://api.openai.com/v1/audio/transcriptions \
  -H "Authorization: Bearer $OPENAI_API_KEY" \
  -F file="@$WORK_DIR/audio.mp3" \
  -F model="whisper-1" \
  -F response_format="verbose_json" \
  -F timestamp_granularities[]="segment" \
  > "$WORK_DIR/transcript.json"
```

For audio > 25MB, split with `ffmpeg -f segment -segment_time 600` and concat results.

**Local whisper** fallback:

```bash
whisper "$WORK_DIR/audio.mp3" --model small --output_format json --output_dir "$WORK_DIR"
```

Result: a JSON with `segments[].start`, `.end`, `.text`. Save to `$WORK_DIR/transcript.json`.

### 5. Extract Keyframes

Two strategies — pick based on video type:

**Scene-change detection** (tutorial/screencast with distinct slides or screen states):

```bash
mkdir -p "$WORK_DIR/frames"
ffmpeg -y -i "$WORK_DIR/video.mp4" \
  -vf "select='gt(scene,0.25)',showinfo" \
  -vsync vfr -frame_pts 1 \
  "$WORK_DIR/frames/frame_%06d.jpg" 2> "$WORK_DIR/frames.log"
```

**Fixed interval** (talking head, continuous screen):

```bash
ffmpeg -y -i "$WORK_DIR/video.mp4" -vf "fps=1/10" "$WORK_DIR/frames/frame_%06d.jpg"
```

Cap at ~60 frames. If more, re-sample with a longer interval or raise the scene threshold.

Get the timestamp for each frame:

```bash
# Scene-detection: parse showinfo log for pts_time
grep -oP 'pts_time:\K[0-9.]+' "$WORK_DIR/frames.log" > "$WORK_DIR/frame_timestamps.txt"
```

For fixed interval, derive timestamps from filename index × interval.

### 6. Analyze Frames with Claude Vision

Send frames in **batches of 5–10 per request** to keep responses focused and retries cheap.

For each batch, build a request to `https://api.anthropic.com/v1/messages`:

```bash
# Build content array: alternating image + text per frame
# Use claude-sonnet-4-6 (fast, vision-capable) or claude-opus-4-7 for tricky screens
```

Prompt template for each batch:

```
You are analyzing frames from a video tutorial. For each frame below (in order), extract:

1. **Scene type**: code editor / terminal / browser / slide / diagram / talking-head / other
2. **On-screen text**: verbatim extraction of visible code, commands, URLs, file paths, error messages. Preserve indentation.
3. **UI state**: what app, what file/tab, relevant cursor or selection, any highlighted element
4. **Delta from previous frame** (if applicable): what changed

Return strict JSON: `[{"frame": 1, "timestamp": "MM:SS", "scene": "...", "text": "...", "ui": "...", "delta": "..."}, ...]`

Do not invent content. If a frame is mostly identical to the prior one, say so in `delta` and keep `text` brief.
```

Use `claude-sonnet-4-6` by default. Switch to `claude-opus-4-7` if the user reports extraction errors.

Example request skeleton (Python — preferred for JSON handling):

```python
import anthropic, base64, json, pathlib, os

client = anthropic.Anthropic()
frames = sorted(pathlib.Path(os.environ["WORK_DIR"], "frames").glob("*.jpg"))
timestamps = pathlib.Path(os.environ["WORK_DIR"], "frame_timestamps.txt").read_text().splitlines()

def encode(p):
    return base64.standard_b64encode(p.read_bytes()).decode()

results = []
BATCH = 8
for i in range(0, len(frames), BATCH):
    batch = frames[i:i+BATCH]
    ts = timestamps[i:i+BATCH]
    content = []
    for j, (f, t) in enumerate(zip(batch, ts)):
        content.append({"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": encode(f)}})
        content.append({"type": "text", "text": f"Frame {i+j+1} at {t}s"})
    content.append({"type": "text", "text": PROMPT})  # the template above

    resp = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=4096,
        messages=[{"role": "user", "content": content}],
    )
    results.extend(json.loads(resp.content[0].text))

pathlib.Path(os.environ["WORK_DIR"], "frames_analysis.json").write_text(json.dumps(results, indent=2))
```

### 7. Merge Transcript + Frame Analysis

Produce `$WORK_DIR/analysis.md` with this structure:

```markdown
# Video Analysis: <title>

**Source:** <URL or path>
**Duration:** MM:SS
**Frames analyzed:** N
**Transcript source:** whisper-api | auto-subs | local-whisper

## Summary

<2–4 paragraphs — synthesize transcript + frames. What is the video teaching / showing? What's the end result?>

## Step-by-Step Walkthrough

For each major step (cluster frames + transcript by topic):

### Step N — <title> (MM:SS – MM:SS)

**Spoken:** <transcript excerpt, cleaned up>

**Shown on screen:**

\`\`\`<lang>
<exact code/commands from frame text, preserving indentation>
\`\`\`

**Notes:** <anything visual worth capturing — file paths, UI state, gotchas>

## All Extracted Code/Commands

<concatenated code blocks, ready to copy>

## Open Questions / Gaps

<anything the transcript references but frames didn't capture clearly, or vice versa>
```

Cluster by topic (not by every frame) — 5–15 steps total is usually right.

### 8. Present to User

Output `analysis.md` contents inline. Offer follow-ups:

- "Want me to actually implement the steps from the video in this repo?"
- "Save the analysis to `./video-analysis.md` in the project?"
- "Re-run with Opus for higher-fidelity extraction?"

## Failure Modes & Fixes

- **yt-dlp fails with 403** — video is region-locked/age-gated. Ask user for cookies file (`--cookies`) or a direct download.
- **Whisper output is garbled** — wrong language. Re-run with `--language <code>`.
- **Frame JSON parse error** — Claude returned prose instead of JSON. Add `Respond ONLY with a JSON array, no prose.` to prompt, or use `tool_use` with a schema.
- **Frames mostly identical** — raise scene threshold (`gt(scene,0.4)`) or switch to fixed interval with longer period.
- **Audio > 25MB for Whisper API** — split into 10-minute chunks, transcribe separately, concatenate segments with offset timestamps.

## Cost Estimate

Rough numbers for a 20-minute tutorial:

- yt-dlp/ffmpeg: free
- Whisper API: ~$0.12 (20 min × $0.006/min)
- Claude vision: ~$0.05–0.15 (40 frames × ~1500 tokens each on Sonnet)
- **Total: ~$0.20–0.30**

Mention this to the user before starting if video is > 30 min.
