// Keep sentence boundaries where possible and never split a surrogate pair.
export function splitSpeech(text: string, limit = 1900): string[] {
	const parts: string[] = [];
	let remaining = text.trim();
	while (remaining.length > limit) {
		const chunk = remaining.slice(0, limit);
		const sentence = Math.max(...['. ', '? ', '! ', '। ', '\n'].map(mark => chunk.lastIndexOf(mark)));
		let end = sentence > limit / 2 ? sentence + 1 : chunk.lastIndexOf(' ');
		if (end < limit / 2) end = limit;
		const last = remaining.charCodeAt(end - 1);
		if (last >= 0xd800 && last <= 0xdbff) end--;
		parts.push(remaining.slice(0, end).trimEnd());
		remaining = remaining.slice(end).trimStart();
	}
	if (remaining) parts.push(remaining);
	return parts;
}
