import type { App, Editor, MarkdownFileInfo } from 'obsidian';
import { expect, it, vi } from 'vitest';
import { captureTarget } from '../src/commands/target';

function note(selection: string, suffix = '') {
	const file = {};
	const end = {line: 0, ch: selection.length};
	const editor = {
		getValue: vi.fn(() => selection + suffix),
		getSelection: () => selection,
		getCursor: () => end,
		posToOffset: () => selection.length,
		offsetToPos: (ch: number) => ({line: 0, ch}),
		replaceRange: vi.fn(),
		setCursor: vi.fn(),
	};
	const view = {editor, file};
	const app = {workspace: {activeEditor: view}};
	const target = captureTarget(app as unknown as App, editor as unknown as Editor, view as unknown as MarkdownFileInfo);
	return {editor, end, view, target};
}

it('adds a summary after the original selection and before unrelated text', () => {
	const {target, editor, end} = note('First paragraph.', '\nFollowing paragraph.');
	expect(target.selection).toBe('First paragraph.');
	target.insert('Review', true);
	expect(editor.replaceRange).toHaveBeenCalledExactlyOnceWith('\n\nReview\n', end);
});

it('inserts voice typing at the captured cursor without replacing text', () => {
	const {target, editor, end} = note('', 'Later');
	target.insert('Hello', false);
	expect(editor.replaceRange).toHaveBeenCalledExactlyOnceWith('Hello', end);
	expect(editor.setCursor).toHaveBeenCalledWith({line: 0, ch: 5});
});

it('refuses to write to a changed note or a different file', () => {
	const {target, editor, view} = note('Hello');
	editor.getValue.mockReturnValueOnce('Edited externally');
	expect(() => target.insert('Result', true)).toThrow(/note changed/);
	view.file = {};
	expect(() => target.insert('Result', true)).toThrow(/note changed/);
	expect(editor.replaceRange).not.toHaveBeenCalled();
});

it('uses only a captured selection for Q&A and protects replacements from stale edits', () => {
	const {target, editor} = note('  selected  ', 'private');
	expect(target.source().text).toBe('  selected  ');
	target.replace('edited');
	expect(editor.replaceRange.mock.calls[0]?.[0]).toBe('  edited  ');
	editor.getValue.mockReturnValueOnce('Changed');
	expect(() => target.replace('other')).toThrow(/note changed/);
	expect(editor.replaceRange).toHaveBeenCalledOnce();
});

it('inserts below the whole line when a question covers part of a sentence', () => {
	const {target, editor} = note('First', ' sentence.');
	target.insert('Answer', true);
	expect(editor.replaceRange).toHaveBeenCalledExactlyOnceWith('\n\nAnswer', {line: 0, ch: 15});
});
