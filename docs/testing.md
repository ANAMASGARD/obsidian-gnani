# Testing Gnani AI

Run `npm run lint`, `npm test` and `npm run build`. The automated tests use local stand-ins for Obsidian and the network. They require no credentials. The live workflow below uses a real account and may incur charges. Use a test vault with recordings and text you can send to Gnani.

## Desktop walkthrough

1. Install the three build files in a clean test vault. Enable the plugin, open a Markdown note, and run **Gnani AI: Check setup**. Expect a local notice. Verify that cloud commands ask for opt-in before they access the microphone or send a request.
2. Link a keychain entry and enable **Allow cloud processing**. Restart Obsidian. Check that the entry is linked, the toggle is on and plugin settings contain only a reference to the secret. Keep the secret value out of recordings and logs.
3. Place the cursor under a heading. Select the microphone and cancel. Check that the microphone stops and the note is unchanged. Repeat and say a short sentence with a time and a name. Stop, review and insert it. Verify that the note contains the transcript once.
4. Add a short voice memo to the vault. Place the cursor on a fresh line and run **Transcribe audio file**. Dismiss the picker once, then reopen it. Choose the memo and insert its transcript. Confirm that the original note and audio are intact.
5. Select the two paragraphs. Run **Summarize selection**. Check the names, times and decisions. Select **Insert below**. Verify that the original paragraphs remain above the new summary.
6. Select only the summary and run **Read selection aloud**. Listen for the chosen voice, confirm the progress indicator advances, pause, resume and close the dialog.
7. Repeat the file command with a 31-second WAV containing two languages and a pause near 25 seconds. Check for two sequential clips and one combined review. Dismiss it with **Escape** and compare the saved note to its previous content.
8. Disable cloud processing and verify that commands are blocked again. For disposable profiles, remove the test keychain entry when finished.

The offline test suite covers request formats, rate limiting, cancellation, failed and partial responses, microphone denial, late permission grants, local audio conversion, file limits, safe text insertion and Unicode segmentation. A virtual microphone makes the recording path reproducible. Additional physical device and operating system checks are needed for microphone hardware coverage.

## Evon checks

1. Start **Chat with Evon** without sources. Give a fictional club name and ask for it again in a follow-up. Select **New chat** and verify the history and sources disappear.
2. Open **Ask about notes** with a passage selected. Check the source preview. Repeat with an entire note, attach a second note, and ask a question that needs both. Compare each numbered citation to the source. Ask about an absent detail and check that the answer identifies the gap.
3. Select a sentence with a grammatical error. Run **Rewrite selection**, review the correction and use **Replace selection**. Verify that the rest of the note is intact.
4. Run **Translate selection** and choose Hindi. Check the details in the preview, use **Insert below** and verify that the English original and the Devanagari translation both remain.
