import { Plugin } from 'obsidian';
import { registerCommands } from './commands';
import { checkSetup } from './commands/check-setup';
import { registerLogo } from './components/logo';
import { settingsFrom } from './settings/config';
import { GnaniSettingsTab } from './settings/tab';

export default class GnaniPlugin extends Plugin {
	settings = settingsFrom(null);

	async onload() {
		this.settings = settingsFrom(await this.loadData());
		registerLogo(this);
		this.addSettingTab(new GnaniSettingsTab(this.app, this));
		this.addCommand({id: 'check-setup', name: 'Check setup', callback: checkSetup});
		registerCommands(this);
	}
}
