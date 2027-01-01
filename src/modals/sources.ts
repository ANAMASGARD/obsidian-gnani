import { FuzzySuggestModal, type App, type TFile } from 'obsidian';
import { UserError } from '../services/errors';
import { CONTEXT_LIMIT, type Source } from '../services/evon';

export class NotePicker extends FuzzySuggestModal<TFile> {
	constructor(app: App, private readonly attached: Source[], private readonly pick: (file: TFile) => void) {
		super(app);
		this.setPlaceholder('Choose a note to preview');
		this.emptyStateText = 'No other matching notes.';
	}

	getItems() {
		const paths = new Set(this.attached.map(source => source.path));
		return this.app.vault.getMarkdownFiles().filter(file => !paths.has(file.path));
	}

	getItemText(file: TFile) { return file.path; }
	onChooseItem(file: TFile) { this.pick(file); }
}

export async function readSource(app: App, file: TFile): Promise<Source> {
	// A UTF-8 note larger than this cannot fit even if all characters use three bytes.
	if (file.stat.size > 3 * CONTEXT_LIMIT) throw new UserError('Open this note and select a shorter passage first.');
	const active = app.workspace.activeEditor;
	const text = active?.file === file && active.editor ? active.editor.getValue() : await app.vault.cachedRead(file);
	return {path: file.path, text};
}
