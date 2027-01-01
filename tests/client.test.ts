import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { RequestUrlParam } from 'obsidian';
import { GnaniClient, completionFrom, transcriptFrom } from '../src/services/client';
import { settingsFrom } from '../src/settings/config';
import { toWav } from '../src/audio/pcm';

const { send } = vi.hoisted(() => ({
	send: vi.fn<(args: RequestUrlParam) => Promise<{status: number; text?: string; arrayBuffer?: ArrayBuffer}>>(),
}));
vi.mock('obsidian', () => ({ requestUrl: send }));

const controller = new AbortController();
const client = () => new GnaniClient(() => 'example');
const wav = toWav(new Float32Array(1600));

beforeEach(() => {
	send.mockReset();
	vi.stubGlobal('window', globalThis);
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

it('sends Prisma a generic PCM WAV with the correct multipart boundary', async () => {
	send.mockResolvedValue({status: 200, text: '{"success":true,"transcript":" नमस्ते "}'});
	expect(await client().transcribe(wav, 'auto', controller.signal)).toBe('नमस्ते');
	const req = send.mock.calls[0]![0];
	expect(req).toMatchObject({
		url: 'https://api.vachana.ai/stt/v3', method: 'POST', headers: {'X-API-Key-ID': 'example'},
	});
	const form = await new Response(req.body, {headers: {'Content-Type': req.contentType!}}).formData();
	expect(form.get('model')).toBe('prisma-v3.0');
	expect(form.get('language_code')).toBe('indic-auto');
	const audio = form.get('audio_file') as File;
	expect(audio.name).toBe('clip.wav');
	expect(await audio.arrayBuffer()).toEqual(wav);
	expect([...form.keys()]).toEqual(['audio_file', 'model', 'language_code']);
});

it('selects Timbre v3 and validates binary audio', async () => {
	send.mockResolvedValueOnce({status: 200, arrayBuffer: wav}).mockResolvedValueOnce({status: 200, arrayBuffer: new ArrayBuffer(60)});
	const opts = settingsFrom({voice: 'Arko', speed: '1.2', language: 'hi-IN'});
	expect(await client().speak('नमस्ते', opts, controller.signal)).toBe(wav);
	const req = send.mock.calls[0]![0];
	expect(req.url).toBe('https://api.vachana.ai/api/v1/tts/inference');
	expect(JSON.parse(req.body as string)).toMatchObject({
		model: 'timbre-v3.0', text: 'नमस्ते', language: 'hi-IN', voice: 'Arko', speed: 1.2,
		audio_config: {container: 'wav', sample_rate: 24000},
	});
	await expect(client().speak('Sample', opts, controller.signal)).rejects.toThrow(/playable/);
});

it('only returns the final Evon answer, with the requested output language', async () => {
	send.mockResolvedValue({status: 200, text: JSON.stringify({
		choices: [{finish_reason: 'stop', message: {content: 'Summary', reasoning: 'ignored'}}],
	})});
	expect(await client().summarize('Note', 'ta-IN', controller.signal)).toBe('Summary');
	const req = send.mock.calls[0]![0];
	expect(req.url).toBe('https://api.vachana.ai/v1/chat/completions');
	expect(JSON.parse(req.body as string)).toMatchObject({
		model: 'evon-v3.5', reasoning_effort: 'none', stream: false,
		messages: [{role: 'system', content: expect.stringContaining('Tamil') as unknown}, {role: 'user', content: 'Note'}],
	});
});

it('distinguishes silence from failed, truncated or malformed responses', () => {
	expect(transcriptFrom({success: true, transcript: ''})).toBe('');
	expect(() => transcriptFrom({success: false})).toThrow();
	expect(() => transcriptFrom({success: true, truncated: true, transcript: 'partial'})).toThrow();
	expect(() => completionFrom({choices: [{finish_reason: 'length', message: {content: 'partial'}}]})).toThrow();
	expect(() => completionFrom(null)).toThrow();
});

it.each([401, 403, 429, 500])('does not expose the server error body for status %i', async status => {
	send.mockResolvedValue({status, text: 'sensitive details'});
	await expect(client().summarize('Note', 'auto', controller.signal)).rejects.toThrow(/^(?!.*sensitive)/);
});

it('paces requests and stops subsequent uploads on cancellation', async () => {
	vi.useFakeTimers();
	const abort = new AbortController();
	const api = client();
	send.mockResolvedValue({status: 200, arrayBuffer: wav});
	await api.speak('First', settingsFrom(null), abort.signal);
	const second = api.speak('Second', settingsFrom(null), abort.signal);
	const result = expect(second).rejects.toThrow();
	abort.abort();
	await vi.advanceTimersByTimeAsync(1200);
	await result;
	expect(send).toHaveBeenCalledOnce();
});

it('clears its timeout immediately when a waiting command is dismissed', async () => {
	vi.useFakeTimers();
	const abort = new AbortController();
	send.mockReturnValueOnce(new Promise(() => undefined));
	const pending = client().summarize('Draft', 'auto', abort.signal);
	expect(vi.getTimerCount()).toBe(1);
	abort.abort();
	await expect(pending).rejects.toMatchObject({name: 'AbortError'});
	expect(vi.getTimerCount()).toBe(0);
});

it('reports a timeout when the service does not reply', async () => {
	vi.useFakeTimers();
	send.mockReturnValueOnce(new Promise(() => undefined));
	const result = expect(client().summarize('Draft', 'en-IN', controller.signal)).rejects.toThrow(/too long/);
	await vi.advanceTimersByTimeAsync(90001);
	await result;
	expect(vi.getTimerCount()).toBe(0);
});
