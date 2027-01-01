import { copyFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const destination = join(homedir(), 'Documents', 'GnaniTestVault', '.obsidian', 'plugins', 'gnani-ai');
await mkdir(destination, { recursive: true });

for (const file of ['main.js', 'manifest.json', 'styles.css']) {
	await copyFile(file, join(destination, file));
}

console.log(`Installed Gnani AI in ${destination}. Reload the plugin in Obsidian.`);
