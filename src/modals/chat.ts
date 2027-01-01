import { ButtonComponent, type App, type TFile } from 'obsidian';
import { addLogo } from '../components/logo';
import type { GnaniClient } from '../services/client';
import type { Target } from '../commands/target';
import {
	chatRequest, checkSources, MAX_SOURCES, QUESTION_LIMIT, recentHistory,
	type Exchange, type Source,
} from '../services/evon';
import { EvonModal } from './evon';
import { NotePicker, readSource } from './sources';

export class ChatModal extends EvonModal {
	private history: Exchange[] = [];
	private sources: Source[] = [];
	private picker?: NotePicker;
	private reading = false;
	private attachments!: HTMLElement;
	private log!: HTMLElement;
	private prompt!: HTMLTextAreaElement;
	private send!: ButtonComponent;
	private reset!: ButtonComponent;
	private add!: ButtonComponent;
	private hint!: HTMLElement;

	constructor(app: App, client: GnaniClient, target: Target | undefined, done: () => void, ask: boolean) {
		super(app, client, target, done);
		if (ask && target) {
			this.sources.push(target.source());
			checkSources(this.sources);
		}
	}

	open() {
		super.open();
		this.prompt.focus();
	}

	onOpen() {
		this.modalEl.addClass('gnani-chat');
		const toolbar = this.contentEl.createDiv({cls: 'gnani-controls'});
		const model = toolbar.createDiv({cls: 'gnani-model'});
		addLogo(model, 'Gnani AI');
		model.createSpan({text: 'Evon v3.5'});
		this.add = new ButtonComponent(toolbar).setButtonText('Add note').onClick(() => {
			this.picker = new NotePicker(this.app, this.sources, file => { void this.attach(file); });
			this.picker.open();
		});
		this.reset = new ButtonComponent(toolbar).setButtonText('New chat').onClick(() => {
			this.history = [];
			this.sources = [];
			this.prompt.value = '';
			this.render();
			this.prompt.focus();
		});
		this.attachments = this.contentEl.createDiv({cls: 'gnani-sources'});
		this.log = this.contentEl.createDiv({cls: 'gnani-log', attr: {role: 'log', 'aria-label': 'Conversation'}});
		this.prompt = this.contentEl.createEl('textarea', {cls: 'gnani-prompt', attr: {
			'aria-label': 'Message Evon', rows: '3', maxlength: String(QUESTION_LIMIT),
		}});
		this.prompt.onkeydown = e => {
			if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
				e.preventDefault();
				e.stopPropagation();
				void this.submit();
			}
		};
		const row = this.contentEl.createDiv({cls: 'gnani-controls'});
		this.hint = row.createDiv({cls: 'gnani-hint'});
		this.send = new ButtonComponent(row).setCta().onClick(() => {
			if (this.busy) this.stop();
			else void this.submit();
		});
		this.render();
	}

	private async attach(file: TFile) {
		if (this.closed || this.busy || this.reading || this.history.length) return;
		this.reading = true;
		this.render();
		try {
			const source = await readSource(this.app, file);
			if (this.closed) return;
			checkSources([...this.sources, source]);
			this.sources.push(source);
		} catch (error) {
			this.report(error);
		} finally {
			this.reading = false;
			if (!this.closed) {
				this.render();
				this.prompt.focus();
			}
		}
	}

	private render() {
		const locked = this.busy || this.reading;
		const started = this.history.length > 0;
		const grounded = this.sources.length > 0;
		this.setTitle(grounded ? 'Ask about notes' : 'Chat with Evon');
		this.add.setDisabled(locked || started || this.sources.length >= MAX_SOURCES);
		this.reset.setDisabled(locked || !(started || grounded));
		this.send.setDisabled(this.reading).setButtonText(this.busy ? 'Stop' : 'Send');
		this.prompt.disabled = locked;
		this.prompt.placeholder = grounded ? 'Ask a question about the attached text…' : 'Message Evon…';
		this.attachments.empty();
		this.sources.forEach((source, index) => {
			const row = this.attachments.createDiv({cls: 'gnani-source-row'});
			const preview = row.createEl('details', {cls: 'gnani-source'});
			const name = source.selection ? 'Selection · ' + source.path : source.path;
			preview.createEl('summary', {text: `[${index + 1}] ${name} · ${source.text.length.toLocaleString()} characters`});
			preview.createDiv({cls: 'gnani-excerpt', text: source.text});
			if (!started && !locked) {
				new ButtonComponent(row).setButtonText('Remove').onClick(() => {
					this.sources.splice(index, 1);
					this.render();
				});
			}
		});
		this.log.empty();
		if (!started && !this.busy) {
			const intro = this.log.createDiv({cls: 'gnani-intro'});
			intro.createEl('strong', {text: grounded ? 'Check the sources above' : 'Start a conversation'});
			intro.createDiv({text: grounded
				? 'Expand a note to preview the exact text sent with each question. Start a new chat to change sources.'
				: 'No notes are attached. Add a note for answers based on its contents, or ask a general question.'});
		}
		for (const pair of this.history) {
			this.message('You', pair.question);
			const reply = this.message('Evon', pair.answer);
			const actions = reply.createDiv({cls: 'gnani-actions'});
			this.copyButton(actions, () => pair.answer);
			if (this.target) {
				new ButtonComponent(actions).setButtonText('Insert below').setDisabled(locked)
					.onClick(() => this.write(this.withReferences(pair.answer)));
			}
		}
		if (this.busy) {
			this.message('You', this.prompt.value.trim());
			this.log.createDiv({cls: 'gnani-detail', text: 'Waiting for Evon…'});
		}
		const count = recentHistory(this.history).length;
		const context = count ? ` and ${count} prior ${count === 1 ? 'exchange' : 'exchanges'}` : '';
		this.hint.setText(`Sends your message${grounded ? ', attached text' : ''}${context} to Gnani AI. Shift+Enter adds a line.`);
		this.log.scrollTop = this.log.scrollHeight;
	}

	private withReferences(answer: string) {
		const references = this.sources.flatMap((source, i) => {
			if (!answer.includes(`[${i + 1}]`)) return [];
			const file = this.app.vault.getFileByPath(source.path);
			const link = file ? this.app.fileManager.generateMarkdownLink(file, this.app.workspace.getActiveFile()?.path ?? '') : source.path;
			return [`- Source [${i + 1}] · ${link}`];
		});
		return references.length ? answer + '\n\n' + references.join('\n') : answer;
	}

	private message(who: string, text: string) {
		const block = this.log.createDiv({cls: who === 'You' ? 'gnani-message gnani-user' : 'gnani-message'});
		block.createDiv({cls: 'gnani-byline', text: who});
		block.createDiv({cls: 'gnani-body', text});
		return block;
	}

	private async submit() {
		const question = this.prompt.value.trim();
		if (!question || this.closed || this.busy || this.reading) return;
		try {
			const pending = this.generate(chatRequest(question, this.history, this.sources));
			this.render();
			const answer = await pending;
			if (answer && !this.closed) {
				this.history.push({question, answer});
				this.prompt.value = '';
			}
		} catch (error) {
			this.report(error);
		} finally {
			if (!this.closed) {
				this.render();
				this.prompt.focus();
			}
		}
	}

	onClose() {
		this.picker?.close();
		this.history = [];
		this.sources = [];
		if (this.prompt) this.prompt.onkeydown = null;
		super.onClose();
	}
}
