# Gnani AI for Obsidian

A community plugin for bringing multilingual dictation, reading aloud, and note summaries to Obsidian desktop.

**Version 0.1.0 is an offline setup check.** It verifies that Obsidian can load the plugin and run its command. Speech and language model features are [planned](docs/roadmap.md).

## Try it in a test vault

Use Obsidian desktop 1.8.0 or later, Node.js 24, and pnpm 11.25.0. Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm deploy:local
```

This builds the plugin and copies `main.js`, `manifest.json`, and `styles.css` to `~/Documents/GnaniTestVault/.obsidian/plugins/gnani-ai/`. It creates the folder if needed and leaves your notes and settings alone.

1. In Obsidian, select **Open folder as vault** and choose **Documents → GnaniTestVault**.
2. In **Settings → Community plugins**, enable community plugins for this test vault and turn on **Gnani AI**.
3. Open the command palette with **Ctrl+P** or **Cmd+P** and select **Gnani AI: Check setup**.

You should see the following notice.

> Gnani AI is loaded. No API request was sent.

## Privacy

The setup command works without an API key. The plugin makes no network requests, collects no telemetry, and never reads your notes or accesses your microphone. The command only checks the local installation.

## Development

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Rebuild `main.js` in the project folder when sources change. |
| `pnpm peers check` | Check dependency compatibility. |
| `pnpm lint` | Run ESLint with the Obsidian rules. |
| `pnpm test` | Check command behavior and release metadata with Vitest. |
| `pnpm build` | Type-check and build the production bundle with esbuild. |
| `pnpm deploy:local` | Build and copy the plugin to the test vault. |

After deploying a change, turn **Gnani AI** off and back on in **Settings → Community plugins**. You can also run the scripts with `npm run` after installing the locked dependencies.

## Releases

Keep the package and manifest versions in sync and record the minimum supported Obsidian version in `versions.json`. A Git tag matching the manifest version exactly, without a leading `v`, triggers the workflow that prepares a draft release with the three plugin files.

## Author and license

[Gaurav Chaudhary](https://github.com/ANAMASGARD) · [0BSD](LICENSE)
