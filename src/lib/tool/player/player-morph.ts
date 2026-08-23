/**
 * Shared-element morph between MiniPlayer art and Now Playing art via GSAP Flip.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

export const PLAYER_ART_FLIP_ID = 'player-art';

export type PlayerMorphDirection = 'open' | 'close';

type PendingMorph = {
	direction: PlayerMorphDirection;
	state: Flip.FlipState;
};

type OverflowRestore = () => void;

let pending: PendingMorph | null = null;
let active: gsap.core.Tween | gsap.core.Timeline | null = null;
let restoreOverflowActive: OverflowRestore | null = null;

export function prefersReducedMotion(): boolean {
	return (
		typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
	);
}

function clearOverflowRestore(): void {
	restoreOverflowActive?.();
	restoreOverflowActive = null;
}

export function killPlayerMorph(): void {
	active?.kill();
	active = null;
	clearOverflowRestore();
}

/** Capture Flip geometry before route change. No-op when reduced motion. */
export function capturePlayerMorph(
	direction: PlayerMorphDirection,
	targets: gsap.DOMTarget
): boolean {
	killPlayerMorph();
	if (prefersReducedMotion()) {
		pending = null;
		return false;
	}
	pending = {
		direction,
		state: Flip.getState(targets, { props: 'borderRadius' })
	};
	return true;
}

export function takePendingMorph(): PendingMorph | null {
	const next = pending;
	pending = null;
	return next;
}

export function peekPendingMorph(): PendingMorph | null {
	return pending;
}

/** Temporarily allow Flip art to travel across dock / main without clipping. */
function releaseShellOverflow(): OverflowRestore {
	if (typeof document === 'undefined') return () => {};
	const nodes = [
		document.querySelector<HTMLElement>('.page-wash'),
		document.querySelector<HTMLElement>('.app-shell-main'),
		document.querySelector<HTMLElement>('.app-page'),
		document.querySelector<HTMLElement>('.app-page-scroll'),
		document.querySelector<HTMLElement>('.now-playing-root')
	].filter((el): el is HTMLElement => el != null);

	const prev = nodes.map((el) => el.style.overflow);
	for (const el of nodes) el.style.overflow = 'visible';

	let done = false;
	return () => {
		if (done) return;
		done = true;
		nodes.forEach((el, i) => {
			el.style.overflow = prev[i] ?? '';
		});
	};
}

type RunMorphOpts = {
	art: Element;
	chrome?: Element | Element[] | NodeListOf<Element> | null;
};

/**
 * Animate the destination art from the captured mini/full geometry,
 * and fade/slide supporting chrome in.
 */
export function runPlayerMorphFrom(morph: PendingMorph, opts: RunMorphOpts): gsap.core.Timeline {
	killPlayerMorph();

	const chromeTargets = opts.chrome
		? gsap.utils.toArray<Element>(opts.chrome as gsap.DOMTarget)
		: [];
	const restoreOverflow = releaseShellOverflow();
	restoreOverflowActive = restoreOverflow;

	const finish = () => {
		clearOverflowRestore();
		active = null;
	};

	const tl = gsap.timeline({
		defaults: { ease: 'power3.inOut' },
		onComplete: finish,
		onInterrupt: finish
	});
	active = tl;

	if (chromeTargets.length) {
		const fromY = morph.direction === 'open' ? 18 : 10;
		gsap.set(chromeTargets, { autoAlpha: 0, y: fromY });
	}

	tl.add(
		Flip.from(morph.state, {
			targets: opts.art,
			duration: 0.55,
			ease: 'power3.inOut',
			absolute: true,
			scale: true,
			simple: true,
			props: 'borderRadius'
		})
	);

	if (chromeTargets.length) {
		tl.to(
			chromeTargets,
			{
				autoAlpha: 1,
				y: 0,
				duration: 0.38,
				ease: 'power2.out',
				stagger: 0.045,
				clearProps: 'transform,opacity,visibility'
			},
			morph.direction === 'open' ? 0.12 : 0.05
		);
	}

	return tl;
}
