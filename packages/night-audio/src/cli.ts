import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {createCache} from './cache';
import {type Catalog, loadCatalog} from './catalog';
import {createClient, type FetchLike} from './client';
import {findTools} from './conform';
import {detectLanguage} from './detect';
import {
	DEFAULT_CACHE_DIR,
	getApiKey,
	LEGACY_CACHE_DIR,
	loadEnv,
	parseEnvFile,
	redact,
	REPO_ROOT,
} from './env';
import {calibrationFromLedger, estimatePlan} from './estimate';
import {createLedger, createSpendGuard, summarizeLedger} from './ledger';
import {scanLegacyCache, summarizeLegacy} from './legacy';
import {buildPls, lexiconVersion, parseLexicon} from './lexicon';
import {masterEpisode} from './master';
import {mixEpisode, type SoundJson} from './mix';
import type {Narration} from './narration';
import {writeJsonAtomic} from './narration';
import {
	alignFromCache,
	buildEpisode,
	compareChunk,
	defaultOutDir,
} from './pipeline';
import {loadAudioPlan, parseAudioPlan} from './plan';
import {alignmentQa, type Issue} from './qa';
import {estimateSound, prepareAssets, searchLibrary} from './sound-assets';
import {loadSoundPlan, parseSoundPlan} from './sound-plan';
import {type StoryBeat, storyToPlan} from './story';
import {transcribe} from './stt';
import {
	approveVoice,
	buildSamples,
	missingApprovals,
	readApprovals,
	synthesizeChunks,
} from './synth';
import {buildTtsChunks, resolvePlan} from './tts-request';

const USAGE = `night-audio <command> [options]

Free (offline, no credits):
  estimate <plan.json>          characters/credits a generate run would spend, minus cache hits
  detect <plan.json>|--text "…" language detection per line
  resolve <plan.json>           chosen language/model/voice/emotion per line
  build <plan.json> [--out dir] [--paginate] [--ffmpeg path]
                                align + cut + captions + lip-sync -> narration.json (cache only)
  qa <plan.json>                alignment checks (coverage, silences, rate)
  lexicon <lexicon.json> --out <file.pls>
  approvals [--cache dir]       list approved voices
  approve <plan.json> --voice <key>   approve a voice after listening to its sample
  legacy-scan [--verify]        read-only report on out/voiceover/elevenlabs
  ledger [--episode slug]       credits actually spent
  models                        catalog: models, languages, rates

Paid (refused unless --confirm-spend; budget = plan.budgetCredits):
  sample <plan.json>            one short sample per (speaker, language, model, voice)
  generate <plan.json>          all chunks; needs approved voices
  qa <plan.json> --stt          Scribe transcript vs script (misread/missing/extra/repeat)
  sound-generate <sound-plan.json>  ElevenLabs music/SFX assets of a sound plan

Story bridge (free):
  from-story <story.ts> [--voice <narrator voice id>] [--export story] [--episode slug]
             (voice/model default to ELEVENLABS_VOICE_ID / ELEVENLABS_MODEL_ID in .env)
             [--model eleven_v4] [--language vi] [--budget 5000] [--lead-frames 8]
             [--speaker hero=<voice id>] [--dialogue <sceneId>] [--out dir]
                                audio-plan.json (+ night-audio.config.json) from an
                                illustrated-story script; narration.json then passes
                                the episode's own createTimeline validator

Sound (free unless noted):
  sound-estimate <sound-plan.json>  credits for uncached ElevenLabs music/SFX (others are free)
  mix <sound-plan.json> --narration <narration.json> [--ffmpeg path]
                                procedural/file/library assets + cached ElevenLabs assets ->
                                per-scene ducked stems + sound.json next to narration.json
  master --narration <narration.json> [--out master.wav]
                                narration + stems -> EBU R128 master (-14 LUFS, <= -1 dBTP)
  library add <file> --kind music|ambience|sfx --tags a --tags b [--license text]
  library search --kind <kind> --tags a

Options: --cache <dir> --config <night-audio.config.json> --json --allow-unpriced`;

export type CliDeps = {
	log: (line: string) => void;
	fetchImpl: FetchLike | null;
	env: Record<string, string | undefined>;
	// .env file to read the key from; null = only `env` is used (tests).
	envFile: string | null;
	baseUrl: string | null;
};

const formatIssues = (issues: Issue[]) =>
	issues.map(
		(i) =>
			`! ${i.lineId} ${i.kind}${i.at === null ? '' : ` @${i.at.toFixed(2)}s`}: ${i.detail}`,
	);

export const runCli = async (
	argv: string[],
	deps: CliDeps,
): Promise<number> => {
	const {values, positionals} = parseArgs({
		args: argv,
		allowPositionals: true,
		options: {
			cache: {type: 'string'},
			config: {type: 'string'},
			episode: {type: 'string'},
			out: {type: 'string'},
			text: {type: 'string'},
			voice: {type: 'string', multiple: true},
			narration: {type: 'string'},
			export: {type: 'string'},
			model: {type: 'string'},
			language: {type: 'string'},
			budget: {type: 'string'},
			dialogue: {type: 'string', multiple: true},
			speaker: {type: 'string', multiple: true},
			'lead-frames': {type: 'string'},
			kind: {type: 'string'},
			tags: {type: 'string', multiple: true},
			license: {type: 'string'},
			ffmpeg: {type: 'string'},
			json: {type: 'boolean', default: false},
			verify: {type: 'boolean', default: false},
			paginate: {type: 'boolean', default: false},
			stt: {type: 'boolean', default: false},
			'confirm-spend': {type: 'boolean', default: false},
			'allow-unpriced': {type: 'boolean', default: false},
			help: {type: 'boolean', default: false},
		},
	});
	const [command, ...rest] = positionals;
	const cacheDir = path.resolve(values.cache ?? DEFAULT_CACHE_DIR);
	const cache = createCache(cacheDir);
	const ledger = createLedger(path.join(cacheDir, 'ledger.jsonl'));
	const print = (human: string, data: unknown) =>
		deps.log(values.json ? JSON.stringify(data, null, 2) : human);
	const catalog: Catalog = loadCatalog({
		overridesDir: path.join(cacheDir, 'catalog'),
		projectConfig: values.config
			? path.resolve(values.config)
			: rest[0]
				? path.join(
						path.dirname(path.resolve(rest[0])),
						'night-audio.config.json',
					)
				: null,
	});
	const plan = () => {
		if (!rest[0]) {
			throw new Error(`Usage: night-audio ${command} <plan.json>`);
		}

		return loadAudioPlan(rest[0], catalog);
	};

	const paidClient = (budget: number) => {
		// Refuse before reading any key file.
		if (!values['confirm-spend']) {
			throw new Error(
				`"${command}" spends credits. Run "estimate" first, get the user's approval for this exact step, then re-run with --confirm-spend.`,
			);
		}

		if (deps.envFile !== null) {
			loadEnv(deps.envFile, deps.env);
		}

		const guard = createSpendGuard({
			confirmed: values['confirm-spend'],
			budgetCredits: budget,
			allowUnpriced: values['allow-unpriced'],
		});
		const client = createClient({
			apiKey: getApiKey(deps.env),
			fetchImpl: deps.fetchImpl,
			baseUrl: deps.baseUrl,
			timeoutMs: null,
			max429Retries: null,
			sleep: null,
			concurrency: catalog.concurrencyTable,
		});
		return {client, guard};
	};

	if (!command || values.help) {
		deps.log(USAGE);
		return 0;
	}

	if (command === 'estimate') {
		const p = plan();
		const e = estimatePlan(p, catalog, cache, ledger.read());
		print(
			[
				`Episode ${e.episode}: ${e.requests} requests (${e.cachedRequests} cached)`,
				`Characters: ${e.totalChars} total, ${e.billableChars} billable; languages ${Object.entries(
					e.languages,
				)
					.map(([l, n]) => `${l}:${n}`)
					.join(' ')}`,
				...Object.entries(e.byModel).map(
					([model, m]) =>
						`  ${model}: ${m.chars} chars ≈ ${m.credits ?? '?'} credits${m.measuredRate ? '' : ' (rate not measured)'}`,
				),
				`Estimated: ${e.estimatedCredits === null ? 'unknown' : `≈ ${e.estimatedCredits}`} credits / budget ${e.budgetCredits} -> ${
					e.withinBudget === null
						? 'UNKNOWN'
						: e.withinBudget
							? 'OK'
							: 'OVER BUDGET'
				}`,
				...e.warnings.map((w) => `! ${w}`),
				'Nothing was sent. This is not a quote; the ledger records real character-cost.',
			].join('\n'),
			e,
		);
		return e.withinBudget === false ? 2 : 0;
	}

	if (command === 'detect') {
		const items =
			values.text !== undefined
				? [{id: 'text', text: values.text}]
				: plan().lines.map((l) => ({id: l.id, text: l.text}));
		const out = items.map((i) => ({
			id: i.id,
			...detectLanguage(i.text, catalog),
		}));
		print(
			out
				.map(
					(d) =>
						`${d.id}: ${d.language} (${d.confidence.toFixed(2)})${d.mixed ? ` mixed +${d.secondary.join(',')}` : ''} — ${d.reason}`,
				)
				.join('\n'),
			out,
		);
		return 0;
	}

	if (command === 'resolve') {
		const resolved = resolvePlan(plan(), catalog).map((r) => ({
			id: r.line.id,
			speaker: r.speaker,
			language: r.language,
			languageSource: r.languageSource,
			model: r.model.id,
			voiceId: r.voiceId,
			emotion: r.emotion,
			tag: r.tag,
			voiceSettings: r.voiceSettings,
			spoken: r.spoken,
			warnings: r.warnings,
		}));
		print(
			resolved
				.map(
					(r) =>
						`${r.id} [${r.speaker}] ${r.language}(${r.languageSource}) ${r.model} voice=${r.voiceId}${r.tag ? ` [${r.tag}]` : ''}${r.warnings.length ? `\n  ! ${r.warnings.join('\n  ! ')}` : ''}`,
				)
				.join('\n'),
			resolved,
		);
		return 0;
	}

	if (command === 'sample' || command === 'generate') {
		const p = plan();
		const {client, guard} = paidClient(p.budgetCredits);
		const calibration = calibrationFromLedger(ledger.read());
		if (command === 'sample') {
			const samples = buildSamples(p, catalog);
			const sampled = await synthesizeChunks({
				chunks: samples.map((s) => s.chunk),
				catalog,
				client,
				cache,
				ledger,
				guard,
				episode: p.episode,
				calibration,
			});
			print(
				[
					...sampled.map(
						(r, i) =>
							`${samples[i].voice.speaker}/${samples[i].voice.language} ${samples[i].voice.model} voice=${samples[i].voice.voiceId}${r.cached ? ' (cached)' : ''}\n  listen: ${r.hit.audioPath}\n  approve: night-audio approve ${rest[0]} --voice ${samples[i].voice.key}`,
					),
					`Spent ≈ ${Math.ceil(guard.spent())} credits.`,
				].join('\n'),
				{
					samples: samples.map((s, i) => ({
						...s.voice,
						audio: sampled[i].hit.audioPath,
					})),
					spent: guard.spent(),
				},
			);
			return 0;
		}

		const chunks = buildTtsChunks(p, catalog);
		const missing = missingApprovals(chunks, cache);
		if (missing.length > 0) {
			throw new Error(
				`Voices not approved yet:\n${missing
					.map(
						(m) =>
							`- ${m.speaker}/${m.language} ${m.model} ${m.voiceId} (key ${m.key})`,
					)
					.join(
						'\n',
					)}\nRun "sample", listen, then "approve --voice <key>". Nothing was sent.`,
			);
		}

		const results = await synthesizeChunks({
			chunks,
			catalog,
			client,
			cache,
			ledger,
			guard,
			episode: p.episode,
			calibration,
		});
		const paid = results.filter((r) => !r.cached).length;
		print(
			`${results.length} chunks ready (${paid} generated, ${results.length - paid} from cache). Spent ≈ ${Math.ceil(guard.spent())} credits. Next: night-audio build ${rest[0]}`,
			{chunks: results.length, generated: paid, spent: guard.spent()},
		);
		return 0;
	}

	if (command === 'approve') {
		const p = plan();
		const keys = values.voice ?? [];
		if (keys.length === 0) {
			throw new Error(
				'Pass --voice <key> (printed by "sample") for each voice you listened to.',
			);
		}

		const samples = buildSamples(p, catalog);
		const approved = keys.map((key) => {
			const sample = samples.find((s) => s.voice.key === key);
			if (!sample) {
				throw new Error(`Voice key ${key} is not used by this plan.`);
			}

			return approveVoice(cache, sample.voice, sample.chunk.fingerprint);
		});
		print(
			approved
				.map(
					(a) => `approved ${a.speaker}/${a.language} ${a.model} ${a.voiceId}`,
				)
				.join('\n'),
			approved,
		);
		return 0;
	}

	if (command === 'approvals') {
		const list = [...readApprovals(cache).values()];
		print(
			list
				.map(
					(a) =>
						`${a.key} ${a.speaker}/${a.language} ${a.model} ${a.voiceId} ${a.approvedAt}`,
				)
				.join('\n') || 'No approvals.',
			list,
		);
		return 0;
	}

	if (command === 'build') {
		const p = plan();
		const outDir = path.resolve(
			values.out ?? defaultOutDir(REPO_ROOT, p.episode),
		);
		const result = buildEpisode({
			plan: p,
			catalog,
			cache,
			outDir,
			tools: findTools(values.ffmpeg ?? null),
			// policy default (data/policy.json captions.paginate), or forced by --paginate
			paginate: values.paginate || catalog.policy.captions.paginate,
		});
		print(
			[
				`narration.json: ${result.narrationPath}`,
				`release ${result.narration.release}, ${result.narration.scenes.length} scenes, ${result.narration.durationFrames} frames @ ${result.narration.fps}fps`,
				...result.warnings.map((w) => `! ${w}`),
				...formatIssues(result.issues),
			].join('\n'),
			{
				narrationPath: result.narrationPath,
				release: result.narration.release,
				warnings: result.warnings,
				issues: result.issues,
			},
		);
		return result.issues.length > 0 ? 3 : 0;
	}

	if (command === 'qa') {
		const p = plan();
		const tools = values.stt ? findTools(values.ffmpeg ?? null) : null;
		const aligned = alignFromCache(p, catalog, cache, tools);
		const issues: Issue[] = alignmentQa(
			aligned.flatMap((a) => a.lines),
			catalog,
		);
		const comparisons = [];
		if (values.stt) {
			const {client, guard} = paidClient(p.budgetCredits);
			const {sttModel} = catalog.policy.qa;
			for (const a of aligned) {
				const {transcript} = await transcribe({
					audioPath: a.audioPath,
					durationSeconds: a.duration,
					language: a.chunk.language,
					model: sttModel,
					catalog,
					client,
					cache,
					ledger,
					guard,
					episode: p.episode,
				});
				const c = compareChunk(a, transcript, catalog);
				comparisons.push(...c.results);
				issues.push(...c.issues);
			}
		}

		print(
			[
				`${aligned.length} chunks, ${aligned.reduce((n, a) => n + a.lines.length, 0)} lines checked${values.stt ? ' (alignment + STT)' : ' (alignment only; add --stt to compare a transcript)'}`,
				...comparisons.map(
					(c) =>
						`${c.passed ? 'ok ' : 'BAD'} ${c.lineId} ${c.language} error rate ${(c.errorRate * 100).toFixed(1)}%`,
				),
				...formatIssues(issues),
			].join('\n'),
			{issues, comparisons},
		);
		return issues.length > 0 || comparisons.some((c) => !c.passed) ? 3 : 0;
	}

	if (command === 'from-story') {
		const storyFile = rest[0];
		// Defaults from the repository .env (ELEVENLABS_VOICE_ID / _MODEL_ID).
		// Only these two names are read here; the API key stays unloaded.
		const envFileValues =
			deps.envFile !== null && existsSync(deps.envFile)
				? parseEnvFile(readFileSync(deps.envFile, 'utf8'))
				: {};
		const fromEnv = (name: string) =>
			deps.env[name]?.trim() || envFileValues[name]?.trim() || null;
		const narratorVoiceId = values.voice?.[0] ?? fromEnv('ELEVENLABS_VOICE_ID');
		if (!storyFile || !narratorVoiceId) {
			throw new Error(
				'Usage: night-audio from-story <story.ts> --voice <narrator voice id> (or set ELEVENLABS_VOICE_ID in the repository .env)',
			);
		}

		const abs = path.resolve(storyFile);
		const mod = (await import(pathToFileURL(abs).href)) as Record<
			string,
			unknown
		>;
		const story = mod[values.export ?? 'story'];
		if (!story || typeof story !== 'object') {
			throw new Error(
				`${storyFile} has no export "${values.export ?? 'story'}".`,
			);
		}

		const fps =
			typeof mod.fps === 'number' ? mod.fps : catalog.policy.timeline.fps;
		const episode =
			values.episode ??
			path
				.basename(path.dirname(abs))
				.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
				.toLowerCase();
		const speakers = Object.fromEntries(
			(values.speaker ?? []).map((pair) => {
				const [key, id] = pair.split('=');
				if (!key || !id) {
					throw new Error(`--speaker expects key=voiceId, got "${pair}"`);
				}

				return [key, id];
			}),
		);
		const {plan: storyPlan, config} = storyToPlan(
			story as Record<string, StoryBeat>,
			{
				episode,
				budgetCredits: Number(values.budget ?? 5000),
				fps,
				leadFrames: Number(
					values['lead-frames'] ?? catalog.policy.timeline.leadFrames,
				),
				narratorVoiceId,
				model: values.model ?? fromEnv('ELEVENLABS_MODEL_ID'),
				language: values.language ?? 'vi',
				voices: speakers,
				dialogueScenes: values.dialogue ?? [],
			},
		);
		const outDir = path.resolve(values.out ?? path.dirname(abs));
		const planPath = path.join(outDir, 'audio-plan.json');
		const configPath = path.join(outDir, 'night-audio.config.json');
		// validate before writing
		parseAudioPlan(
			storyPlan,
			loadCatalog({
				overridesDir: path.join(cacheDir, 'catalog'),
				projectConfig: null,
			}),
			outDir,
		);
		writeJsonAtomic(planPath, storyPlan);
		const wroteConfig = !existsSync(configPath);
		if (wroteConfig) {
			writeJsonAtomic(configPath, config);
		}

		print(
			[
				`${planPath}: ${storyPlan.lines.length} lines, ${storyPlan.scenes.length} scenes`,
				wroteConfig
					? `${configPath}: written (fps ${fps}, captions kept as written)`
					: `! ${configPath} exists; left unchanged (it must keep captions.fold=false and paginate=false)`,
				`Next: night-audio estimate ${planPath}`,
			].join('\n'),
			{planPath, configPath, lines: storyPlan.lines.length},
		);
		return 0;
	}

	if (command === 'sound-estimate') {
		const soundPlan = loadSoundPlan(rest[0] ?? '', catalog);
		const e = estimateSound(soundPlan, catalog, cache);
		print(
			[
				...e.assets.map(
					(a) =>
						`${a.id.padEnd(16)} ${a.source.padEnd(10)} ${a.cached ? 'cached' : a.credits === null ? '? credits' : `${a.credits} credits`}`,
				),
				`Estimated: ${e.credits === null ? 'unknown' : `≈ ${e.credits}`} credits / budget ${e.budgetCredits} -> ${
					e.withinBudget === null
						? 'UNKNOWN'
						: e.withinBudget
							? 'OK'
							: 'OVER BUDGET'
				}`,
				...e.warnings.map((w) => `! ${w}`),
				'Nothing was sent.',
			].join('\n'),
			e,
		);
		return e.withinBudget === false ? 2 : 0;
	}

	if (command === 'sound-generate' || command === 'mix') {
		const soundPlan = loadSoundPlan(rest[0] ?? '', catalog);
		const tools = findTools(values.ffmpeg ?? null);
		const paid =
			command === 'sound-generate'
				? {...paidClient(soundPlan.budgetCredits), ledger}
				: null;
		const assets = await prepareAssets({
			plan: soundPlan,
			catalog,
			cache,
			tools,
			paid,
		});
		if (command === 'sound-generate') {
			const made = Object.values(assets).filter((a) => !a.cached).length;
			print(
				`${Object.keys(assets).length} assets ready (${made} new). Spent ≈ ${Math.ceil(paid?.guard.spent() ?? 0)} credits.`,
				{assets, spent: paid?.guard.spent() ?? 0},
			);
			return 0;
		}

		if (!values.narration) {
			throw new Error('mix needs --narration <path to narration.json>');
		}

		const narrationPath = path.resolve(values.narration);
		const narration = JSON.parse(
			readFileSync(narrationPath, 'utf8'),
		) as Narration;
		const result = mixEpisode({
			plan: soundPlan,
			assets,
			narration,
			narrationDir: path.dirname(narrationPath),
			catalog,
			tools,
		});
		print(
			[
				`sound.json: ${result.soundPath}`,
				`release ${result.sound.release}: ${result.sound.stems.length} stems, ${result.sound.cues.length} cues`,
				...result.warnings.map((w) => `! ${w}`),
			].join('\n'),
			{
				soundPath: result.soundPath,
				sound: result.sound,
				warnings: result.warnings,
			},
		);
		return 0;
	}

	if (command === 'master') {
		if (!values.narration) {
			throw new Error('master needs --narration <path to narration.json>');
		}

		const narrationPath = path.resolve(values.narration);
		const dir = path.dirname(narrationPath);
		const narration = JSON.parse(
			readFileSync(narrationPath, 'utf8'),
		) as Narration;
		const soundFile = path.join(dir, 'sound.json');
		const sound = existsSync(soundFile)
			? (JSON.parse(readFileSync(soundFile, 'utf8')) as SoundJson)
			: null;
		if (sound && sound.narrationRelease !== narration.release) {
			throw new Error(
				'sound.json was mixed for a different narration release; run mix again.',
			);
		}

		const report = masterEpisode({
			narration,
			sound: sound?.stems ? sound : null,
			dir,
			catalog,
			tools: findTools(values.ffmpeg ?? null),
			output: path.resolve(values.out ?? path.join(dir, 'master.wav')),
		});
		print(
			[
				`${report.file} (${report.durationSeconds.toFixed(2)}s)`,
				`premaster ${report.premaster.integrated.toFixed(1)} LUFS / ${report.premaster.truePeak.toFixed(1)} dBTP`,
				`master    ${report.master.integrated.toFixed(1)} LUFS / ${report.master.truePeak.toFixed(1)} dBTP / LRA ${report.master.lra.toFixed(1)} -> ${report.passed ? 'PASS' : 'FAIL'} (target ${report.targetLufs} LUFS, max ${report.maxTruePeak} dBTP)`,
			].join('\n'),
			report,
		);
		return report.passed ? 0 : 3;
	}

	if (command === 'library') {
		const [action, file] = rest;
		const {kind} = values;
		if (kind !== 'music' && kind !== 'ambience' && kind !== 'sfx') {
			throw new Error('library needs --kind music|ambience|sfx');
		}

		if (action === 'add') {
			if (!file) {
				throw new Error(
					'Usage: night-audio library add <file> --kind <kind> --tags <tag>',
				);
			}

			const libraryPlan = parseSoundPlan(
				{
					schema: 1,
					episode: 'library',
					budgetCredits: 0,
					assets: {
						item: {
							kind,
							source: 'file',
							path: path.resolve(file),
							tags: values.tags ?? [],
							license: values.license ?? null,
						},
					},
					cues: [],
				},
				catalog,
				null,
			);
			const assets = await prepareAssets({
				plan: libraryPlan,
				catalog,
				cache,
				tools: findTools(values.ffmpeg ?? null),
				paid: null,
			});
			print(
				`${assets.item.cached ? 'already in' : 'added to'} library: ${assets.item.path} (${assets.item.durationSeconds.toFixed(2)}s, ${assets.item.lufs.toFixed(1)} LUFS)`,
				assets.item,
			);
			return 0;
		}

		if (action === 'search') {
			const hit = searchLibrary(cache, kind, values.tags ?? []);
			print(
				hit
					? `${hit.audioPath} ${JSON.stringify(hit.meta.extra)}`
					: 'No match.',
				hit?.meta ?? null,
			);
			return hit ? 0 : 4;
		}

		throw new Error('Usage: night-audio library add|search ...');
	}

	if (command === 'lexicon') {
		if (!rest[0] || !values.out) {
			throw new Error(
				'Usage: night-audio lexicon <lexicon.json> --out <file.pls>',
			);
		}

		const lexicon = parseLexicon(
			JSON.parse(readFileSync(rest[0], 'utf8')),
			rest[0],
		);
		writeFileSync(values.out, buildPls(lexicon));
		print(
			`${values.out}: ${lexicon.rules.length} rules, version ${lexiconVersion(lexicon)}`,
			{
				out: values.out,
				version: lexiconVersion(lexicon),
			},
		);
		return 0;
	}

	if (command === 'legacy-scan') {
		const summary = summarizeLegacy(
			scanLegacyCache(LEGACY_CACHE_DIR, {verifyHashes: values.verify}),
		);
		print(
			[
				`Legacy cache ${LEGACY_CACHE_DIR} (read-only)`,
				`${summary.valid}/${summary.entries} valid takes, ${summary.withAlignment} with alignment, ${summary.audioSeconds}s audio`,
				`${summary.approvals.length} voice approvals`,
				...summary.problems.map((pr) => `! ${pr}`),
			].join('\n'),
			summary,
		);
		return 0;
	}

	if (command === 'ledger') {
		const summary = summarizeLedger(ledger.read(), values.episode ?? null);
		print(
			`${summary.paidRequests} paid / ${summary.cacheHits} cached requests, ${summary.chars} chars, ${summary.credits} credits` +
				(summary.actualVsEstimate === null
					? ''
					: `, actual/estimate ${summary.actualVsEstimate}`),
			summary,
		);
		return 0;
	}

	if (command === 'models') {
		print(
			[
				`tier ${catalog.tier}`,
				...Object.values(catalog.models).map((m) => {
					const rate = catalog.rate(m.id);
					const price =
						rate.creditsPerChar !== null
							? `${rate.creditsPerChar} cr/char${rate.measured ? ' (measured)' : ''}`
							: rate.creditsPerSecond !== null
								? `${rate.creditsPerSecond} cr/s`
								: 'price unknown';
					return `${m.id.padEnd(26)} ${m.kind.padEnd(5)} ${m.languages === null ? 'langs ?' : `${m.languages.length} langs`} tags:${m.audioTags ? 'y' : 'n'} ${price}${m.deprecated ? ' DEPRECATED' : ''}`;
				}),
			].join('\n'),
			{tier: catalog.tier, models: catalog.models},
		);
		return 0;
	}

	throw new Error(`Unknown command "${command}".\n\n${USAGE}`);
};

if (import.meta.main) {
	runCli(process.argv.slice(2), {
		log: (line) => process.stdout.write(line + '\n'),
		fetchImpl: null,
		env: process.env,
		envFile: path.join(REPO_ROOT, '.env'),
		baseUrl: null,
	})
		.then((code) => {
			process.exitCode = code;
		})
		.catch((err: unknown) => {
			process.stderr.write(
				redact(err instanceof Error ? err.message : String(err)) + '\n',
			);
			process.exitCode = 1;
		});
}
