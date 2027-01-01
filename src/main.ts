import { Plugin } from 'obsidian';
import { checkSetup } from './commands/check-setup';

export default class GnaniPlugin extends Plugin {
	onload(): void {
		this.addCommand({
			id: 'check-setup',
			name: 'Check setup',
			callback: checkSetup,
		});
	}
}
