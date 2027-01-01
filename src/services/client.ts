import { requestUrl } from 'obsidian';
import type { Preferences } from '../settings/config';
import { summaryRequest, type EvonRequest } from './evon';
import { httpError, UserError } from './errors';

const BASE_URL = 'https://api.vachana.ai';

// Obsidian cannot abort a dispatched request. Release the waiting command
// immediately on close and ignore any later response from the transport.
function waitFor(signal: AbortSignal, ms: number): Promise<void>;
function waitFor<T>(signal: AbortSignal, ms: number, task: Promise<T>): Promise<T>;
async function waitFor<T>(signal: AbortSignal, ms: number, task?: Promise<T>) {
	let timer: number | undefined;
	let cancel: (() => void) | undefined;
	const deadline = new Promise<void>((resolve, reject) => {
		cancel = () => reject(new DOMException('Cancelled', 'AbortError'));
		signal.addEventListener('abort', cancel, {once: true});
		timer = window.setTimeout(() => {
			if (task) reject(new UserError('Gnani AI took too long to respond.'));
			else resolve();
		}, ms);
	});
	try {
		return await (task ? Promise.race([task, deadline]) : deadline);
	} finally {
		window.clearTimeout(timer);
		if (cancel) signal.removeEventListener('abort', cancel);
	}
}

function readJson(text: string): unknown {
	try {
		return JSON.parse(text) as unknown;
	} catch {
		throw new UserError('Gnani AI returned an unreadable response.');
	}
}

export function transcriptFrom(data: unknown): string {
	const result = data as {success?: boolean; transcript?: unknown; truncated?: boolean} | null;
	if (result?.truncated) throw new UserError('Prisma cut the recording short. Try a shorter clip.');
	if (result?.success !== true || typeof result.transcript !== 'string') {
		throw new UserError('Prisma could not transcribe this clip.');
	}
	return result.transcript.trim();
}

export function completionFrom(data: unknown): string {
	const choice = (data as {choices?: {message?: {content?: unknown}; finish_reason?: string}[]} | null)?.choices?.[0];
	const text = choice?.message?.content;
	if (choice?.finish_reason !== 'stop' || typeof text !== 'string' || !text.trim()) {
		if (choice?.finish_reason === 'length') throw new UserError('Evon reached the reply limit. Try a shorter request.');
		if (choice?.finish_reason === 'content_filter') throw new UserError('Evon declined this request.');
		throw new UserError('Evon did not return a complete reply. Please try again.');
	}
	return text.trim();
}

export class GnaniClient {
	private nextRequest = 0;

	constructor(private readonly getKey: () => string) {}

	private async send(path: string, body: string | ArrayBuffer, signal: AbortSignal, contentType = 'application/json') {
		// Space out successive clips under the one-request-per-second plan.
		const wait = this.nextRequest - Date.now();
		signal.throwIfAborted();
		if (wait > 0) await waitFor(signal, wait);
		signal.throwIfAborted();
		const key = this.getKey();
		this.nextRequest = Date.now() + 1100;

		try {
			const response = await waitFor(signal, 90000, requestUrl({
				url: BASE_URL + path, method: 'POST', body, contentType,
				headers: { 'X-API-Key-ID': key }, throw: false,
			}));
			signal.throwIfAborted();
			if (response.status !== 200) throw httpError(response.status);
			return response;
		} catch (error) {
			signal.throwIfAborted();
			if (error instanceof UserError) throw error;
			throw new UserError('Could not reach Gnani AI. Check your connection.');
		}
	}

	async transcribe(wav: ArrayBuffer, language: string, signal: AbortSignal) {
		const form = new FormData();
		form.append('audio_file', new Blob([wav], {type: 'audio/wav'}), 'clip.wav');
		form.append('model', 'prisma-v3.0');
		form.append('language_code', language === 'auto' ? 'indic-auto' : language);
		// Let the platform encode the multipart boundary for Obsidian's binary transport.
		const multipart = new Response(form);
		const response = await this.send('/stt/v3', await multipart.arrayBuffer(), signal, multipart.headers.get('Content-Type')!);
		return transcriptFrom(readJson(response.text));
	}

	async speak(text: string, options: Preferences, signal: AbortSignal) {
		const response = await this.send('/api/v1/tts/inference', JSON.stringify({
			model: 'timbre-v3.0', text, voice: options.voice, language: options.language,
			speed: Number(options.speed), audio_config: { sample_rate: 24000, encoding: 'linear_pcm', container: 'wav' },
		}), signal);
		const wav = response.arrayBuffer;
		const header = new TextDecoder().decode(wav.slice(0, 12));
		if (wav.byteLength <= 44 || !header.startsWith('RIFF') || !header.endsWith('WAVE')) {
			throw new UserError('Timbre did not return playable audio.');
		}
		return wav;
	}

	async complete(request: EvonRequest, signal: AbortSignal) {
		const response = await this.send('/v1/chat/completions', JSON.stringify({
			...request, model: 'evon-v3.5', stream: false, reasoning_effort: 'none',
		}), signal);
		return completionFrom(readJson(response.text));
	}

	summarize(text: string, language: string, signal: AbortSignal) {
		return this.complete(summaryRequest(text, language), signal);
	}
}
