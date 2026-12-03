# @remotion/night-audio (internal)

Shared multilingual ElevenLabs audio engine for skills, agents and Remotion projects in this repo. It is private: not published and not part of `turbo run make`.

```bash
bun packages/night-audio/src/cli.ts <command> <audio-plan.json> [options]
```

## Commands

### Free (offline, no credits)

| Command | What it does |
|---|---|
| `estimate` | Shows characters and credits a run would spend, minus cache hits. Exits 2 if over budget. |
| `detect` / `resolve` | Shows the detected language, then the chosen model, voice, emotion tag and spoken text for each line. |
| `build [--out dir] [--paginate]` | Runs alignment, cutting (ffmpeg), captions and lip-sync from the cache, and writes `narration.json` plus `voice/<release>/<scene>.mp3`. |
| `qa` | Runs alignment checks: coverage, long silences and outlier speaking rate. |
| `lexicon <file.json> --out file.pls` | Builds a W3C PLS pronunciation lexicon. |
| `approve --voice <key>` / `approvals` | Records which sampled voices a human approved. |
| `legacy-scan`, `ledger`, `models` | Reports on old caches, spending and the catalog. |

### Paid (refused unless `--confirm-spend`, capped by `plan.budgetCredits`)

| Command | What it does |
|---|---|
| `sample` | Generates one short sample per speaker, language, model and voice. |
| `generate` | Generates every chunk. Requires approved voices. Cached chunks are never bought again. |
| `qa --stt` | Compares a Scribe transcript with the script and reports misread, missing, extra and repeated words. The STT price is not documented in credits, so this also needs `--allow-unpriced`. |

### Retry policy

- Only HTTP 429 is retried. That request was rejected before generation, so it was not billed.
- 5xx responses and timeouts are never retried, because the request may already have been billed. Check History first.

## Sound: music, ambience, SFX, mix, master (Phase 3)

```bash
night-audio sound-estimate sound-plan.json                      # free
night-audio sound-generate sound-plan.json --confirm-spend [--allow-unpriced]  # paid, ElevenLabs only
night-audio mix sound-plan.json --narration out/<ep>/public/<ep>/narration.json
night-audio master --narration out/<ep>/public/<ep>/narration.json   # -> master.wav
night-audio library add gong.wav --kind sfx --tags gong --tags temple --license "own recording"
```

### Where sound comes from

Assets are tried cheapest first:

| Source | What it is | Cost |
|---|---|---|
| `procedural` | An ffmpeg recipe from `data/procedural.json`: room tone, wind, rain, insects, drone. | Free, offline |
| `file` | A local file you own. It is imported into the library. | Free |
| `library` | Anything already in the cache, found by tags. Reused across every project. | Free |
| `elevenlabs` | Sound Effects (`eleven_text_to_sound_v3`) or Music (`music_v2_5`), with the model always named explicitly. | Paid: gated, cached forever, never bought twice |

### Cues

- A cue is anchored to a scene (`{"scene":"s1"}`) or to a narration line (`{"line":"l3","edge":"start","offsetMs":-200}`).
- A cue can span scenes. Each scene stem then continues the asset from the right offset, so the music flows across cuts.

### Mixing

| Bus | Target | Ducking |
|---|---|---|
| Music | −26 LUFS | Under narration, sidechain compressor |
| Air (ambience) | −34 LUFS | Under narration, sidechain compressor |
| SFX | −22 LUFS | None |

- Every asset is loudness-normalized to its bus target before mixing.

### Outputs

- Per-scene stems: `sound/<release>/<scene>-{music,air,fx}.wav` (48 kHz).
- `sound.json`, which keeps `"version": 1`, so existing `z.object({version: z.literal(1)})` checks still pass. It adds `stems` and `cues`.
- `master.wav`: two-pass EBU R128 normalization to −14 LUFS with true peak ≤ −1 dBTP, plus a safety limiter. It passes the skill's `check-loudness.mjs`.

## Episodes, dialogue and lip-sync (Phase 4–5)

```bash
night-audio from-story packages/example/src/<Ep>/story.ts [--voice <narrator voice id>]   [--speaker nhac=<voice id> --speaker phong=<voice id>] [--dialogue <sceneId>]
```

Without `--voice`/`--model`, `from-story` uses `ELEVENLABS_VOICE_ID` and `ELEVENLABS_MODEL_ID` from the repository-root `.env` (only those two names are read; the key is not loaded by this free command).

`from-story` turns an illustrated-story script (`createScript` from `lib/illustrated-story/episode.ts`) into `audio-plan.json` plus `night-audio.config.json`. The `narration.json` that `build` then writes passes that episode's own `createTimeline(story).narrationSchema`, because the engine keeps the script's structure:

- **Captions:** text is kept byte for byte, including the author's line breaks, and is not folded or paginated again.
- **Title and end cards:** stay silent with their designed frames, and each beat keeps its tail.
- **Draft lines:** `[NHÁP]` placeholders are refused before anything is paid for.

### Dialogue scenes

- Plan `scenes[].mode: "dialogue"` sends a whole scene through Text to Dialogue (`eleven_v4` or `eleven_v3`) as one request, for natural turn-taking.
- A scene with more than 10 voices or about 2,000 characters is split into several requests.
- Each voice is still sampled and approved separately.

### Lip-sync

Every voiced scene in `narration.json` carries `lines[]`, `words[]` and `mouth{speaker: [{ms, open}]}`. In a composition:

```ts
import {talkSynced} from '../lib/illustrated-story/motion';
mouth: talkSynced(t, scene.mouth?.[speakerKey], speechWindows(scene.captions, myCues), seed)
```

- `speech` (this character's cues) decides **who** talks; the keyframes decide **how** the mouth moves.
- Without mouth data (drafts, older recordings), `talkSynced` falls back to `talk()`.

## Safety

| Rule | How it is enforced |
|---|---|
| Tests never see a key and never reach the network | `bun run test` runs `bun --no-env-file test` with secrets removed from the environment and proxies pointed at a closed port. The `src/test/no-network.ts` preload also blocks fetch, WebSocket, sockets, http(s), tls and dns, and scrubs keys Bun auto-loads from `.env`. |
| Subprocesses get no secrets and no network | Every subprocess goes through `src/tools.ts`, which uses a secret-free environment and the blackhole proxy. ffmpeg/ffprobe also get `-protocol_whitelist file,pipe,fd`. A source-scan test fails if another module spawns processes or opens sockets. |

## Audio plan (schema 2)

```json
{
  "schema": 2,
  "episode": "my-episode",
  "budgetCredits": 5000,
  "language": "auto",
  "stage": "final",
  "narrator": "narrator",
  "speakers": {
    "narrator": {"voices": {"vi": "<voice id>", "en": "<voice id>", "ja": "<voice id>"}},
    "hero": {"voiceId": "<voice id>", "emotion": "tense"}
  },
  "lexicons": ["names.lexicon.json"],
  "textRules": [{"pattern": "TP\\.HCM", "replace": "Thành phố Hồ Chí Minh", "language": "vi"}],
  "autoEmotion": false,
  "lines": [
    {"id": "l1", "scene": "s1", "text": "Mưa đã tạnh."},
    {"id": "l2", "scene": "s1", "speaker": "hero", "text": "Đợi gì nữa?", "emotion": "angry"},
    {"id": "l3", "scene": "s2", "text": "雨はやんだ。", "spoken": "あめはやんだ。", "language": "ja"}
  ]
}
```

- Each line's settings are taken from the first place that sets them: the line, then the speaker, then the plan, then `data/policy.json`.
- `text` is the caption. `spoken`, `textRules` and lexicon aliases change only what the model hears.
- Schema 1 plans (Phase 1, Vietnamese) are still accepted and produce byte-identical requests, so their cache entries keep working.

## Data, not code

Nothing about a language, model, voice or price is hardcoded in the engine. All of it lives in `data/`, and each file records its source URL and the date it was verified:

| File | Contents |
|---|---|
| `models.json` | Language lists per model, character limits, audio tags, voice settings, `language_code`, stitching and phoneme support. |
| `pricing.json` | Per-tier output formats, concurrency and credit rates, each with a `measured` flag. |
| `languages.json` | Caption speed and width, syllable rules for lip-sync, QA error-rate limits, and STT language codes. |
| `policy.json` | Model order per stage and language, conform and cut constants, caption timing. |
| `emotions.json` | Canonical emotion → audio tag or stability nudge. |

Values the docs do not state are `null`. The engine treats them as unknown (warning, or refusal to spend) and never fills in a guess.

### Overriding the data

Overrides are applied in this order:

1. `out/audio-cache/catalog/{models,voices}.json`, the raw `GET /v1/models` and `GET /v2/voices` responses.
2. `night-audio.config.json` next to the plan, or the file given with `--config`. It accepts `tier`, `models`, `rates`, `languages`, `policy` and `emotions`.

## Outputs

`narration.json` keeps the existing `lib/illustrated-story` schema (`fps`, `release`, `durationFrames`, and `scenes[{id, fromFrame, durationFrames, captions, voice}]`). It adds three fields that existing compositions ignore:

| Field | Contents |
|---|---|
| `language` | The scene's language. |
| `words[]` | Word timings with speaker. |
| `mouth{speaker: [{ms, open}]}` | Lip-sync keyframes. |

Cache, approvals and ledger live in `out/audio-cache/` (git-ignored). The old `out/voiceover/elevenlabs` cache is only ever read.
