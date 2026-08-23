/**
 * Wash UI recipe class strings (source of truth for Svelte).
 * Do not import /core: Wash 0.1.0 can leak React via a shared brand chunk.
 */
export const washRecipes = {
	table: 'table table-zebra [&_tbody_tr]:hover:bg-primary/40',
	btnRipple: 'btn ripple cursor-pointer',
	tooltipIcon: (tone: string, side = 'right') => `tooltip tooltip-${side} tooltip-${tone}`,
	join: 'join',
	menu: 'menu rounded-box border border-ink-border bg-base-100',
	navbar: 'navbar border-b border-ink-border/80 bg-base-100/80 backdrop-blur-sm',
	drawer: 'drawer lg:drawer-open',
	alertSoft: (tone: string) => `alert alert-soft alert-${tone} border border-ink-border`,
	badgeSoft: (tone: string) => `badge badge-soft badge-${tone}`,
	progress: 'progress progress-primary progress-wash',
	skeleton: 'skeleton',
	loading: 'loading loading-spinner'
} as const;

export const washPageShell = 'page-wash paper-grain relative overflow-hidden bg-base-200';
export const washPanel = 'wash-panel';
