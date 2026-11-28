export type ChispiState = 'idle' | 'wave' | 'searching' | 'happy' | 'sleepy' | 'charging' | 'sad';
export const CHISPI_STATES: ChispiState[] = ['idle', 'wave', 'searching', 'happy', 'sleepy', 'charging', 'sad'];

/** The app-wide Chispi. Any component can read it; anything can change it. */
export const chispi = $state<{ state: ChispiState; seq: number }>({ state: 'idle', seq: 0 });

let revertTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Switch Chispi's state from anywhere: setChispiState('happy').
 * Pass { for: ms } to return to the previous calm state afterwards.
 */
export function setChispiState(next: ChispiState, opts: { for?: number; then?: ChispiState } = {}) {
	clearTimeout(revertTimer);
	chispi.state = next;
	chispi.seq++; // lets one-shot animations replay even if the state repeats
	if (opts.for) {
		revertTimer = setTimeout(() => {
			chispi.state = opts.then ?? 'idle';
			chispi.seq++;
		}, opts.for);
	}
}
