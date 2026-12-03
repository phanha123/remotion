// Acting helpers for illustrated episodes; episode scenes import keys, lag,
// settle, breath, talk and speechWindows from this module.
// Every function is pure: same inputs give the same pose, so renders stay
// deterministic. Times are scene seconds from the episode's scene clock.
//
// Why: the first four Tây Sơn chapters animated whole figures with one
// progress value and Math.sin idles. That reads as a cut-out puppet. Natural
// motion needs key poses, anticipation before a move, overshoot and settle
// after it, body parts that lag each other, and breathing that is not a
// metronome. See references/motion-acting.md.

export type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'hold' | 'back' | 'snap';

/** A key: [time in seconds, value, ease used FROM this key to the next]. */
export type Key = readonly [number, number, Ease?];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export const easeCurve = (ease: Ease, x: number): number => {
	const p = clamp01(x);
	switch (ease) {
		case 'linear':
			return p;
		case 'in':
			return p * p * p;
		case 'out':
			return 1 - (1 - p) ** 3;
		case 'hold':
			return 0;
		case 'back': {
			// Anticipation: dips below 0 before travelling (about 8 %).
			const c = 1.4;
			return p * p * ((c + 1) * p - c);
		}
		case 'snap':
			// Fast attack, soft landing: hits ~85 % in the first third.
			return 1 - (1 - p) ** 5;
		case 'inOut':
		default:
			return p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
	}
};

/**
 * Pose-to-pose interpolation. Keys must be sorted by time. Before the first
 * key and after the last the value holds. Use one track per body part.
 */
export const keys = (t: number, track: readonly Key[]): number => {
	if (track.length === 0) throw new Error('keys(): cần ít nhất một key.');
	if (t <= track[0][0]) return track[0][1];
	for (let i = 0; i < track.length - 1; i++) {
		const [t0, v0, ease = 'inOut'] = track[i];
		const [t1, v1] = track[i + 1];
		if (t1 < t0) throw new Error('keys(): key phải tăng dần theo thời gian.');
		if (t < t1)
			return v0 + (v1 - v0) * easeCurve(ease, (t - t0) / (t1 - t0 || 1));
	}
	return track[track.length - 1][1];
};

/**
 * Overlapping action: the same track read a little later for parts that
 * follow (head after torso, hand after elbow, cloth after body).
 * 0.05–0.12 s per link reads as weight at 24 fps.
 */
export const lag = (t: number, track: readonly Key[], delay: number): number =>
	keys(t - delay, track);

/**
 * Follow-through after an impact or a stop: a damped wobble that starts at
 * `at`, scaled by `amount`, gone after about `1 / damping` seconds.
 */
export const settle = (
	t: number,
	at: number,
	amount: number,
	frequency = 3,
	damping = 5,
): number => {
	const s = t - at;
	if (s <= 0) return 0;
	return (
		amount * Math.exp(-damping * s) * Math.sin(2 * Math.PI * frequency * s)
	);
};

/**
 * Breathing that does not tick like a metronome: two incommensurate waves
 * plus a per-character seed phase. Returns roughly −1…1.
 */
export const breath = (t: number, seed: number, rate = 0.27): number => {
	const a = Math.sin(2 * Math.PI * rate * t + seed * 1.7);
	const b = Math.sin(2 * Math.PI * rate * 1.618 * t + seed * 4.1);
	return 0.75 * a + 0.25 * b;
};

/**
 * Moving hold: a held pose that still drifts by a few units so a character
 * never freezes like a sticker while the narration runs.
 */
export const movingHold = (t: number, seed: number, amount = 1.5): number =>
	amount * breath(t * 0.6, seed + 11);

/** A spoken window in scene seconds, e.g. the cue a character says. */
export type Speech = {readonly start: number; readonly end: number};

/**
 * Speaking windows for one character from the scene's captions: pass the
 * cue indexes that character says. Works on the draft and the voiced cut,
 * because both share cue order. A small lead (0.04 s) opens the mouth just
 * before the sound, as animators do.
 */
export const speechWindows = (
	captions: readonly {readonly startMs: number; readonly endMs: number}[],
	cues: readonly number[],
	lead = 0.04,
): Speech[] =>
	cues.map((i) => {
		const cue = captions[i];
		if (!cue) throw new Error(`speechWindows(): không có câu #${i}.`);
		return {
			start: Math.max(0, cue.startMs / 1000 - lead),
			end: cue.endMs / 1000,
		};
	});

/**
 * Blinks at irregular 2.5–5.5 s intervals, different per seed, each about
 * 0.12 s. Returns true while the eyes are closed.
 */
export const blinkAt = (t: number, seed: number): boolean => {
	let at = 0.6 + ((seed * 0.731) % 1) * 2;
	for (let i = 0; at <= t; i++) {
		if (t < at + 0.12) return true;
		at +=
			2.5 + ((((Math.sin((seed + i) * 12.9898) * 43758.5453) % 1) + 1) % 1) * 3;
	}
	return false;
};

/**
 * Mouth openness 0…1 while a character speaks one of `speech`; 0 otherwise.
 * Syllable-like flaps (~7 per second) with soft attack and release, varied by
 * seed so two speakers never flap in sync. Feed it to a mouth shape or jaw.
 */
export const talk = (
	t: number,
	speech: readonly Speech[],
	seed: number,
	syllables = 7,
): number => {
	const window = speech.find(({start, end}) => t >= start && t < end);
	if (!window) return 0;
	const edge = Math.min(
		clamp01((t - window.start) / 0.08),
		clamp01((window.end - t) / 0.12),
	);
	const w = 2 * Math.PI * syllables * (t - window.start);
	const flap = 0.5 + 0.5 * Math.sin(w + seed) * Math.cos(w * 0.37 + seed * 2.3);
	return edge * clamp01(0.15 + 0.85 * flap);
};

/** Mouth keyframe from the night-audio engine (narration.json scenes[].mouth). */
export type MouthKey = {readonly ms: number; readonly open: number};

/**
 * Mouth opening 0..1 at scene time `t` (seconds), interpolated linearly
 * between recorded keyframes. Keys are scene-relative milliseconds, the same
 * clock as captions.
 */
export const mouthAt = (keys: readonly MouthKey[], t: number): number => {
	const ms = t * 1000;
	if (keys.length === 0 || ms <= keys[0].ms) return keys[0]?.open ?? 0;
	const last = keys[keys.length - 1];
	if (ms >= last.ms) return last.open;
	let lo = 0;
	let hi = keys.length - 1;
	while (hi - lo > 1) {
		const mid = (lo + hi) >> 1;
		if (keys[mid].ms <= ms) lo = mid;
		else hi = mid;
	}
	const a = keys[lo];
	const b = keys[hi];
	return clamp01(a.open + ((b.open - a.open) * (ms - a.ms)) / (b.ms - a.ms));
};

/**
 * Lip-sync that follows the real syllables when the narration carries mouth
 * keyframes, and falls back to the procedural `talk()` for drafts and for
 * recordings made before mouth data existed. `speech` still decides WHO talks
 * (this character's lines); the keyframes only decide HOW the mouth moves, so
 * a listener stays closed while the narrator voice speaks someone else's line.
 */
export const talkSynced = (
	t: number,
	mouth: readonly MouthKey[] | null | undefined,
	speech: readonly Speech[],
	seed: number,
	syllables = 7,
): number => {
	if (!mouth || mouth.length === 0) return talk(t, speech, seed, syllables);
	return speech.some(({start, end}) => t >= start && t < end)
		? mouthAt(mouth, t)
		: 0;
};

/**
 * Impact frames: hold the contact pose for `frames` frames (2–4 at 24 fps)
 * so the eye registers the hit before the follow-through.
 */
export const impactHold = (
	t: number,
	at: number,
	fps: number,
	frames = 3,
): boolean => t >= at && t < at + frames / fps;
