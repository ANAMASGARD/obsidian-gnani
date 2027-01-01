import { UserError } from '../services/errors';

const RATE = 16000;
export const MAX_SECONDS = 300;
export const MAX_BYTES = 25 * 1024 * 1024;

// Encode raw samples without copying the source container's name or metadata.
export function toWav(samples: Float32Array): ArrayBuffer {
	const buffer = new ArrayBuffer(44 + samples.length * 2);
	const view = new DataView(buffer);
	const bytes = new Uint8Array(buffer);
	const tag = (offset: number, text: string) => bytes.set(new TextEncoder().encode(text), offset);
	tag(0, 'RIFF');
	view.setUint32(4, buffer.byteLength - 8, true);
	tag(8, 'WAVEfmt ');
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, RATE, true);
	view.setUint32(28, RATE * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	tag(36, 'data');
	view.setUint32(40, samples.length * 2, true);
	samples.forEach((sample, i) => {
		const value = Math.max(-1, Math.min(1, sample));
		view.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true);
	});
	return buffer;
}

// Prefer a quiet 50 ms window before each REST limit. Never skip or overlap samples.
export function splitAudio(samples: Float32Array): Float32Array[] {
	const parts: Float32Array[] = [];
	let start = 0;
	while (samples.length - start > RATE * 29) {
		let best = Infinity;
		let end = start + RATE * 28;
		for (let i = start + RATE * 24; i < start + RATE * 29; i += 800) {
			let energy = 0;
			for (const value of samples.subarray(i, i + 800)) energy += value * value;
			if (energy <= best) {
				best = energy;
				end = i + 400;
			}
		}
		parts.push(samples.subarray(start, end));
		start = end;
	}
	parts.push(samples.subarray(start));
	return parts;
}

function checkDuration(seconds: number) {
	if (seconds > MAX_SECONDS + 0.5) throw new UserError('Choose an audio clip up to five minutes long.');
	if (seconds < 0.1) throw new UserError('The recording is too short. Try again.');
}

// A small compressed file may expand to hours of PCM. Check its container
// before decoding, then enforce the limit again on the actual samples.
export async function checkFile(audio: ArrayBuffer, signal: AbortSignal) {
	if (!audio.byteLength) throw new UserError('The selected file is empty.');
	if (audio.byteLength > MAX_BYTES) throw new UserError('Choose a file up to 25 MB.');
	signal.throwIfAborted();
	const media = new Audio();
	const url = URL.createObjectURL(new Blob([audio]));
	let timer: number | undefined;
	let finish: (() => void) | undefined;
	try {
		await new Promise<void>(resolve => {
			finish = resolve;
			media.preload = 'metadata';
			media.onloadedmetadata = media.onerror = finish;
			signal.addEventListener('abort', finish, {once: true});
			timer = window.setTimeout(finish, 5000);
			media.src = url;
		});
		signal.throwIfAborted();
		// WebM recordings can omit duration metadata.
		if (Number.isFinite(media.duration)) checkDuration(media.duration);
	} finally {
		window.clearTimeout(timer);
		if (finish) signal.removeEventListener('abort', finish);
		media.onloadedmetadata = media.onerror = null;
		media.removeAttribute('src');
		media.load();
		URL.revokeObjectURL(url);
	}
}

export async function decodeClips(audio: ArrayBuffer) {
	const context = new OfflineAudioContext(1, 1, RATE);
	const decoded = await context.decodeAudioData(audio).catch(() => {
		throw new UserError('Cannot decode this recording. Try a WAV or MP3 file.');
	});
	checkDuration(decoded.duration);
	const mono = new Float32Array(decoded.length);
	for (let i = 0; i < decoded.numberOfChannels; i++) {
		decoded.getChannelData(i).forEach((sample, index) => {
			mono[index] = mono[index]! + sample / decoded.numberOfChannels;
		});
	}
	return splitAudio(mono);
}
