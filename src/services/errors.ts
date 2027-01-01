export class UserError extends Error {}

export function httpError(status: number) {
	if (status === 401 || status === 403) return new UserError('Check your API key and model access in Gnani AI.');
	if (status === 402) return new UserError('Check your Gnani AI account balance.');
	if (status === 429) return new UserError('Rate limit reached. Wait a moment and try again.');
	if (status === 413) return new UserError('The recording or text is too large. Try a shorter selection.');
	if (status >= 500) return new UserError('Gnani AI is temporarily unavailable. Try again later.');
	return new UserError(`Gnani AI declined this request (HTTP ${status}). Check the input and settings.`);
}
