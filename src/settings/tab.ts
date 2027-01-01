import { PluginSettingTab, type SettingDefinitionItem } from 'obsidian';
import { addLogo, GNANI_ICON } from '../components/logo';
import { EVON_LANGUAGES, LANGUAGES, SPEEDS, VOICES, type Preferences } from './config';

export class GnaniSettingsTab extends PluginSettingTab {
	override icon = GNANI_ICON;

	getSettingDefinitions(): SettingDefinitionItem<keyof Preferences>[] {
		return [
			{
				name: 'Gnani AI',
				desc: 'Prisma v3.0 · Timbre v3.0 · Evon v3.5',
				searchable: false,
				render: setting => {
					setting.setClass('gnani-brand');
					addLogo(setting.settingEl);
				},
			},
			{
				name: 'API key',
				desc: 'Create or select a secret in the Obsidian keychain. Only its name is saved in plugin settings.',
				control: { type: 'secret', key: 'secret' },
			},
			{
				name: 'Allow cloud processing',
				desc: 'Commands send chosen audio, text, attached notes and chat messages to Gnani AI. Usage may incur charges. No background uploads.',
				control: { type: 'toggle', key: 'enabled' },
			},
			{
				type: 'group', heading: 'Speech', items: [
					{
						name: 'Language',
						desc: 'Used for voice typing, file transcription and reading aloud.',
						control: { type: 'dropdown', key: 'language', options: LANGUAGES },
					},
					{
						name: 'Voice',
						desc: 'Choose a Timbre v3.0 voice for playback.',
						control: { type: 'dropdown', key: 'voice', options: Object.fromEntries(VOICES.map(v => [v, v])) },
					},
					{
						name: 'Reading speed',
						control: { type: 'dropdown', key: 'speed', options: SPEEDS },
					},
				],
			},
			{
				name: 'Summary language',
				desc: 'Choose how Evon v3.5 writes summaries.',
				control: { type: 'dropdown', key: 'summaryLanguage', options: { ...EVON_LANGUAGES, auto: 'Match the selection' } },
			},
			{
				name: 'Translation language',
				desc: 'Default target for Evon v3.5. You can change it before each translation.',
				control: { type: 'dropdown', key: 'translationLanguage', options: EVON_LANGUAGES },
			},
		];
	}
}
