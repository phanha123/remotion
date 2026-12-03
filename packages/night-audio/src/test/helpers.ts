import {mkdtempSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createCatalog, EMPTY_CONFIG} from '../catalog';
import type {FetchLike} from '../client';
import {runTool} from '../tools';

export const tempDir = () => mkdtempSync(path.join(tmpdir(), 'night-audio-'));

export const refuseFetch: FetchLike = () => {
	throw new Error('This test must not reach the network.');
};

export const FAKE_KEY = 'sk_test0123456789abcdefABCDEF';

export type Call = {
	url: string;
	method: string;
	headers: Record<string, string>;
	body: unknown;
};

// Scripted fake of api.elevenlabs.io. Each handler returns a Response.
export const mockFetch = (
	handlers: ((call: Call, index: number) => Response)[],
) => {
	const calls: Call[] = [];
	const impl: FetchLike = (url, init) => {
		const call: Call = {
			url,
			method: init.method,
			headers: init.headers,
			body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body,
		};
		calls.push(call);
		const handler = handlers[Math.min(calls.length - 1, handlers.length - 1)];
		return Promise.resolve(handler(call, calls.length - 1));
	};

	return {impl, calls};
};

export const json = (
	data: unknown,
	status = 200,
	headers: Record<string, string> = {},
) =>
	new Response(JSON.stringify(data), {
		status,
		headers: {'content-type': 'application/json', ...headers},
	});

export const samplePlan = (overrides: Record<string, unknown> = {}) => ({
	schema: 1,
	episode: 'test-episode',
	budgetCredits: 5000,
	narrator: 'narrator',
	voices: {
		narrator: {voiceId: 'voice-narrator', model: 'eleven_v4'},
		hero: {voiceId: 'voice-hero', model: 'eleven_v4'},
	},
	lines: [
		{
			id: 'l1',
			scene: 's1',
			text: 'Mưa đã tạnh. Gió rừng lùa qua khe vách nứa.',
		},
		{
			id: 'l2',
			scene: 's1',
			text: 'Năm phiến đá nằm im trong gian nhà in.',
			direction: 'warmly',
		},
		{id: 'l3', scene: 's1', speaker: 'hero', text: 'Đợi gì nữa?'},
		{id: 'l4', scene: 's2', text: 'Hồ Nhạc khựng lại.'},
	],
	...overrides,
});

export const catalog = createCatalog(EMPTY_CONFIG);
export const CONCURRENCY = catalog.concurrencyTable;

export const hasFfmpeg = (() => {
	try {
		runTool('ffmpeg', ['-version'], {capture: false});
		runTool('ffprobe', ['-version'], {capture: false});
		return true;
	} catch {
		return false;
	}
})();

// Multilingual schema-2 plan used by the integration tests.
export const multilingualPlan = (overrides: Record<string, unknown> = {}) => ({
	schema: 2,
	episode: 'multi-demo',
	budgetCredits: 5000,
	language: 'auto',
	narrator: 'narrator',
	speakers: {
		narrator: {
			voices: {vi: 'v-vi', en: 'v-en', ja: 'v-ja', zh: 'v-zh', ko: 'v-ko'},
		},
		hero: {voiceId: 'v-hero', emotion: 'tense'},
	},
	lines: [
		{
			id: 'vi1',
			scene: 'mo',
			text: 'Mưa đã tạnh. Gió rừng lùa qua khe vách nứa.',
		},
		{
			id: 'vi2',
			scene: 'mo',
			text: 'Năm phiến đá nằm im trong gian nhà in.',
			emotion: 'calm',
		},
		{id: 'hero1', scene: 'mo', speaker: 'hero', text: 'Đợi gì nữa?'},
		{
			id: 'en1',
			scene: 'en',
			text: 'The rain had stopped. Wind slipped through the bamboo walls.',
		},
		{
			id: 'ja1',
			scene: 'ja',
			text: '雨はやんだ。竹の壁のすきまから風が吹きこむ。',
		},
		{id: 'zh1', scene: 'zh', text: '雨停了。风从竹墙的缝隙里吹进来。'},
		{
			id: 'ko1',
			scene: 'ko',
			text: '비가 그쳤다. 대나무 벽 틈으로 바람이 들어왔다.',
		},
	],
	...overrides,
});

const toneCache = new Map<string, Uint8Array<ArrayBuffer>>();

// Local MP3 of the requested length (ffmpeg lavfi sine). Used as fake TTS audio.
export const tone = (seconds: number): Uint8Array<ArrayBuffer> => {
	const key = seconds.toFixed(2);
	const cached = toneCache.get(key);
	if (cached) {
		return cached;
	}

	const file = path.join(tempDir(), 'tone.mp3');
	runTool(
		'ffmpeg',
		[
			'-hide_banner',
			'-loglevel',
			'error',
			'-f',
			'lavfi',
			'-i',
			`sine=frequency=220:duration=${key}`,
			'-ac',
			'1',
			'-ar',
			'44100',
			'-b:a',
			'64k',
			'-y',
			file,
		],
		{capture: false},
	);
	const bytes = Uint8Array.from(readFileSync(file));
	toneCache.set(key, bytes);
	return bytes;
};

// Synthetic character alignment: every character of `text` gets an equal slot
// after a short lead-in, like the real `with-timestamps` response.
export const fakeAlignment = (text: string, perChar = 0.06, lead = 0.15) => {
	const characters = [...text];
	return {
		characters,
		character_start_times_seconds: characters.map((_, i) =>
			Number((lead + i * perChar).toFixed(3)),
		),
		character_end_times_seconds: characters.map((_, i) =>
			Number((lead + (i + 1) * perChar).toFixed(3)),
		),
	};
};

// Fake api.elevenlabs.io for TTS-with-timestamps and STT.
export const fakeElevenLabs = ({
	transcripts,
	creditsPerChar,
}: {
	transcripts: ((form: FormData) => unknown) | null;
	creditsPerChar: number;
}) => {
	const calls: Call[] = [];
	// simulated subscription character_count
	let used = 1000;
	const impl: FetchLike = (url, init) => {
		const body =
			typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
		calls.push({url, method: init.method, headers: init.headers, body});
		if (url.includes('/with-timestamps')) {
			const dialogue = body as {inputs?: {text: string; voice_id: string}[]};
			// Dialogue: the separator between inputs in the real alignment is not
			// documented, so the fake joins them with a space (not the engine's
			// newline) to exercise glyph-based alignment.
			const text = dialogue.inputs
				? dialogue.inputs.map((i) => i.text).join(' ')
				: (body as {text: string}).text;
			const alignment = fakeAlignment(text);
			const seconds = 0.15 + [...text].length * 0.06 + 0.3;
			let cursor = 0;
			const voiceSegments = dialogue.inputs?.map((input, index) => {
				const start = cursor;
				cursor += [...input.text].length + 1;
				return {
					voice_id: input.voice_id,
					start_time_seconds: alignment.character_start_times_seconds[start],
					end_time_seconds: alignment.character_end_times_seconds[cursor - 2],
					character_start_index: start,
					character_end_index: cursor - 1,
					dialogue_input_index: index,
				};
			});
			return Promise.resolve(
				json(
					{
						audio_base64: Buffer.from(tone(seconds)).toString('base64'),
						alignment,
						normalized_alignment: alignment,
						...(voiceSegments ? {voice_segments: voiceSegments} : {}),
					},
					200,
					{
						'character-cost': String(Math.round(text.length * creditsPerChar)),
						'request-id': `req_${calls.length}`,
					},
				),
			);
		}

		if (url.includes('/v1/user/subscription')) {
			return Promise.resolve(json({tier: 'creator', character_count: used}));
		}

		if (url.includes('/v1/sound-generation') || url.includes('/v1/music')) {
			const b = body as {duration_seconds?: number; music_length_ms?: number};
			const seconds =
				b.duration_seconds ??
				(b.music_length_ms ? b.music_length_ms / 1000 : 2);
			const cost = Math.round(seconds * 10);
			used += cost;
			// Like the real API (2026-12-02): Music sends no character-cost header.
			const headers: Record<string, string> = {
				'content-type': 'audio/mpeg',
				'request-id': `snd_${calls.length}`,
			};
			if (url.includes('/v1/sound-generation')) {
				headers['character-cost'] = String(cost);
			}

			return Promise.resolve(
				new Response(tone(seconds), {status: 200, headers}),
			);
		}

		if (url.includes('/v1/speech-to-text') && transcripts) {
			return Promise.resolve(
				json(transcripts(body as FormData), 200, {
					'request-id': `stt_${calls.length}`,
				}),
			);
		}

		return Promise.resolve(json({detail: {code: 'not_found'}}, 404));
	};

	return {impl, calls};
};
