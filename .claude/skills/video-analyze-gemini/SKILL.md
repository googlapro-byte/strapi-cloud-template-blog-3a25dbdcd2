---
name: video-analyze-gemini
description: Analyze a video (YouTube URL or local file) by delegating to Google Gemini, which natively ingests video — reading audio and the visual frame stream together in a single call. Use when the user wants to "repeat what's in the video", summarize a tutorial, extract code/commands shown on screen, or get a structured walkthrough. Produces the same markdown format as video-analyze-local, so the two skills can be compared head-to-head.
---

# Video Analyze — Gemini Delegation

Delegate the whole job to a model that natively handles video. Gemini accepts video files directly, processes audio + frames together, and returns a coherent analysis without a stitched-together pipeline.

## When to Use

Same triggers as `video-analyze-local`:

- YouTube link + "repeat/reproduce what's on the video"
- Tutorial walkthrough extraction
- Searchable notes from a video

Pick this skill when you want to compare output against `video-analyze-local`, or when the local pipeline is unavailable (missing yt-dlp / ffmpeg / whisper).

## Required

- `$GEMINI_API_KEY` — from https://aistudio.google.com/apikey
- `yt-dlp` — only if the input is a YouTube URL (Gemini can accept a YouTube URL directly via `file_uri`, but downloading first is more reliable for long or region-locked videos)

Model: **`gemini-2.5-pro`** (best reasoning + long video context). Fall back to `gemini-2.5-flash` for speed/cost.

If `$GEMINI_API_KEY` is missing, stop and ask the user to export it.

## Workflow

### 1. Try YouTube URL Path First (Fastest)

Gemini can ingest a YouTube URL directly — no download needed for public videos up to ~2 hours.

```python
import google.generativeai as genai
import os, json, pathlib

genai.configure(api_key=os.environ["GEMINI_API_KEY"])
model = genai.GenerativeModel("gemini-2.5-pro")

resp = model.generate_content([
    {"file_data": {"file_uri": "<YOUTUBE_URL>", "mime_type": "video/mp4"}},
    {"text": PROMPT},  # see below
])
print(resp.text)
```

If this fails (private video, region-lock, long-form > 2h), fall through to step 2.

### 2. Download + Upload Fallback

```bash
WORK_DIR="$(mktemp -d -t video-gemini-XXXX)"
yt-dlp -f "bestvideo[height<=720]+bestaudio/best[height<=720]" \
  --merge-output-format mp4 \
  -o "$WORK_DIR/video.mp4" \
  "<URL>"
```

Upload via File API (handles files up to 2GB, videos up to ~1h):

```python
video_file = genai.upload_file(path=f"{WORK_DIR}/video.mp4")

# Wait for processing
import time
while video_file.state.name == "PROCESSING":
    time.sleep(5)
    video_file = genai.get_file(video_file.name)

if video_file.state.name == "FAILED":
    raise RuntimeError(video_file.state)

resp = model.generate_content([video_file, PROMPT])
```

### 3. The Prompt

Keep it identical in shape to `video-analyze-local` so outputs are comparable.

```
You are analyzing a video tutorial / screencast. Produce a structured markdown analysis.

Treat audio and visual frames as equally important. Extract everything verbatim that appears on screen — code, commands, URLs, file paths, error messages — preserving indentation. Don't paraphrase what's shown.

Output this exact markdown structure:

# Video Analysis: <title>

**Source:** <URL>
**Duration:** MM:SS
**Analyzed by:** gemini-2.5-pro

## Summary

2–4 paragraphs synthesizing what the video teaches/shows and the end result.

## Step-by-Step Walkthrough

Break the video into 5–15 logical steps (not per-frame). For each:

### Step N — <title> (MM:SS – MM:SS)

**Spoken:** <transcript excerpt, cleaned up — fix obvious ASR errors>

**Shown on screen:**

\`\`\`<lang>
<exact code/commands/text visible, preserving indentation>
\`\`\`

**Notes:** <file paths, UI state, gotchas, anything visual worth capturing>

## All Extracted Code/Commands

All code and shell commands concatenated, ready to copy.

## Open Questions / Gaps

Anything unclear, referenced but not shown, or that the viewer would need to figure out.

Rules:
- Do not invent content. If something isn't visible or audible, leave it out or note it in "Open Questions".
- Preserve the original language of the spoken content (English, Ukrainian, Russian, etc.).
- Code blocks must be exact — don't "clean up" or "improve" what was shown.
```

### 4. Save & Present

```python
analysis = resp.text
pathlib.Path(f"{WORK_DIR}/analysis.md").write_text(analysis)
print(analysis)
```

Output to the user inline. Offer the same follow-ups:

- "Want me to implement the steps from the video in this repo?"
- "Save to `./video-analysis.md`?"
- "Re-run with `video-analyze-local` to compare?"

## Comparing with `video-analyze-local`

When the user asks to compare, run both skills on the same URL and present a diff table:

| Dimension | local (Whisper + Claude) | gemini-2.5-pro |
|---|---|---|
| Transcript accuracy | | |
| On-screen code extraction | | |
| Step segmentation | | |
| Missed content | | |
| Latency | | |
| Cost | | |

Read both `analysis.md` files, identify concrete differences, and surface them.

## Failure Modes & Fixes

- **"File not supported" on URL path** — Gemini rejected the YouTube URL. Fall back to download+upload (step 2).
- **Processing stuck** — `video_file.state` never leaves `PROCESSING`. Abort after 5 min, re-upload, or try Flash.
- **Truncated output** — raise `max_output_tokens` to 8192, or split request into "summary" and "walkthrough" calls.
- **Hallucinated code** — Gemini occasionally fills in plausible-looking code that wasn't actually shown. Add to prompt: `If you can't read exact characters from the frame, write "[unclear]" instead of guessing.` Or rerun with `video-analyze-local` which cross-checks against explicit OCR-like vision analysis.
- **Long video (> 1h)** — split with ffmpeg into chunks, analyze separately, concatenate.

## Cost Estimate

Rough numbers for a 20-minute tutorial at 1 fps default sampling:

- Gemini 2.5 Pro: ~$0.10–0.25 (video tokens + output)
- Gemini 2.5 Flash: ~$0.02–0.05

Single API call, no orchestration. Usually faster wall-clock than the local pipeline.
