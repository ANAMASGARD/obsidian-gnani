import { ButtonComponent, Modal, Notice, type App } from 'obsidian';
import type { Target } from '../commands/target';
import type { GnaniClient } from '../services/client';
import type { EvonRequest } from '../services/evon';
import { UserError } from '../services/errors';

export abstract class EvonModal extends Modal {
	protected closed = false;
	private pending?: AbortController;

	constructor(
		app: App,
		protected readonly client: GnaniClient,
		protected readonly target: Target | undefined,
		private readonly done: () => void,
	) {
		super(app);
		this.shouldRestoreSelection = false;
		this.modalEl.addClass('gnani-session', 'gnani-evon');
	}

	protected get busy() { return !!this.pending; }

	protected stop() { this.pending?.abort(); }

	protected async generate(request: EvonRequest) {
		if (this.closed || this.pending) return undefined;
		const controller = this.pending = new AbortController();
		try {
			const reply = await this.client.complete(request, controller.signal);
			if (!controller.signal.aborted) return reply;
		} catch (error) {
			if (!controller.signal.aborted) throw error;
		} finally {
			this.pending = undefined;
		}
		return undefined;
	}

	protected report(error: unknown) {
		if (!this.closed) new Notice(error instanceof UserError ? error.message : 'Unable to complete the request. Please try again.');
	}

	protected copyButton(row: HTMLElement, result: () => string) {
		new ButtonComponent(row).setButtonText('Copy').onClick(async () => {
			try {
				await navigator.clipboard.writeText(result());
				new Notice('Copied to clipboard.');
			} catch {
				new Notice('Select the text and copy it with your keyboard.');
			}
		});
	}

	protected write(text: string, replace = false) {
		if (!this.target || this.closed || this.busy) return;
		if (!text.trim()) {
			new Notice('Enter text first.');
			return;
		}
		try {
			if (replace) this.target.replace(text);
			else this.target.insert(text.trim(), true);
			this.close();
		} catch (error) {
			this.report(error);
		}
	}

	onClose() {
		this.closed = true;
		this.stop();
		this.contentEl.empty();
		this.done();
	}
}
