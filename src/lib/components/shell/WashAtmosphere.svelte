<script lang="ts">
	/**
	 * Decorative watercolor atmosphere: many soft pigment blots using Wash tokens.
	 * Pointer-events none; respects prefers-reduced-motion.
	 */
	const blots: {
		top: string;
		left: string;
		size: string;
		tone: 'a' | 'b' | 'c';
		opacity: number;
		rotate: number;
		delay: string;
		variant: 'soft' | 'spray' | 'ring' | 'streak';
	}[] = [
		{ top: '-8%', left: '-12%', size: '52vw', tone: 'a', opacity: 0.42, rotate: -12, delay: '0s', variant: 'soft' },
		{ top: '4%', left: '58%', size: '48vw', tone: 'b', opacity: 0.38, rotate: 18, delay: '1.2s', variant: 'spray' },
		{ top: '18%', left: '-18%', size: '40vw', tone: 'c', opacity: 0.34, rotate: 8, delay: '2.4s', variant: 'soft' },
		{ top: '28%', left: '72%', size: '36vw', tone: 'a', opacity: 0.3, rotate: -22, delay: '0.6s', variant: 'ring' },
		{ top: '42%', left: '8%', size: '44vw', tone: 'b', opacity: 0.36, rotate: 14, delay: '3s', variant: 'streak' },
		{ top: '48%', left: '48%', size: '28vw', tone: 'c', opacity: 0.28, rotate: -6, delay: '1.8s', variant: 'spray' },
		{ top: '58%', left: '-10%', size: '50vw', tone: 'a', opacity: 0.32, rotate: 26, delay: '4s', variant: 'soft' },
		{ top: '62%', left: '62%', size: '42vw', tone: 'b', opacity: 0.35, rotate: -14, delay: '2.1s', variant: 'spray' },
		{ top: '72%', left: '22%', size: '38vw', tone: 'c', opacity: 0.3, rotate: 10, delay: '3.6s', variant: 'ring' },
		{ top: '78%', left: '75%', size: '46vw', tone: 'a', opacity: 0.33, rotate: -18, delay: '0.9s', variant: 'streak' },
		{ top: '88%', left: '-5%', size: '55vw', tone: 'b', opacity: 0.4, rotate: 6, delay: '2.8s', variant: 'soft' },
		{ top: '92%', left: '40%', size: '48vw', tone: 'c', opacity: 0.36, rotate: -10, delay: '1.5s', variant: 'spray' },
		{ top: '12%', left: '28%', size: '22vw', tone: 'a', opacity: 0.26, rotate: 40, delay: '5s', variant: 'ring' },
		{ top: '35%', left: '38%', size: '18vw', tone: 'b', opacity: 0.22, rotate: -30, delay: '3.3s', variant: 'spray' },
		{ top: '55%', left: '30%', size: '20vw', tone: 'c', opacity: 0.24, rotate: 15, delay: '4.5s', variant: 'soft' },
		{ top: '8%', left: '82%', size: '16vw', tone: 'a', opacity: 0.28, rotate: -8, delay: '0.3s', variant: 'streak' },
		{ top: '68%', left: '45%', size: '24vw', tone: 'b', opacity: 0.25, rotate: 22, delay: '2.2s', variant: 'ring' },
		{ top: '22%', left: '48%', size: '14vw', tone: 'c', opacity: 0.2, rotate: 55, delay: '6s', variant: 'spray' }
	];

	function toneVar(tone: 'a' | 'b' | 'c') {
		return `var(--wash-${tone})`;
	}
</script>

<div class="wash-atmosphere" aria-hidden="true">
	<svg class="wash-atmosphere-defs" width="0" height="0" focusable="false">
		<defs>
			<filter id="wash-splash-edge" x="-40%" y="-40%" width="180%" height="180%">
				<feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" result="noise" />
				<feDisplacementMap in="SourceGraphic" in2="noise" scale="28" xChannelSelector="R" yChannelSelector="G" />
				<feGaussianBlur stdDeviation="1.2" />
			</filter>
			<filter id="wash-splash-spray" x="-50%" y="-50%" width="200%" height="200%">
				<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="grain" />
				<feColorMatrix
					in="grain"
					type="matrix"
					values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.55 0"
					result="alphaGrain"
				/>
				<feComposite in="SourceGraphic" in2="alphaGrain" operator="in" />
				<feGaussianBlur stdDeviation="0.6" />
			</filter>
		</defs>
	</svg>

	{#each blots as blot, i (i)}
		<div
			class="wash-blot wash-blot-{blot.variant}"
			style:--blot-top={blot.top}
			style:--blot-left={blot.left}
			style:--blot-size={blot.size}
			style:--blot-opacity={blot.opacity}
			style:--blot-rotate="{blot.rotate}deg"
			style:--blot-delay={blot.delay}
			style:--blot-color={toneVar(blot.tone)}
			style:animation-delay={blot.delay}
			data-i={i}
		>
			<svg viewBox="0 0 200 200" class="wash-blot-svg" preserveAspectRatio="xMidYMid slice">
				{#if blot.variant === 'ring'}
					<ellipse
						cx="100"
						cy="100"
						rx="78"
						ry="62"
						fill="none"
						stroke="var(--blot-color)"
						stroke-width="28"
						opacity="0.9"
						filter="url(#wash-splash-edge)"
					/>
				{:else if blot.variant === 'streak'}
					<path
						d="M20 140 C60 40, 120 50, 180 30 C150 90, 90 130, 40 170 Z"
						fill="var(--blot-color)"
						filter="url(#wash-splash-edge)"
					/>
				{:else if blot.variant === 'spray'}
					<ellipse cx="100" cy="95" rx="70" ry="58" fill="var(--blot-color)" filter="url(#wash-splash-spray)" />
					<circle cx="48" cy="70" r="14" fill="var(--blot-color)" opacity="0.7" />
					<circle cx="155" cy="55" r="10" fill="var(--blot-color)" opacity="0.65" />
					<circle cx="160" cy="120" r="12" fill="var(--blot-color)" opacity="0.55" />
					<circle cx="70" cy="145" r="9" fill="var(--blot-color)" opacity="0.6" />
					<circle cx="125" cy="150" r="7" fill="var(--blot-color)" opacity="0.5" />
				{:else}
					<path
						d="M42 118 C28 72, 58 28, 102 34 C148 40, 178 78, 168 118 C158 158, 118 178, 78 168 C52 160, 48 140, 42 118 Z"
						fill="var(--blot-color)"
						filter="url(#wash-splash-edge)"
					/>
				{/if}
			</svg>
		</div>
	{/each}

	<!-- Extra diffuse pigment fog -->
	<div class="wash-fog wash-fog-1"></div>
	<div class="wash-fog wash-fog-2"></div>
	<div class="wash-fog wash-fog-3"></div>
</div>

<style>
	.wash-atmosphere {
		pointer-events: none;
		position: fixed;
		inset: 0;
		z-index: 0;
		overflow: hidden;
	}

	.wash-atmosphere-defs {
		position: absolute;
	}

	.wash-blot {
		position: absolute;
		top: var(--blot-top);
		left: var(--blot-left);
		width: var(--blot-size);
		height: var(--blot-size);
		opacity: var(--blot-opacity);
		transform: rotate(var(--blot-rotate));
		mix-blend-mode: multiply;
		animation: wash-blot-drift 18s ease-in-out infinite alternate;
		will-change: transform, opacity;
	}

	:global([data-theme$='-dark']) .wash-blot {
		mix-blend-mode: soft-light;
		opacity: calc(var(--blot-opacity) * 1.15);
	}

	.wash-blot-svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	.wash-fog {
		position: absolute;
		border-radius: 50%;
		filter: blur(48px);
		mix-blend-mode: multiply;
		animation: wash-fog-pulse 14s ease-in-out infinite alternate;
	}

	:global([data-theme$='-dark']) .wash-fog {
		mix-blend-mode: screen;
	}

	.wash-fog-1 {
		top: -10%;
		left: 20%;
		width: 70vw;
		height: 45vh;
		background: color-mix(in oklab, var(--wash-a) 45%, transparent);
		animation-delay: 0s;
	}

	.wash-fog-2 {
		top: 35%;
		right: -20%;
		width: 65vw;
		height: 50vh;
		background: color-mix(in oklab, var(--wash-b) 40%, transparent);
		animation-delay: 2.5s;
	}

	.wash-fog-3 {
		bottom: -15%;
		left: 10%;
		width: 80vw;
		height: 40vh;
		background: color-mix(in oklab, var(--wash-c) 38%, transparent);
		animation-delay: 5s;
	}

	@keyframes wash-blot-drift {
		from {
			transform: rotate(var(--blot-rotate)) translate3d(0, 0, 0) scale(1);
		}
		to {
			transform: rotate(calc(var(--blot-rotate) + 8deg)) translate3d(3%, -2%, 0) scale(1.06);
		}
	}

	@keyframes wash-fog-pulse {
		from {
			opacity: 0.55;
			transform: scale(1);
		}
		to {
			opacity: 0.85;
			transform: scale(1.08);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.wash-blot,
		.wash-fog {
			animation: none;
		}
	}
</style>
