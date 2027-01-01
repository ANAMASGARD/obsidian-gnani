import { afterEach, expect, it, vi } from 'vitest';
import { Recorder } from '../src/audio/recorder';

afterEach(() => {
	vi.unstubAllGlobals();
});

it('reports microphone denial without exposing device errors', async () => {
	const getUserMedia = vi.fn().mockRejectedValue(new Error('Private details'));
	vi.stubGlobal('navigator', {mediaDevices: {getUserMedia}});
	await expect(new Recorder().start(vi.fn(), vi.fn())).rejects.toThrow(/^Microphone unavailable/);
});

it('releases a microphone that opens after cancel without submitting audio', async () => {
	const stop = vi.fn();
	const onAudio = vi.fn();
	const getUserMedia = vi.fn().mockResolvedValue({getTracks: () => [{stop}]});
	vi.stubGlobal('navigator', {mediaDevices: {getUserMedia}});
	const recorder = new Recorder();
	const open = recorder.start(vi.fn(), onAudio);
	recorder.dispose();
	await open;
	expect(stop).toHaveBeenCalledOnce();
	expect(onAudio).not.toHaveBeenCalled();
});
