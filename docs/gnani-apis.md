# Gnani REST integration notes

These contracts describe the desktop integration. See [live verification steps](testing.md) to exercise them in a test vault.

## Consent, credentials and requests

- Keep cloud features off until the user opts in. Explain which recording, file or selection each command sends, the account requirement and potential charges in settings and the README. See the [project guidelines](../AGENTS.md), [Obsidian disclosure policy](https://docs.obsidian.md/community-directory/developer-policies) and [Gnani billing](https://docs.gnani.ai/resources/limits-and-billing).
- The Obsidian 1.16.0 types show that [`SecretComponent.setValue` and `onChange`][secrets] and [`app.secretStorage`][storage] require **1.11.4** or later. A [declarative secret control][control] requires **1.13.2**. Store only the secret name in plugin settings. Resolve it with `app.secretStorage.getSecret(name)` on demand and handle `null`. [Obsidian stores secrets locally per vault and allows plugins to share them](https://docs.obsidian.md/plugins/guides/secret-storage).
- [Gnani requests](https://docs.gnani.ai/api/introduction/introduction) use `POST` to `https://api.vachana.ai` with the key in `X-API-Key-ID`. [Obsidian requestUrl][http] accepts a string or `ArrayBuffer` body. Serialize multipart data with its matching boundary. Set `throw: false` to inspect status before parsing JSON or audio.
- [Gnani distinguishes](https://docs.gnani.ai/api/introduction/errors) missing or invalid credentials (401), missing service access (403) and rate or quota limits (429). Check for STT, TTS or LLM access as appropriate. Pace speech requests at [one per second on Free and Pay-as-you-go](https://docs.gnani.ai/resources/limits-and-billing).

## Dictation and audio files

1. The [plugin manifest][manifest] has no microphone permission field. Request [audio capture](https://www.w3.org/TR/mediacapture-streams/#dom-mediadevices-getusermedia) only on user action, handle denial and [stop all tracks](https://www.w3.org/TR/mediacapture-streams/#dom-mediastreamtrack-stop) on completion, cancellation or unload. For a vault file, [read only the chosen file][binary].
2. [Prisma REST](https://docs.gnani.ai/api/STT/speech-to-text) accepts `multipart/form-data` at `/stt/v3`. Set `audio_file`, `model=prisma-v3.0` (omission selects v2.5) and `language_code=indic-auto` or one to four distinct comma-separated [language codes](https://docs.gnani.ai/api/STT/languages). The plugin uses the service default for `format`. Options are `verbatim`, `transcribe` for written numbers, `codemix` for English words in Latin script and `transliterate` for all-Latin text.
3. [REST detects WAV, MP3, OGG, FLAC, AAC or M4A by extension and caps each upload at 30 seconds](https://docs.gnani.ai/api/STT/limits). Reject empty or undecodable audio. For WebM or stereo, [decode locally](https://www.w3.org/TR/webaudio/#dom-baseaudiocontext-decodeaudiodata), mix to mono and encode real WAV clips, for example 16 kHz PCM with a generic filename like `clip.wav`. [Prisma recommends mono](https://docs.gnani.ai/api/STT/models/prisma-v3).
4. For longer recordings, split decoded samples into complete files and submit in order. [Prisma accepts the preceding clip's transcript as optional `previous_text`](https://docs.gnani.ai/api/STT/models/prisma-v3#a-long-recording-cut-into-pieces-previous_text) and keeps the last 600 characters. Omit this field to avoid resending text. [Batch](https://docs.gnani.ai/api/STTBatch/Introduction) is a separate workflow for long files.
5. Check [`success` and `transcript`](https://docs.gnani.ai/api/STT/speech-to-text). Silence or clips under 0.1 seconds can yield an empty string. `detected_language_code` is optional. [`truncated: true`](https://docs.gnani.ai/api/STT/faq) indicates an incomplete transcript. Warn the user before inserting partial results.

## Read aloud

[Timbre REST](https://docs.gnani.ai/api/TTS/tts-inference) takes JSON at `/api/v1/tts/inference`. Send `model: "timbre-v3.0"`, `text`, a [v3.0 voice](https://docs.gnani.ai/api/TTS/available-voices#timbre-v3-0-voices) such as `Shivani` or `Avinash`, and `language: "auto"` or a supported locale. All 34 v3.0 voices support all ten languages. A v2.5 voice returns 400.

Split longer text at sentence boundaries within [2,048 characters per request, including tags](https://docs.gnani.ai/api/TTS/limits). Use numeric speed `0.8`, `1` or `1.2`. Request `audio_config: {container: "wav", encoding: "linear_pcm", sample_rate: 24000}` and play the [binary WAV response](https://docs.gnani.ai/api/TTS/audio-formats) from [`response.arrayBuffer`][http].

## Evon chat and writing

The [chat endpoint](https://docs.gnani.ai/api/LLM/chat-completions) is stateless. Send up to six recent complete exchanges, then the current message. Note questions include numbered Markdown snapshots once per request. Local file paths are used for previews and resolving citations. For translations, specify one of the [eleven supported languages and its script](https://docs.gnani.ai/api/LLM/indian-languages) in the system prompt. Transformations and chat share the same response checks as summaries.

## Summaries

Send [JSON to `/v1/chat/completions`](https://docs.gnani.ai/api/LLM/chat-completions) with `model: "evon-v3.5"`, `stream: false` and `messages` containing a system instruction and the selected text as the user message. Set `reasoning_effort: "none"` to disable thinking. `temperature` accepts 0–2. `max_tokens` caps output. [Free and Pay-as-you-go](https://docs.gnani.ai/api/LLM/limits) allow 62K input and 16K output tokens within 64K total.

Preview nonempty [`choices[0].message.content`](https://docs.gnani.ai/api/LLM/chat-completions) when `finish_reason` is `stop`. Treat `length` as incomplete and [`content_filter` as withheld](https://docs.gnani.ai/api/LLM/safety). Never insert `message.reasoning` as a summary.

[secrets]: https://github.com/obsidianmd/obsidian-api/blob/43e98aceb4a4c619ad1f44c634ee2ce43d9a73f9/obsidian.d.ts#L8157-L8211
[storage]: https://github.com/obsidianmd/obsidian-api/blob/43e98aceb4a4c619ad1f44c634ee2ce43d9a73f9/obsidian.d.ts#L1356-L1360
[control]: https://github.com/obsidianmd/obsidian-api/blob/43e98aceb4a4c619ad1f44c634ee2ce43d9a73f9/obsidian.d.ts#L9221-L9234
[http]: https://github.com/obsidianmd/obsidian-api/blob/43e98aceb4a4c619ad1f44c634ee2ce43d9a73f9/obsidian.d.ts#L7872-L7974
[manifest]: https://github.com/obsidianmd/obsidian-api/blob/43e98aceb4a4c619ad1f44c634ee2ce43d9a73f9/obsidian.d.ts#L7422-L7470
[binary]: https://github.com/obsidianmd/obsidian-api/blob/43e98aceb4a4c619ad1f44c634ee2ce43d9a73f9/obsidian.d.ts#L10357-L10362
