import { Capacitor } from '@capacitor/core';
import { FilePicker } from '@capawesome/capacitor-file-picker';
import { Preferences } from '@capacitor/preferences';
import { ScopedStorage, type FolderRef } from '@daniele-rolli/capacitor-scoped-storage';
import { updateSettings, upsertFolder, nowIso, getSettings } from '#lib/tool/db/repository';
import type { FolderRow } from '#lib/tool/db/types';

const FOLDER_PREF = 'menzies-music-library-folder';

export type PickedFolder = {
	uri: string;
	bookmark: string | null;
	label: string;
};

function labelFromUri(uri: string): string {
	try {
		const decoded = decodeURIComponent(uri);
		const parts = decoded.split(/[/:]/).filter(Boolean);
		const last = parts[parts.length - 1] || 'Music';
		return last.replace(/^primary:/, '') || 'Music';
	} catch {
		return 'Music';
	}
}

/** FolderRef for ScopedStorage tree walk / reads (Android tree URI or iOS bookmark). */
export function toScopedFolderRef(picked: PickedFolder): FolderRef {
	return {
		id: picked.bookmark || picked.uri,
		name: picked.label
	};
}

export async function pickMusicFolder(): Promise<PickedFolder | null> {
	if (!Capacitor.isNativePlatform()) {
		return new Promise((resolve) => {
			const input = document.createElement('input');
			input.type = 'file';
			input.multiple = true;
			input.accept = 'audio/*,.mp3,.flac,.wav,.ogg,.m4a,.aac,.opus';
			input.webkitdirectory = true;
			input.style.display = 'none';
			document.body.appendChild(input);
			input.addEventListener('change', async () => {
				const files = input.files ? Array.from(input.files) : [];
				document.body.removeChild(input);
				if (!files.length) {
					resolve(null);
					return;
				}
				const label = files[0]?.webkitRelativePath?.split('/')[0] || 'Local Music';
				const uri = `web-folder:${label}`;
				await persistFolder({ uri, bookmark: null, label });
				(window as unknown as { __menziesWebFiles?: File[] }).__menziesWebFiles = files;
				resolve({ uri, bookmark: null, label });
			});
			input.click();
		});
	}

	// Single directory dialog only. Never call pickFiles first.
	// Android: FilePicker.pickDirectory does not takePersistableUriPermission and
	// Capacitor Filesystem cannot walk content:// trees — use ScopedStorage.pickFolder
	// (same SAF tree UI) so scan + rescan work.
	// iOS: prefer FilePicker.pickDirectory (path + security-scoped bookmark).
	try {
		if (Capacitor.getPlatform() === 'android') {
			const { folder } = await ScopedStorage.pickFolder();
			const picked: PickedFolder = {
				uri: folder.id,
				bookmark: folder.id,
				label: folder.name || labelFromUri(folder.id)
			};
			await persistFolder(picked);
			return picked;
		}

		const dir = await FilePicker.pickDirectory();
		if (!dir.path) return null;
		const picked: PickedFolder = {
			uri: dir.path,
			bookmark: dir.bookmark ?? null,
			label: labelFromUri(dir.path)
		};
		await persistFolder(picked);
		return picked;
	} catch {
		// One-step fallback: ScopedStorage directory picker (iOS cancel or FilePicker missing)
		try {
			const { folder } = await ScopedStorage.pickFolder();
			const picked: PickedFolder = {
				uri: folder.id,
				bookmark: folder.id,
				label: folder.name || 'Music'
			};
			await persistFolder(picked);
			return picked;
		} catch {
			return null;
		}
	}
}

async function persistFolder(picked: PickedFolder): Promise<FolderRow> {
	const row: FolderRow = {
		id: 'folder_primary',
		uri: picked.uri,
		bookmark: picked.bookmark,
		label: picked.label,
		createdAt: nowIso(),
		updatedAt: nowIso()
	};
	await upsertFolder(row);
	await updateSettings({
		libraryFolderUri: picked.uri,
		libraryFolderBookmark: picked.bookmark,
		libraryFolderLabel: picked.label
	});
	await Preferences.set({ key: FOLDER_PREF, value: JSON.stringify(picked) });
	return row;
}

export async function getPersistedFolder(): Promise<PickedFolder | null> {
	const s = await getSettings();
	if (s.libraryFolderUri) {
		return {
			uri: s.libraryFolderUri,
			bookmark: s.libraryFolderBookmark,
			label: s.libraryFolderLabel || 'Music'
		};
	}
	try {
		const { value } = await Preferences.get({ key: FOLDER_PREF });
		if (value) return JSON.parse(value) as PickedFolder;
	} catch {
		/* */
	}
	return null;
}
