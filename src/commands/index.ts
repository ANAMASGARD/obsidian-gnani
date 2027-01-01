import { FuzzySuggestModal, MarkdownView, Notice, type Editor, type MarkdownFileInfo, type TFile } from 'obsidian';
import type GnaniPlugin from '../main';
import { GNANI_ICON } from '../components/logo';
import { ChatModal } from '../modals/chat';
import { WritingModal } from '../modals/writing';
import { WRITING_LIMIT } from '../services/evon';
import { Session, type Action } from '../modals/session';
import { GnaniClient } from '../services/client';
import { UserError } from '../services/errors';
import { settingsFrom } from '../settings/config';
import { captureTarget } from './target';

class AudioPicker extends FuzzySuggestModal<TFile> {
	pick?: (item: TFile) => void;
	dismiss?: () => void;

	getItems() {
		return this.app.vault.getFiles().filter(file => /^(wav|mp3|ogg|flac|m4a|aac|webm)$/i.test(file.extension));
	}

	getItemText(item: TFile) { return item.path; }
	onChooseItem(item: TFile) { this.pick?.(item); }
	onClose() {
		super.onClose();
		this.dismiss?.();
	}
}

export function registerCommands(plugin: GnaniPlugin) {
	const {app} = plugin;
	let active: Session | AudioPicker | ChatModal | WritingModal | undefined;
	let unloaded = false;
	const client = new GnaniClient(key);

	function key() {
		const {enabled, secret} = plugin.settings;
		if (!enabled) throw new UserError('Enable cloud processing in settings → Gnani AI.');
		const value = secret && app.secretStorage.getSecret(secret)?.trim();
		if (!value) throw new UserError('Select an API key in settings → Gnani AI.');
		return value;
	}

	function dismiss() { active = undefined; }

	function chat(ask: boolean) {
		if (active || unloaded) return;
		try {
			key();
			const view = app.workspace.activeEditor;
			const target = view?.file && view.editor ? captureTarget(app, view.editor, view) : undefined;
			active = new ChatModal(app, client, target, dismiss, ask);
			active.open();
		} catch (error) {
			new Notice(error instanceof UserError ? error.message : 'Unable to open Evon.');
		}
	}

	type EditorAction = Action | 'rewrite' | 'translate';

	function run(action: EditorAction, editor: Editor, view: MarkdownFileInfo) {
		if (active || unloaded) return;
		try {
			key();
			const target = captureTarget(app, editor, view);
			if (action === 'rewrite' || action === 'translate') {
				if (!target.selection) throw new UserError('Select text in your note first.');
				if (target.selection.length > WRITING_LIMIT) throw new UserError('Select up to 10,000 characters.');
				active = new WritingModal(app, client, target, dismiss, action, plugin.settings.translationLanguage);
				active.open();
				return;
			}
			if (action === 'read' || action === 'summarize') {
				if (!target.selection) throw new UserError('Select text in your note first.');
				const limit = action === 'read' ? 12000 : 24000;
				if (target.selection.length > limit) throw new UserError(`Select up to ${limit.toLocaleString()} characters.`);
			}
			const open = (file?: TFile) => {
				if (unloaded) return;
				active = new Session(app, client, settingsFrom(plugin.settings), target, action, dismiss, file);
				active.open();
			};

			if (action !== 'file') return open();
			const picker = new AudioPicker(app);
			picker.setPlaceholder('Choose audio to send to Gnani AI (up to 5 min, 25 MB)');
			picker.emptyStateText = 'Add a recording to this vault first.';
			picker.pick = open;
			picker.dismiss = () => {
				if (active === picker) active = undefined;
			};
			active = picker;
			picker.open();
		} catch (error) {
			new Notice(error instanceof UserError ? error.message : 'Check the Gnani AI settings and try again.');
		}
	}

	function add(id: string, name: string, action: EditorAction) {
		plugin.addCommand({id, name, editorCallback: (editor, view) => run(action, editor, view)});
	}
	add('voice-typing', 'Start voice typing', 'dictate');
	add('transcribe-file', 'Transcribe audio file', 'file');
	add('read-aloud', 'Read selection aloud', 'read');
	add('summarize', 'Summarize selection', 'summarize');

	add('rewrite', 'Rewrite selection', 'rewrite');
	add('translate', 'Translate selection', 'translate');
	plugin.addCommand({id: 'chat', name: 'Chat with Evon', callback: () => chat(false)});
	plugin.addCommand({id: 'ask-notes', name: 'Ask about notes', callback: () => chat(true)});

	plugin.addRibbonIcon(GNANI_ICON, 'Chat with Evon', () => chat(false));
	plugin.addRibbonIcon('mic', 'Start voice typing', () => {
		const view = app.workspace.getActiveViewOfType(MarkdownView);
		if (!view || view.getMode() !== 'source') {
			new Notice('Open a note in editing mode first.');
			return;
		}
		run('dictate', view.editor, view);
	});
	plugin.register(() => {
		unloaded = true;
		active?.close();
	});
}
