import {runToolStderr} from './tools';

// EBU R128 measurement via ffmpeg loudnorm (first pass). Used to normalize
// assets onto their bus level and to verify the master.

export type Loudness = {
	integrated: number; // LUFS
	truePeak: number; // dBTP
	lra: number; // LU
	threshold: number;
	offset: number;
};

const parse = (stderr: string): Loudness => {
	const start = stderr.lastIndexOf('{');
	const end = stderr.lastIndexOf('}');
	if (start === -1 || end < start) {
		throw new Error('ffmpeg loudnorm printed no measurement.');
	}

	const raw = JSON.parse(stderr.slice(start, end + 1)) as Record<
		string,
		string
	>;
	const num = (k: string) => {
		const v = Number(raw[k]);
		// "-inf" for digital silence
		return Number.isFinite(v) ? v : -Infinity;
	};

	return {
		integrated: num('input_i'),
		truePeak: num('input_tp'),
		lra: num('input_lra'),
		threshold: num('input_thresh'),
		offset: num('target_offset'),
	};
};

export const measureLoudness = (file: string, ffmpeg: string): Loudness =>
	parse(
		runToolStderr(ffmpeg, [
			'-hide_banner',
			'-nostdin',
			'-i',
			file,
			'-af',
			'loudnorm=I=-23:TP=-2:LRA=11:print_format=json',
			'-f',
			'null',
			'-',
		]),
	);

// Gain (dB) that brings `measured` to `target`; silent assets get 0.
export const gainTo = (measured: number, target: number) =>
	Number.isFinite(measured) ? target - measured : 0;

// Loudness-normalizing gain, limited so the true peak stays under `ceiling`.
// Short SFX surrounded by silence have a very low integrated loudness, so
// LUFS alone would over-boost them.
export const busGain = (
	l: {integrated: number; truePeak: number},
	target: number,
	ceiling: number,
) => {
	const byLoudness = gainTo(l.integrated, target);
	return Number.isFinite(l.truePeak)
		? Math.min(byLoudness, ceiling - l.truePeak)
		: byLoudness;
};
