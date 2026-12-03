import {existsSync, readdirSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {sha256} from './fingerprint';

// Read-only view of audio bought before the engine existed
// (out/voiceover/elevenlabs/<fp>.mp3 + <fp>.mp3.json and
// <voiceFp>[.<project>].approved.json). Nothing here writes or moves files.

export type LegacyEntry = {
	fingerprint: string;
	audioPath: string;
	audioSha256: string;
	durationSeconds: number;
	requestId: string | null;
	createdAt: string;
	hasAlignment: boolean;
	valid: boolean;
	problem: string | null;
};

export type LegacyApproval = {
	file: string;
	project: string | null;
	voiceFingerprint: string;
	sampleFingerprint: string;
	approvedAt: string;
};

type LegacySidecar = {
	provider?: string;
	fingerprint?: string;
	audioSha256?: string;
	durationSeconds?: number;
	requestId?: string | null;
	createdAt?: string;
	alignment?: unknown;
};

export const scanLegacyCache = (
	dir: string,
	{verifyHashes}: {verifyHashes: boolean},
) => {
	const entries: LegacyEntry[] = [];
	const approvals: LegacyApproval[] = [];
	if (!existsSync(dir)) {
		return {entries, approvals};
	}

	for (const file of readdirSync(dir)) {
		const full = path.join(dir, file);
		const approval = /^([0-9a-f]{64})(?:\.(.+))?\.approved\.json$/.exec(file);
		if (approval) {
			try {
				const data = JSON.parse(readFileSync(full, 'utf8')) as {
					voiceFingerprint: string;
					sampleFingerprint: string;
					approvedAt: string;
				};
				approvals.push({
					file: full,
					project: approval[2] ?? null,
					voiceFingerprint: data.voiceFingerprint,
					sampleFingerprint: data.sampleFingerprint,
					approvedAt: data.approvedAt,
				});
			} catch {
				// unreadable approvals are ignored, never repaired
			}

			continue;
		}

		const sidecar = /^([0-9a-f]{64})\.mp3\.json$/.exec(file);
		if (!sidecar) {
			continue;
		}

		const fingerprint = sidecar[1];
		const audioPath = path.join(dir, `${fingerprint}.mp3`);
		let info: LegacySidecar = {};
		let problem: string | null = null;
		try {
			info = JSON.parse(readFileSync(full, 'utf8')) as LegacySidecar;
		} catch {
			problem = 'unreadable sidecar';
		}

		if (problem === null && info.fingerprint !== fingerprint) {
			problem = 'fingerprint mismatch';
		} else if (problem === null && !existsSync(audioPath)) {
			problem = 'audio missing';
		} else if (
			problem === null &&
			verifyHashes &&
			sha256(new Uint8Array(readFileSync(audioPath))) !== info.audioSha256
		) {
			problem = 'audio hash mismatch';
		} else if (
			problem === null &&
			!(typeof info.durationSeconds === 'number' && info.durationSeconds > 0)
		) {
			problem = 'invalid duration';
		}

		entries.push({
			fingerprint,
			audioPath,
			audioSha256: info.audioSha256 ?? '',
			durationSeconds: info.durationSeconds ?? 0,
			requestId: info.requestId ?? null,
			createdAt: info.createdAt ?? '',
			hasAlignment: Boolean(info.alignment),
			valid: problem === null,
			problem,
		});
	}

	return {entries, approvals};
};

export const summarizeLegacy = (scan: ReturnType<typeof scanLegacyCache>) => {
	const valid = scan.entries.filter((e) => e.valid);
	return {
		entries: scan.entries.length,
		valid: valid.length,
		withAlignment: valid.filter((e) => e.hasAlignment).length,
		audioSeconds: Math.round(
			valid.reduce((sum, e) => sum + e.durationSeconds, 0),
		),
		problems: scan.entries
			.filter((e) => !e.valid)
			.map((e) => `${e.fingerprint.slice(0, 12)}: ${e.problem}`),
		approvals: scan.approvals.map((a) => ({
			project: a.project,
			voice: a.voiceFingerprint.slice(0, 12),
			approvedAt: a.approvedAt,
		})),
	};
};
