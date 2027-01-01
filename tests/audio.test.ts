import { expect, it } from 'vitest';
import { splitAudio, toWav } from '../src/audio/pcm';
import { splitSpeech } from '../src/audio/text';
import { settingsFrom, VOICES } from '../src/settings/config';

it('defaults to offline and discards unrelated or invalid settings', () => {
	const config = settingsFrom({ enabled: 'true', secret: 'invalid id', apiKey: 'discard', speed: '3', voice: 'unlisted', language: 'constructor' });
	expect(config).toEqual(settingsFrom(null));
	expect(config.enabled).toBe(false);
	expect(config).not.toHaveProperty('apiKey');
	expect(VOICES).toHaveLength(34);
	expect(settingsFrom({enabled: true, secret: 'gnani-demo', voice: 'Arko'})).toMatchObject({enabled: true, secret: 'gnani-demo', voice: 'Arko'});
});

it('encodes mono 16 kHz little-endian PCM and clamps out-of-range samples', () => {
	const wav = toWav(Float32Array.from([-2, 0, 1.2]));
	const view = new DataView(wav);
	expect(wav.byteLength).toBe(50);
	expect(view.getUint32(4, true)).toBe(42);
	expect(view.getUint16(22, true)).toBe(1);
	expect(view.getUint32(24, true)).toBe(16000);
	expect(view.getUint32(40, true)).toBe(6);
	expect([44, 46, 48].map(i => view.getInt16(i, true))).toEqual([-32768, 0, 32767]);
});

it('splits at quiet sections without dropping or duplicating samples', () => {
	const rate = 16000;
	const source = new Float32Array(rate * 70).fill(0.25);
	source.fill(0, rate * 25, rate * 25 + 800);
	const clips = splitAudio(source);
	expect(clips).toHaveLength(3);
	expect(clips[0]?.length).toBe(rate * 25 + 400);
	let offset = 0;
	for (const clip of clips) {
		expect(clip.buffer).toBe(source.buffer);
		expect(clip.byteOffset).toBe(offset);
		expect(clip.length).toBeLessThan(30 * rate);
		offset += clip.byteLength;
	}
	expect(offset).toBe(source.byteLength);
});

it('splits long speech at sentence breaks and keeps Unicode code points intact', () => {
	const sentence = 'हर शनिवार बगीचे में मिलते हैं।';
	expect(splitSpeech(sentence + ' ' + sentence, sentence.length + 3)).toEqual([sentence, sentence]);
	const long = 'a'.repeat(1899) + '🌱'.repeat(1010);
	const chunks = splitSpeech(long);
	expect(chunks.join('')).toBe(long);
	for (const chunk of chunks) {
		expect(chunk.length).toBeLessThanOrEqual(1900);
		expect(new TextDecoder().decode(new TextEncoder().encode(chunk))).toBe(chunk);
	}
});
