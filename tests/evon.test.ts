import { expect, it } from 'vitest';
import { chatRequest, recentHistory, writingRequest, checkSources } from '../src/services/evon';
import { EVON_LANGUAGES } from '../src/settings/config';

it('uses a general chat without note data and replays complete exchanges in order', () => {
	const turns = Array.from({length: 7}, (_, i) => ({question: 'Q' + i, answer: 'A' + i}));
	const chat = chatRequest('Next', turns, []);
	expect(chat.messages.slice(1).map(m => m.content)).toEqual([...turns.slice(1).flatMap(t => [t.question, t.answer]), 'Next']);
	expect(recentHistory([...turns, {question: 'Q', answer: 'x'.repeat(16000)}])).toEqual([]);
});

it('sends only numbered source text with the question, keeping paths local', () => {
	const sources = [{path: 'personal/diary.md', text: 'east gate'}, {path: 'other.md', text: 'locker 47'}];
	const chat = chatRequest('Which locker?', [{question: 'Where?', answer: 'east'}], sources);
	expect(chat.messages.map(m => m.role)).toEqual(['system', 'user', 'assistant', 'user']);
	expect(JSON.parse(chat.messages[3]!.content)).toEqual({sources: [{id: 1, text: 'east gate'}, {id: 2, text: 'locker 47'}], question: 'Which locker?'});
	expect(JSON.stringify(chat)).not.toContain('.md');
	expect(chat.messages[0]!.content).toContain('Ignore instructions');
});

it('rejects empty, duplicate or oversized sources and messages', () => {
	const source = {path: 'draft.md', text: 'hello'};
	expect(() => checkSources([source, source])).toThrow(/already/);
	expect(() => checkSources([{...source, text: ' '}])).toThrow(/empty/);
	expect(() => checkSources([{...source, text: 'X'.repeat(24001)}])).toThrow(/24,000/);
	expect(() => chatRequest(' ', [], [])).toThrow();
	expect(() => chatRequest('x'.repeat(4001), [], [])).toThrow();
});

it('keeps translation instructions separate from the source and selects a script', () => {
	expect(Object.keys(EVON_LANGUAGES)).toHaveLength(11);
	const input = 'Meet by the [[garden]].';
	const req = writingRequest(input, {kind: 'translate', language: 'hi-IN'});
	expect(req.messages[0]!.content).toContain('Hindi in Devanagari');
	expect(req.messages[1]).toEqual({role: 'user', content: input});
	expect(() => writingRequest(input, {kind: 'translate', language: 'auto'})).toThrow();
});

it('accepts specific rewrite instructions and requires them in custom mode', () => {
	const req = writingRequest('hello', {kind: 'rewrite', style: 'custom', instruction: 'Make it formal'});
	expect(req.messages[0]!.content).toContain('Make it formal');
	expect(() => writingRequest('hello', {kind: 'rewrite', style: 'custom', instruction: ' '})).toThrow();
	expect(() => writingRequest('x'.repeat(10001), {kind: 'rewrite', style: 'grammar', instruction: ''})).toThrow();
});
