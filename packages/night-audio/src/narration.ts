import {randomUUID} from 'node:crypto';
import {mkdirSync, renameSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import type {AlignedLine} from './align';
import {buildCaptions, type Caption} from './captions';
import type {Catalog} from './catalog';
import {placeTime, type ScenePlan} from './conform';
import {buildMouth, type MouthKey} from './mouth';

// narration.json compatible with lib/illustrated-story/episode.ts
// (fps, release, durationFrames, scenes[{id, fromFrame, durationFrames,
// captions, voice}]). `language`, `words` and `mouth` are additive fields that
// existing compositions ignore.

export type NarrationWord = {
	text: string;
	speaker: string;
	startMs: number;
	endMs: number;
};

export type NarrationLine = {
	id: string;
	speaker: string;
	startMs: number;
	endMs: number;
};

export type NarrationScene = {
	id: string;
	fromFrame: number;
	durationFrames: number;
	captions: Caption[];
	voice: {file: string; from: number; frames: number} | null;
	language?: string;
	// spoken span of every plan line, for sound cues anchored to lines
	lines?: NarrationLine[];
	words?: NarrationWord[];
	mouth?: Record<string, MouthKey[]>;
};

export type Narration = {
	fps: number;
	release: string;
	durationFrames: number;
	scenes: NarrationScene[];
};

export type SceneInput =
	| {
			id: string;
			kind: 'voice';
			voiceFile: string;
			voiceSeconds: number;
			// null = the default tailFrames
			tailFrames: number | null;
			plan: ScenePlan;
			lines: {aligned: AlignedLine; caption: string; speaker: string}[];
	  }
	| {id: string; kind: 'silent'; frames: number};

export const buildNarration = ({
	scenes,
	fps,
	leadFrames,
	tailFrames,
	release,
	catalog,
	paginate,
}: {
	scenes: SceneInput[];
	fps: number;
	leadFrames: number;
	tailFrames: number;
	release: string;
	catalog: Catalog;
	paginate: boolean;
}): {narration: Narration; warnings: string[]} => {
	if (!/^[0-9a-f]{16}$/.test(release)) {
		throw new Error('release must be 16 lowercase hex characters');
	}

	const warnings: string[] = [];
	let fromFrame = 0;
	const out: NarrationScene[] = scenes.map((scene) => {
		if (scene.kind === 'silent') {
			const silent: NarrationScene = {
				id: scene.id,
				fromFrame,
				durationFrames: scene.frames,
				captions: [],
				voice: null,
			};
			fromFrame += scene.frames;
			return silent;
		}

		const frames = Math.ceil(scene.voiceSeconds * fps - 1e-9);
		const durationFrames =
			leadFrames + frames + (scene.tailFrames ?? tailFrames);
		const sceneEndMs = Math.floor((durationFrames * 1000) / fps);
		const lead = leadFrames / fps;
		const ms = (lineId: string, t: number) =>
			Math.round((lead + placeTime(scene.plan, lineId, t)) * 1000);

		const languages = [...new Set(scene.lines.map((l) => l.aligned.language))];
		const report = buildCaptions(
			scene.lines.map((l) => ({
				text: l.caption,
				language: l.aligned.language,
				startMs: ms(l.aligned.id, l.aligned.start),
				endMs: ms(l.aligned.id, l.aligned.end),
			})),
			catalog,
			{sceneEndMs, paginate},
		);
		warnings.push(...report.warnings.map((w) => `${scene.id}: ${w}`));

		const words: NarrationWord[] = [];
		const lineSpans: NarrationLine[] = scene.lines.map((l) => ({
			id: l.aligned.id,
			speaker: l.speaker,
			startMs: ms(l.aligned.id, l.aligned.start),
			endMs: ms(l.aligned.id, l.aligned.end),
		}));
		const mouth: Record<string, MouthKey[]> = {};
		for (const l of scene.lines) {
			const lineWords = l.aligned.units.map((u) => ({
				text: u.text,
				speaker: l.speaker,
				startMs: ms(l.aligned.id, u.start),
				endMs: ms(l.aligned.id, u.end),
			}));
			words.push(...lineWords);
			mouth[l.speaker] = [
				...(mouth[l.speaker] ?? []),
				...buildMouth(lineWords, l.aligned.language, catalog),
			];
		}

		const voiced: NarrationScene = {
			id: scene.id,
			fromFrame,
			durationFrames,
			captions: report.captions,
			voice: {file: scene.voiceFile, from: leadFrames, frames},
			language: languages.length === 1 ? languages[0] : languages.join('+'),
			lines: lineSpans,
			words,
			mouth,
		};
		fromFrame += durationFrames;
		return voiced;
	});

	return {
		narration: {fps, release, durationFrames: fromFrame, scenes: out},
		warnings,
	};
};

export const writeJsonAtomic = (file: string, data: unknown) => {
	mkdirSync(path.dirname(file), {recursive: true});
	const temporary = `${file}.${randomUUID()}.tmp`;
	writeFileSync(temporary, JSON.stringify(data, null, 2) + '\n');
	renameSync(temporary, file);
};
