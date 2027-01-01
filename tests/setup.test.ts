import { afterEach, expect, it, vi } from 'vitest';
import type { App, Command, Editor, MarkdownFileInfo } from 'obsidian';
import manifest from '../manifest.json';
import pkg from '../package.json';
import versions from '../versions.json';
import GnaniPlugin from '../src/main';

const { addCommand, showNotice, sendRequest } = vi.hoisted(() => ({
	addCommand: vi.fn<(command: Command) => void>(),
	showNotice: vi.fn<(message: string) => void>(),
	sendRequest: vi.fn(),
}));

vi.mock('obsidian', () => ({
	requestUrl: sendRequest,
	request: sendRequest,
	Modal: class {},
	FuzzySuggestModal: class {},
	PluginSettingTab: class {},
	Plugin: class {
		constructor(public app: App) {}
		loadData = vi.fn().mockResolvedValue(null);
		addRibbonIcon = vi.fn();
		addSettingTab = vi.fn();
		register = vi.fn();
		addCommand = addCommand;
	},
	Notice: class {
		constructor(message: string) {
			showNotice(message);
		}
	},
}));

afterEach(() => {
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

it('registers an offline setup check without a startup notice', async () => {
	vi.stubGlobal('fetch', sendRequest);
	const plugin = new GnaniPlugin({} as App, manifest);
	await plugin.onload();

	expect(addCommand.mock.calls.map(([command]) => command.id)).toEqual([
		'check-setup', 'voice-typing', 'transcribe-file', 'read-aloud', 'summarize', 'rewrite', 'translate', 'chat', 'ask-notes',
	]);
	expect(plugin.settings.enabled).toBe(false);
	const command = addCommand.mock.calls[0]?.[0];
	expect(command).toMatchObject({ id: 'check-setup', name: 'Check setup' });
	expect(showNotice).not.toHaveBeenCalled();

	command?.callback?.();
	expect(showNotice).toHaveBeenCalledExactlyOnceWith(
		'Gnani AI is loaded. No API request was sent.',
	);
	expect(sendRequest).not.toHaveBeenCalled();
});

it('keeps the plugin identity and release metadata consistent', () => {
	expect(manifest.id).toBe('gnani-ai');
	expect(manifest.isDesktopOnly).toBe(true);
	expect(manifest.version).toBe(pkg.version);
	expect(versions).toMatchObject({ [manifest.version]: manifest.minAppVersion });
});

it('guards every cloud command before reading a note or opening a microphone', async () => {
	const getSecret = vi.fn().mockReturnValue(null);
	const plugin = new GnaniPlugin({secretStorage: {getSecret}} as unknown as App, manifest);
	await plugin.onload();
	const getValue = vi.fn();
	const editor = {getValue} as unknown as Editor;
	const run = () => {
		for (const [command] of addCommand.mock.calls) {
			if (command.id === 'chat' || command.id === 'ask-notes') command.callback?.();
			command.editorCallback?.(editor, {} as MarkdownFileInfo);
		}
	};
	run();
	expect(getSecret).not.toHaveBeenCalled();
	expect(showNotice).toHaveBeenCalledTimes(8);
	expect(showNotice).toHaveBeenLastCalledWith(expect.stringContaining('Enable cloud processing'));
	plugin.settings.enabled = true;
	plugin.settings.secret = 'deleted-entry';
	run();
	expect(getSecret).toHaveBeenCalledTimes(8);
	expect(showNotice).toHaveBeenLastCalledWith(expect.stringContaining('Select an API key'));
	expect(getValue).not.toHaveBeenCalled();
	expect(sendRequest).not.toHaveBeenCalled();
});

it.each(['summarize', 'read-aloud', 'rewrite', 'translate'])('refuses an empty selection for %s', async id => {
	const plugin = new GnaniPlugin({secretStorage: {getSecret: () => 'example'}} as unknown as App, manifest);
	await plugin.onload();
	plugin.settings.enabled = true;
	plugin.settings.secret = 'test';
	const editor = {
		getValue: () => 'Private note',
		getSelection: () => '  ',
		getCursor: () => ({line: 0, ch: 2}),
		posToOffset: () => 2,
	} as unknown as Editor;
	const command = addCommand.mock.calls.find(([item]) => item.id === id)?.[0];
	command?.editorCallback?.(editor, {} as MarkdownFileInfo);
	expect(showNotice).toHaveBeenCalledExactlyOnceWith('Select text in your note first.');
	expect(sendRequest).not.toHaveBeenCalled();
});
