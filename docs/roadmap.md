# Gnani AI integration roadmap

These features are planned after the offline setup check. Each cloud feature should explain what it sends to Gnani AI, ask for consent, and run only when invoked. Keep API keys out of the repository and vault notes.

| Phase | Work |
| --- | --- |
| Settings | Add opt-in controls and API key management. Check the minimum Obsidian version before using its keychain. |
| Dictation | Start with [Prisma v3.0](https://docs.gnani.ai/api/STT/models/prisma-v3) for short microphone recordings and user-selected audio files. Add live transcription and batch jobs for longer recordings. |
| Read aloud | Use [Timbre v3.0](https://docs.gnani.ai/api/TTS/quickstart) with voice selection, playback, and a stop control. |
| Notes | Use [Evon](https://docs.gnani.ai/api/LLM/overview) to summarize, rewrite, and answer questions about selected text. Let the user review edits before inserting them. |
| Voice tools | Explore a conversational assistant and voice cloning with explicit speaker consent. |
| Distribution | Test in clean vaults and prepare a community plugin submission. Evaluate mobile support separately. |

Use the [Gnani capability matrix](https://docs.gnani.ai/api/introduction/capability-matrix) to check supported formats and limits before implementing each feature.
