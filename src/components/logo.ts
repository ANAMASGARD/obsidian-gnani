import { addIcon, removeIcon, type Plugin } from 'obsidian';
import logo from '../../assets/gnani-ai.png';

export const GNANI_ICON = 'gnani-ai-logo';

export function registerLogo(plugin: Plugin) {
	// Obsidian supplies a 100 × 100 viewBox for registered icons.
	addIcon(GNANI_ICON, `<image href="${logo}" width="100" height="100" clip-path="inset(0 round 22%)"/>`);
	plugin.register(() => removeIcon(GNANI_ICON));
}

export function addLogo(parent: HTMLElement, alt = '') {
	parent.createEl('img', {
		cls: 'gnani-logo',
		prepend: true,
		attr: { src: logo, alt, draggable: 'false' },
	});
}
