import { ButtonComponent, Modal, Notice, setIcon, type App, type TFile } from 'obsidian';
import { checkFile, decodeClips, MAX_BYTES, toWav } from '../audio/pcm';
import { clock, Recorder } from '../audio/recorder';
import { splitSpeech } from '../audio/text';
import type { Target } from '../commands/target';
import type { GnaniClient } from '../services/client';
import { UserError } from '../services/errors';
import type { Preferences } from '../settings/config';

export type Action = 'dictate' | 'file' | 'summarize' | 'read';

export class Session extends Modal {
	private readonly controller = new AbortController();
	private readonly signal = this.controller.signal;
	private readonly recorder = new Recorder();
	private player?: HTMLAudioElement;
	private url?: string;

	constructor(
		app: App,
		private readonly client: GnaniClient,
		private readonly settings: Preferences,
		private readonly target: Target,
		private readonly action: Action,
		private readonly done: () => void,
		private readonly file?: TFile,
	) {
		super(app);
		this.shouldRestoreSelection = false;
		this.modalEl.addClass('gnani-session');
	}

	async onOpen() {
		try {
			switch (this.action) {
				case 'dictate':
					await this.record();
					break;
				case 'file': {
					if (!this.file || this.file.stat.size > MAX_BYTES) {
						throw new UserError('Choose a file up to 25 MB.');
					}
					this.status('Opening audio', this.file.name);
					const data = await this.app.vault.readBinary(this.file);
					await checkFile(data, this.signal);
					await this.transcribe(data);
					break;
				}
				case 'summarize': {
					this.status('Summarizing selection', 'Evon v3.5');
					const result = await this.client.summarize(this.target.selection, this.settings.summaryLanguage, this.signal);
					this.review(result);
					break;
				}
				case 'read':
					await this.play(splitSpeech(this.target.selection), 0);
			}
		} catch (error) {
			this.fail(error);
		}
	}

	private status(title: string, detail: string) {
		this.signal.throwIfAborted();
		this.setTitle(title);
		this.contentEl.empty();
		this.contentEl.createDiv({cls: 'gnani-detail', text: detail});
		this.contentEl.createEl('progress', {cls: 'gnani-progress', attr: {'aria-label': title}});
	}

	private fail(error: unknown) {
		if (this.signal.aborted) return;
		const message = error instanceof UserError ? error.message : 'Could not complete this command. Please try again.';
		this.close();
		new Notice(message, 7000);
	}

	private actions() {
		const row = this.contentEl.createDiv({cls: 'gnani-actions'});
		new ButtonComponent(row).setButtonText('Cancel').onClick(() => this.close());
		return row;
	}

	private async record() {
		this.status('Starting microphone', 'Prisma v3.0');
		const levels = Array<number>(68).fill(0);
		const waveform = this.contentEl.createEl('canvas', {cls: 'gnani-wave'});
		waveform.width = 1088;
		waveform.height = 168;
		const ctx = waveform.getContext('2d');
		const time = this.contentEl.createDiv({cls: 'gnani-time', text: '00:00'});
		await this.recorder.start((elapsed, volume) => {
			time.setText(clock(elapsed));
			if (!ctx) return;
			levels.shift();
			levels.push(volume);
			ctx.clearRect(0, 0, waveform.width, waveform.height);
			ctx.fillStyle = getComputedStyle(waveform).color;
			levels.forEach((level, index) => {
				const height = Math.max(6, level * 160);
				ctx.beginPath();
				ctx.roundRect(index * 16 + 4, 84 - height / 2, 8, height, 4);
				ctx.fill();
			});
		}, blob => {
			if (!blob) {
				this.fail(new UserError('No audio was recorded.'));
				return;
			}
			void blob.arrayBuffer().then(bytes => this.transcribe(bytes)).catch(error => this.fail(error));
		});
		if (this.signal.aborted) return;
		this.setTitle('Voice typing');
		this.contentEl.querySelector('progress')?.remove();
		this.contentEl.querySelector('.gnani-detail')?.setText('Recording • Prisma v3.0 • Sends at five minutes');
		new ButtonComponent(this.actions()).setButtonText('Stop and transcribe').setCta().onClick(() => this.recorder.stop());
	}

	private async transcribe(audio: ArrayBuffer) {
		this.status('Preparing audio', 'Prisma v3.0');
		const clips = await decodeClips(audio);
		const parts: string[] = [];
		for (const [i, clip] of clips.entries()) {
			this.status('Transcribing audio', `Prisma v3.0 · Clip ${i + 1} of ${clips.length}`);
			const transcript = await this.client.transcribe(toWav(clip), this.settings.language, this.signal);
			if (transcript) parts.push(transcript);
		}
		if (!parts.length) throw new UserError('No speech detected. Check the recording and speech language.');
		this.review(parts.join(' '));
	}

	private review(text: string) {
		this.signal.throwIfAborted();
		const summary = this.action === 'summarize';
		this.setTitle(summary ? 'Review summary' : 'Review transcript');
		this.contentEl.empty();
		this.contentEl.createDiv({cls: 'gnani-detail', text: summary ? 'Evon v3.5' : 'Prisma v3.0'});
		const area = this.contentEl.createEl('textarea', {cls: 'gnani-result', attr: {'aria-label': 'Edit result'}});
		area.value = text;
		area.rows = Math.max(4, Math.min(12, Math.ceil(text.length / 54) + 1));
		const row = this.actions();
		new ButtonComponent(row).setButtonText('Copy').onClick(async () => {
			try {
				await navigator.clipboard.writeText(area.value);
				new Notice('Copied to clipboard.');
			} catch {
				area.select();
				new Notice('Use your keyboard to copy the selected text.');
			}
		});
		new ButtonComponent(row).setButtonText(summary ? 'Insert below' : 'Insert transcript').setCta().onClick(() => {
			if (!area.value.trim()) return;
			try {
				this.target.insert(area.value.trim(), summary);
				this.close();
			} catch (error) {
				new Notice(error instanceof UserError ? error.message : 'Could not insert. Copy the result instead.');
			}
		});
	}

	private async play(parts: string[], index: number) {
		const part = parts[index];
		if (!part) return;
		const details = `Timbre v3.0 · ${this.settings.voice}` + (parts.length > 1 ? ` · ${index + 1} of ${parts.length}` : '');
		this.status('Generating speech', details);
		const wav = await this.client.speak(part, this.settings, this.signal);
		this.signal.throwIfAborted();
		this.releaseAudio();
		this.setTitle('Read aloud');
		this.contentEl.querySelector('progress')?.remove();
		const quote = this.contentEl.createDiv({cls: 'gnani-quote'});
		setIcon(quote.createSpan(), 'audio-lines');
		quote.createSpan({text: part});
		const player = this.player = this.contentEl.createEl('audio', {cls: 'gnani-player'});
		player.controls = true;
		this.url = URL.createObjectURL(new Blob([wav], {type: 'audio/wav'}));
		player.src = this.url;
		player.onended = () => {
			if (index + 1 < parts.length) void this.play(parts, index + 1).catch(error => this.fail(error));
		};
		player.onerror = () => this.fail(new UserError('Unable to play this recording.'));
		await player.play().catch(() => {
			if (!this.signal.aborted) new Notice('Select play to start listening.');
		});
	}

	private releaseAudio() {
		if (this.player) {
			this.player.onended = this.player.onerror = null;
			this.player.pause();
			this.player.removeAttribute('src');
		}
		if (this.url) URL.revokeObjectURL(this.url);
		this.player = undefined;
		this.url = undefined;
	}

	onClose() {
		this.controller.abort();
		this.recorder.dispose();
		this.releaseAudio();
		this.contentEl.empty();
		this.done();
	}
}
