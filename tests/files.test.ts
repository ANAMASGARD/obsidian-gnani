import { afterEach, expect, it, vi } from 'vitest';
import { checkFile, decodeClips, MAX_BYTES } from '../src/audio/pcm';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

it('rejects empty or oversized files before opening a media element', async () => {
	const {signal} = new AbortController();
	await expect(checkFile(new ArrayBuffer(0), signal)).rejects.toThrow(/empty/);
	await expect(checkFile(new ArrayBuffer(MAX_BYTES + 1), signal)).rejects.toThrow(/25 MB/);
});

it('checks compressed audio duration and releases the local URL', async () => {
	vi.useFakeTimers();
	vi.stubGlobal('window', globalThis);
	vi.stubGlobal('Audio', class {
		duration = 3600;
		onloadedmetadata?: () => void;
		set src(_url: string) { this.onloadedmetadata?.(); }
		removeAttribute = vi.fn();
		load = vi.fn();
	});
	const release = vi.spyOn(URL, 'revokeObjectURL');
	await expect(checkFile(new ArrayBuffer(10), new AbortController().signal)).rejects.toThrow(/five minutes/);
	expect(release).toHaveBeenCalledOnce();
	expect(vi.getTimerCount()).toBe(0);
});

it('checks actual duration and downmixes stereo recordings before upload', async () => {
	const decodeAudioData = vi.fn().mockResolvedValueOnce({duration: 304}).mockResolvedValueOnce({
		duration: 1, length: 16000, numberOfChannels: 2,
		getChannelData: (channel: number) => new Float32Array(16000).fill(channel * 0.5),
	}).mockRejectedValueOnce(new Error('Broken file'));
	vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = decodeAudioData; });
	const audio = new ArrayBuffer(12);
	await expect(decodeClips(audio)).rejects.toThrow(/five minutes/);
	const [clip] = await decodeClips(audio);
	expect(clip?.length).toBe(16000);
	expect(clip?.[1243]).toBe(0.25);
	await expect(decodeClips(audio)).rejects.toThrow(/decode/);
});
