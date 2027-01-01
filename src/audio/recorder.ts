import { UserError } from '../services/errors';
import { MAX_SECONDS } from './pcm';

export function clock(seconds: number) {
	return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(n => String(n).padStart(2, '0')).join(':');
}

export class Recorder {
	private recorder?: MediaRecorder;
	private stream?: MediaStream;
	private context?: AudioContext;
	private tick?: number;
	private stopped = false;

	async start(onMeter: (elapsed: number, volume: number) => void, onStop: (blob: Blob | null) => void) {
		const stream = await navigator.mediaDevices.getUserMedia({audio: {
			channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false,
		}}).catch(() => {
			throw new UserError('Microphone unavailable. Check microphone permissions and try again.');
		});
		this.stream = stream;
		if (this.stopped) {
			this.dispose();
			return;
		}

		try {
			const recorder = this.recorder = new MediaRecorder(stream);
			const chunks: Blob[] = [];
			recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
			recorder.onstop = () => {
				this.dispose();
				onStop(chunks.length ? new Blob(chunks, {type: recorder.mimeType}) : null);
			};
			recorder.onerror = () => {
				this.dispose();
				onStop(null);
			};

			const context = this.context = new AudioContext();
			const analyser = context.createAnalyser();
			analyser.fftSize = 1024;
			context.createMediaStreamSource(stream).connect(analyser);
			const frame = new Float32Array(analyser.fftSize);
			const start = performance.now();
			recorder.start();
			this.tick = window.setInterval(() => {
				const elapsed = (performance.now() - start) / 1000;
				if (elapsed >= MAX_SECONDS) {
					this.stop();
					return;
				}
				analyser.getFloatTimeDomainData(frame);
				const rms = Math.sqrt(frame.reduce((sum, v) => sum + v * v, 0) / frame.length);
				onMeter(elapsed, Math.min(1, Math.sqrt(rms * 6)));
			}, 75);
		} catch {
			this.dispose();
			throw new UserError('Could not start recording on this device.');
		}
	}

	stop() {
		if (this.recorder?.state === 'recording') this.recorder.stop();
		window.clearInterval(this.tick);
	}

	dispose() {
		this.stopped = true;
		if (this.recorder) {
			this.recorder.onstop = this.recorder.onerror = this.recorder.ondataavailable = null;
			this.stop();
		}
		this.stream?.getTracks().forEach(track => track.stop());
		if (this.context) void this.context.close().catch(() => undefined);
		this.context = undefined;
	}
}
