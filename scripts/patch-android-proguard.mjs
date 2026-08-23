#!/usr/bin/env node
/**
 * AGP no longer ships proguard-android.txt; plugins that still reference it
 * fail the Android build. Rewrite those references after npm install.
 */
import { readdir, readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NODE_MODULES = path.join(ROOT, 'node_modules');
const OLD = "getDefaultProguardFile('proguard-android.txt')";
const NEW = "getDefaultProguardFile('proguard-android-optimize.txt')";

async function exists(p) {
	try {
		await access(p);
		return true;
	} catch {
		return false;
	}
}

async function walkDirs(dir, depth, maxDepth, out) {
	if (depth > maxDepth || !(await exists(dir))) return;
	let entries;
	try {
		entries = await readdir(dir, { withFileTypes: true });
	} catch {
		return;
	}
	for (const ent of entries) {
		if (!ent.isDirectory()) continue;
		const name = ent.name;
		if (name === '.bin' || name === 'cache') continue;
		const full = path.join(dir, name);
		out.push(full);
		// Cap depth so we reach scoped packages (@scope/pkg) but not every nested dep tree forever
		await walkDirs(full, depth + 1, maxDepth, out);
	}
}

async function patchFile(filePath) {
	let text;
	try {
		text = await readFile(filePath, 'utf8');
	} catch {
		return false;
	}
	if (!text.includes(OLD)) return false;
	await writeFile(filePath, text.split(OLD).join(NEW), 'utf8');
	console.log(`[patch-android-proguard] patched ${path.relative(ROOT, filePath)}`);
	return true;
}

async function main() {
	if (!(await exists(NODE_MODULES))) {
		console.log('[patch-android-proguard] node_modules missing; skip');
		return;
	}

	const packageDirs = [];
	await walkDirs(NODE_MODULES, 0, 2, packageDirs);

	let patched = 0;
	for (const pkgDir of packageDirs) {
		const buildGradle = path.join(pkgDir, 'android', 'build.gradle');
		if (await patchFile(buildGradle)) patched += 1;
	}

	if (patched === 0) {
		console.log('[patch-android-proguard] no capacitor plugin build.gradle needed patching');
	}
}

main().catch((err) => {
	console.error('[patch-android-proguard]', err);
	process.exitCode = 1;
});
