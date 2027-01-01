import { ButtonComponent, DropdownComponent, type App } from 'obsidian';
import type { Target } from '../commands/target';
import type { GnaniClient } from '../services/client';
import { STYLES, writingRequest, type WritingTask } from '../services/evon';
import { EVON_LANGUAGES } from '../settings/config';
import { EvonModal } from './evon';

export class WritingModal extends EvonModal {
	private readonly original: string;
	private option!: DropdownComponent;
	private instruction?: HTMLTextAreaElement;
	private submit!: ButtonComponent;
	private result!: HTMLElement;
	private readonly label: string;

	constructor(app: App, client: GnaniClient, target: Target, done: () => void,
		private readonly mode: WritingTask['kind'], private readonly language: string) {
		super(app, client, target, done);
		this.original = target.selection;
		this.label = mode === 'translate' ? 'Translate' : 'Rewrite';
	}

	onOpen() {
		const translating = this.mode === 'translate';
		this.setTitle(this.label + ' selection');
		this.contentEl.createDiv({cls: 'gnani-detail', text: 'Evon v3.5 · Only the selection and your instructions go to Gnani AI.'});
		const preview = this.contentEl.createEl('details', {cls: 'gnani-source'});
		preview.open = true;
		preview.createEl('summary', {text: 'Original selection'});
		preview.createDiv({cls: 'gnani-excerpt', text: this.original});
		const controls = this.contentEl.createDiv({cls: 'gnani-controls'});
		const label = controls.createEl('label', {text: translating ? 'Translate into' : 'Writing style'});
		this.option = new DropdownComponent(label)
			.addOptions(translating ? EVON_LANGUAGES : STYLES)
			.setValue(translating ? this.language : 'clarity');
		this.submit = new ButtonComponent(controls).setButtonText(this.label).setCta().onClick(() => this.run());
		if (!translating) {
			this.instruction = this.contentEl.createEl('textarea', {cls: 'gnani-prompt', attr: {
				'aria-label': 'Rewrite instructions', placeholder: 'Additional instructions, e.g. “Use two bullet points”', maxlength: '1000', rows: '2',
			}});
		}
		this.result = this.contentEl.createDiv({attr: {'aria-live': 'polite'}});
	}

	private async run() {
		if (this.busy || this.closed) return;
		try {
			const value = this.option.getValue();
			const task: WritingTask = this.mode === 'translate'
				? {kind: 'translate', language: value}
				: {kind: 'rewrite', style: value, instruction: this.instruction?.value ?? ''};
			const request = writingRequest(this.original, task);
			this.submit.setDisabled(true);
			this.option.setDisabled(true);
			if (this.instruction) this.instruction.disabled = true;
			const waiting = this.result.createDiv({cls: 'gnani-controls'});
			waiting.createSpan({text: 'Waiting for Evon…'});
			new ButtonComponent(waiting).setButtonText('Stop').onClick(() => this.stop());
			const reply = await this.generate(request).finally(() => waiting.remove());
			if (reply && !this.closed) this.review(reply);
		} catch (error) {
			this.report(error);
		} finally {
			if (!this.closed) {
				this.submit.setDisabled(false);
				this.option.setDisabled(false);
				if (this.instruction) this.instruction.disabled = false;
			}
		}
	}

	private review(text: string) {
		this.result.empty();
		this.submit.setButtonText('Try again');
		this.result.createDiv({cls: 'gnani-subhead', text: 'Review and edit'});
		const area = this.result.createEl('textarea', {cls: 'gnani-result', attr: {'aria-label': 'Edit result'}});
		area.rows = Math.min(10, Math.max(4, Math.ceil(text.length / 60) + 1));
		area.value = text;
		const row = this.result.createDiv({cls: 'gnani-actions'});
		this.copyButton(row, () => area.value);
		new ButtonComponent(row).setButtonText('Replace selection').onClick(() => this.write(area.value, true));
		new ButtonComponent(row).setButtonText('Insert below').setCta().onClick(() => this.write(area.value));
		area.focus();
		row.scrollIntoView({block: 'nearest'});
	}
}
