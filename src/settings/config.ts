export const LANGUAGES: Record<string, string> = {
	auto: 'Detect automatically', 'bn-IN': 'Bengali', 'en-IN': 'English',
	'gu-IN': 'Gujarati', 'hi-IN': 'Hindi', 'kn-IN': 'Kannada', 'ml-IN': 'Malayalam',
	'mr-IN': 'Marathi', 'pa-IN': 'Punjabi', 'ta-IN': 'Tamil', 'te-IN': 'Telugu',
};

// Evon also supports Odia. Keep its choices separate from speech.
export const EVON_LANGUAGES: Record<string, string> = {
	...Object.fromEntries(Object.entries(LANGUAGES).filter(([id]) => id !== 'auto')),
	'or-IN': 'Odia',
};

export const VOICES = [
	'Anitasingh', 'Arko', 'Avinash', 'Chetana', 'Devansh', 'Harshad', 'Kalpana',
	'Lakshmi', 'Lakshmidevi', 'Mahendra', 'Manjunath', 'Neelam', 'Nitin', 'Prakash',
	'Priyasharm', 'Rahulmehta', 'Rajeev', 'Rajni', 'Rakesh', 'Rekha', 'Riyaa',
	'Santosh', 'Shivani', 'Shruthi', 'Shubham', 'Sneha', 'Sohini', 'Sunaina',
	'Swathi', 'Tarika', 'Vasudha', 'Vikramdasu', 'Vinod', 'Yashraj',
];

export const SPEEDS: Record<string, string> = {
	'0.8': 'Slower (0.8×)', '1.0': 'Normal (1×)', '1.2': 'Faster (1.2×)',
};

export function settingsFrom(data: unknown) {
	const raw = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
	function option(key: string, choices: Record<string, string>, fallback: string) {
		const value = raw[key];
		return typeof value === 'string' && Object.prototype.hasOwnProperty.call(choices, value) ? value : fallback;
	}

	return {
		enabled: raw.enabled === true,
		secret: typeof raw.secret === 'string' && /^[a-z0-9-]+$/.test(raw.secret) ? raw.secret : '',
		language: option('language', LANGUAGES, 'auto'),
		summaryLanguage: option('summaryLanguage', { ...EVON_LANGUAGES, auto: 'Match the selection' }, 'en-IN'),
		translationLanguage: option('translationLanguage', EVON_LANGUAGES, 'hi-IN'),
		voice: typeof raw.voice === 'string' && VOICES.includes(raw.voice) ? raw.voice : 'Shivani',
		speed: option('speed', SPEEDS, '1.0'),
	};
}

export type Preferences = ReturnType<typeof settingsFrom>;
