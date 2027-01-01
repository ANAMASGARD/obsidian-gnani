# Gnani AI for Obsidian

Chat with Evon, ask questions across selected notes, rewrite passages, translate text, or turn a voice memo into a summary you can hear. Gnani AI is an independent community plugin for **Obsidian desktop 1.13.2 or later**.

**Account and network requirements** — Cloud commands require a Gnani AI account, an API key and an internet connection. Requests go to `api.vachana.ai`. Depending on your plan and usage, you may need paid credits. The plugin itself is free.

## Install and connect

1. In **Settings → Community plugins**, allow community plugins. Select **Browse**, search for [Gnani AI](https://community.obsidian.md/plugins/gnani-ai), then select **Install** and **Enable**.
2. Look for the Gnani logo on the ribbon above the microphone. The logo opens **Chat with Evon** after setup. The microphone starts voice typing.
3. Obtain a [Gnani API key](https://docs.gnani.ai/api/introduction/quick-start) with access to speech recognition, speech synthesis and Evon. Under **Settings → Gnani AI → API key**, select **Link**. Choose an existing keychain entry or select **Add secret**, enter a lowercase ID such as `gnani-ai` and the key, then save.
4. Review what each command sends below. Turn on **Allow cloud processing** to use Gnani AI in this vault. [Usage may incur charges](https://docs.gnani.ai/resources/limits-and-billing).
5. Open a Markdown note in editing mode. Press **Ctrl+P** or **Cmd+P** and search for **Gnani AI**. To verify the installation offline, run **Check setup**. This checks plugin loading only.

For a manual install, copy `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/ANAMASGARD/obsidian-gnani/releases/latest) into `.obsidian/plugins/gnani-ai/` inside your vault. Restart Obsidian and enable **Gnani AI** in **Settings → Community plugins**. The logo is bundled in `main.js` and works offline.

## Commands

| Command | What to do | What goes to Gnani AI |
| --- | --- | --- |
| **Chat with Evon** | Select the Gnani logo in the ribbon or use the command palette. Ask a question, send follow-ups, and copy or insert answers. | The message and recent exchanges go to Evon v3.5. No note is attached by default. |
| **Ask about notes** | Select a passage or open a note, preview the numbered sources, then ask a question. Use **Add note** to include other notes. | The question, attached text and recent exchanges go to Evon v3.5 on each send. |
| **Rewrite selection** | Pick a writing style, optionally give instructions and select **Rewrite**. | The selected text, style and instructions go to Evon v3.5. |
| **Translate selection** | Choose a target language and select **Translate**. | The selected text and requested language go to Evon v3.5. |
| **Start voice typing** | Place the cursor, select the microphone in the ribbon or run the command, then select **Stop and transcribe**. Review and insert the text. | The microphone recording goes to Prisma v3.0 when you stop or reach five minutes. |
| **Transcribe audio file** | Place the cursor and choose a recording already in the vault. Review the result and select **Insert transcript**. | Only the chosen file's decoded audio goes to Prisma v3.0. |
| **Summarize selection** | Highlight a passage and run the command. Check the result, edit it if needed, then select **Insert below** or **Copy**. | The selected text, a summary instruction and the output language go to Evon v3.5. |
| **Read selection aloud** | Highlight text and run the command. Use the player to pause or seek. Close the dialog to stop. | The selected text and speech options go to Timbre v3.0. |

Voice typing transcribes after recording stops. **Cancel** or **Escape** during recording discards the audio before upload. Review dialogs let you edit or copy the result without changing the note. **Insert below** keeps the original text. **Replace selection** applies the reviewed rewrite or translation instead. If you change the source note before inserting, use **Copy** to place the result manually.

### Working with Evon

- Use **Enter** to send, **Shift+Enter** for a line break and **Stop** to stop waiting. **New chat** clears the conversation and sources. Closing the chat discards its history. The plugin stores no chat logs on disk.
- **Ask about notes** starts with your selection, or the current note in full when nothing is selected. Expand the attached sources to check the exact text, including any frontmatter. Remove sensitive sources before sending. You can attach up to eight notes with 24,000 characters total. Attachments are snapshots. To update or change them after sending, start a new chat.
- Messages are limited to 4,000 characters. Each request includes up to six previous exchanges within a 16,000-character budget. Check numbered citations against the previews. Inserting an answer adds local links for recognized source numbers. Generated answers can be wrong.
- Rewrite or translate up to 10,000 characters per selection. Review Markdown and links before inserting. **Translation language** defaults to Hindi. Evon supports English, Bengali, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu.

### Options and limits

- **Language** defaults to automatic detection. Choose Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Punjabi, Tamil or Telugu to specify a speech language.
- **Voice** defaults to Shivani. Choose from 34 voices and three reading speeds. **Summary language** defaults to English and can follow the selected text.
- Each recording can run for up to five minutes. Vault files have a 25 MB limit. Choose WAV, MP3, OGG, FLAC, M4A, AAC or WebM. Decoding support varies with the operating system and Obsidian build. Try a PCM WAV file if decoding fails.
- The plugin converts audio to mono 16 kHz PCM locally. Longer recordings use consecutive clips of up to 29 seconds. Check names and details near clip boundaries.
- Read up to 12,000 characters per selection. The player requests up to 1,900 characters at a time and continues after each part. Summarize up to 24,000 characters per selection. Selected Markdown syntax is included. Check generated text before using it.

## Privacy

Cloud processing starts off in a new vault. Commands use HTTPS requests to `api.vachana.ai` with your Gnani key. Each clip or speech segment is a separate request. Closing the dialog stops further requests and discards late results. A request already sent may finish and incur a charge.

The plugin stores a keychain entry name and preferences in its settings. Obsidian manages the key through its [local, per-vault secret storage](https://docs.obsidian.md/plugins/guides/secret-storage). Other installed plugins may access that storage. Only install plugins you trust. Remove the entry under **Settings → Keychain** if you no longer need it.

The file picker lists paths locally. The plugin uploads audio with the generic name `clip.wav`. It checks the current note locally to avoid overwriting edits. It does not add source paths to prompts, upload unselected files, save microphone or synthesized audio to the vault, run background uploads, or collect analytics. Paths and links already present in the text you send are included. Only send content you have permission to share.

## Development

Use Node.js 24 and npm. Run these commands in the project root.

```sh
npm install
npm run lint
npm test
npm run build
npm run deploy:local
```

The repository also has a pinned pnpm lockfile for CI. To reproduce that dependency tree, install it with `pnpm install --frozen-lockfile` before running the npm scripts.

Use `npm run dev` for esbuild watch mode. The deploy script copies only the three plugin files to `~/Documents/GnaniTestVault/.obsidian/plugins/gnani-ai/`. Toggle **Gnani AI** off and on to load a new build. The bundle uses Obsidian's API and web platform features without a separate server or MCP client.

See [API contracts](docs/gnani-apis.md), [end-to-end checks](docs/testing.md) and [roadmap](docs/roadmap.md). Release tags must match the manifest version exactly, without a leading `v`.

[Gaurav Chaudhary](https://github.com/ANAMASGARD) · [0BSD](LICENSE)
