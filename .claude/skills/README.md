# Video-analyze skills

Two sibling skills that take a video (YouTube URL or local file) and produce a structured markdown walkthrough combining the spoken transcript with on-screen content (code, commands, UI state).

- `video-analyze-local/` — local pipeline: yt-dlp + ffmpeg + Whisper + Claude vision.
- `video-analyze-gemini/` — delegates to Gemini, which ingests the video natively in one call.

Both emit the same markdown shape so their output can be compared head-to-head.

## Install globally on your Mac

```bash
bash .claude/skills/install.sh
```

Copies both `SKILL.md` files into `~/.claude/skills/`. Restart the Claude Code session afterwards so the skills are re-indexed.

## Required env vars

- `ANTHROPIC_API_KEY` — for `video-analyze-local` (Claude vision)
- `OPENAI_API_KEY` — optional, for Whisper API in `video-analyze-local` (falls back to local `whisper` / `whisper.cpp`)
- `GEMINI_API_KEY` — for `video-analyze-gemini`

## Required binaries (for `video-analyze-local`)

```bash
brew install yt-dlp ffmpeg jq
pip install openai-whisper   # or: brew install whisper-cpp
```

`video-analyze-gemini` only needs `yt-dlp` (optional, for the download fallback).
