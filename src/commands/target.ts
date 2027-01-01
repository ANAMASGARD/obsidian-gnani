import type { App, Editor, MarkdownFileInfo } from 'obsidian';
import { UserError } from '../services/errors';

export function captureTarget(app: App, editor: Editor, view: MarkdownFileInfo) {
	const file = view.file;
	const original = editor.getValue();
	const selection = editor.getSelection();
	const start = editor.getCursor('from');
	const end = editor.getCursor('to');
	const offset = editor.posToOffset(end);

	function checkNote() {
		const current = app.workspace.activeEditor;
		if (!file || file !== current?.file || current.editor !== editor || original !== editor.getValue()) {
			throw new UserError('The note changed. Copy the result and paste it where you want it.');
		}
	}

	return {
		selection: selection.trim(),
		source() {
			if (!file) throw new UserError('Open a saved note first.');
			return {path: file.path, text: selection || original, selection: !!selection};
		},
		replace(text: string) {
			checkNote();
			if (!selection.trim() || !text.trim()) throw new UserError('Select a passage and provide replacement text.');
			const leading = selection.slice(0, selection.length - selection.trimStart().length);
			const trailing = selection.slice(selection.trimEnd().length);
			editor.replaceRange(leading + text.trim() + trailing, start, end);
		},
		insert(text: string, summary: boolean) {
			checkNote();
			// A selection can end mid-sentence or at a visual wrap in Live Preview.
			// Place standalone results after the logical line without splitting it.
			const newline = original.indexOf('\n', offset);
			const at = summary ? (newline < 0 ? original.length : newline) : offset;
			const before = summary ? '\n\n' : selection ? '\n' : '';
			const after = summary && /^\n[^\n]/.test(original.slice(at)) ? '\n' : '';
			const insert = before + text + after;
			editor.replaceRange(insert, at === offset ? end : editor.offsetToPos(at));
			editor.setCursor(editor.offsetToPos(at + before.length + text.length));
		},
	};
}

export type Target = ReturnType<typeof captureTarget>;
