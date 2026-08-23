export function formatDuration(seconds: number | null | undefined): string {
	if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '0:00';
	const s = Math.floor(seconds);
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = s % 60;
	if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
	return `${m}:${String(sec).padStart(2, '0')}`;
}

/** Short Created/Updated style: Aug 1, 16:02 */
export function formatShortDate(isoOrMs: string | number | Date | null | undefined): string {
	if (isoOrMs == null) return '';
	const d = isoOrMs instanceof Date ? isoOrMs : new Date(isoOrMs);
	if (Number.isNaN(d.getTime())) return '';
	const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	const hh = String(d.getHours()).padStart(2, '0');
	const mm = String(d.getMinutes()).padStart(2, '0');
	return `${months[d.getMonth()]} ${d.getDate()}, ${hh}:${mm}`;
}

export function formatBytes(n: number): string {
	if (!Number.isFinite(n) || n < 0) return '0 B';
	const units = ['B', 'KB', 'MB', 'GB'];
	let v = n;
	let i = 0;
	while (v >= 1024 && i < units.length - 1) {
		v /= 1024;
		i += 1;
	}
	return `${v < 10 && i > 0 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}
