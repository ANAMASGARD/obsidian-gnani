import { afterEach, expect, it, vi } from 'vitest';
import type { App, Command } from 'obsidian';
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
	Plugin: class {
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
});

it('registers an offline setup check without a startup notice', () => {
	vi.stubGlobal('fetch', sendRequest);
	const plugin = new GnaniPlugin({} as App, manifest);
	plugin.onload();

	expect(addCommand).toHaveBeenCalledOnce();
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
