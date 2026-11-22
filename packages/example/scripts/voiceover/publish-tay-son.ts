import {createHash, randomUUID} from 'node:crypto';
import {
	mkdirSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import path from 'node:path';
import {
	narrationMetadataFile,
	narrationSchema,
} from '../../src/TaySon/narration';

const argument = process.argv[2];
if (!argument)
	throw new Error(
		'Pass the manifest.json path printed by the Tay Son voiceover command.',
	);
const root = path.resolve(import.meta.dir, '../../../..');
const manifestFile = path.resolve(argument);
const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
const sha256 = (contents: ArrayLike<number>) =>
	createHash('sha256').update(new Uint8Array(contents)).digest('hex');

if (
	manifest.provider !== 'elevenlabs' ||
	manifest.project !== 'tay-son' ||
	manifest.complete !== true ||
	typeof manifest.releaseFingerprint !== 'string' ||
	!Array.isArray(manifest.scenes) ||
	manifest.sourceSha256 !==
		sha256(
			readFileSync(path.join(root, 'packages/example/src/TaySon/story.ts')),
		)
)
	throw new Error(
		'Incomplete Tay Son release or narration for a different script.',
	);

const metadata = narrationSchema.parse({
	fps: manifest.fps,
	durationFrames: manifest.durationFrames,
	release: manifest.releaseFingerprint.slice(0, 16),
	scenes: manifest.scenes,
});

const assets = metadata.scenes.map(({file}, i) => {
	const data = readFileSync(path.join(path.dirname(manifestFile), file));
	if (sha256(data) !== manifest.scenes[i].audioSha256)
		throw new Error(`Incorrect checksum for ${file}.`);
	return {file, data};
});

const publicDir = path.join(root, 'out', manifest.project, 'public');
const voiceDir = path.join(publicDir, 'tay-son', 'voice', metadata.release);
mkdirSync(voiceDir, {recursive: true});
for (const {file, data} of assets) {
	writeFileSync(path.join(voiceDir, file), new Uint8Array(data));
}

// Publish the pointer only once the complete set is ready. No credentials or
// provider metadata are served in Studio's public folder.
const final = path.join(publicDir, narrationMetadataFile);
const temporary = `${final}.${randomUUID()}.tmp`;
try {
	writeFileSync(temporary, JSON.stringify(metadata, null, 2) + '\n');
	renameSync(temporary, final);
} finally {
	rmSync(temporary, {force: true});
}

console.log(
	`Studio ready: ${assets.length} narrated scenes, ${metadata.durationFrames / metadata.fps}s. ${final}`,
);
