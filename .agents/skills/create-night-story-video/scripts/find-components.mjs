import {readFileSync, readdirSync, realpathSync} from 'node:fs';
import {createRequire} from 'node:module';
import {isAbsolute, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = realpathSync(
	fileURLToPath(new URL('../../../../', import.meta.url)),
);
const usage =
	'Usage: node .agents/skills/create-night-story-video/scripts/find-components.mjs <source-dir> <keyword> [keyword ...]';
const [directory, ...terms] = process.argv.slice(2);
const keywords = terms.map((word) => word.trim().toLowerCase()).filter(Boolean);
if (directory === '--help') {
	console.log(usage);
	process.exit(0);
}
if (!directory || !keywords.length) {
	console.error(usage);
	process.exit(2);
}

const skip = new Set([
	'node_modules',
	'dist',
	'build',
	'out',
	'coverage',
	'public',
	'tests',
	'test',
	'__tests__',
	'fixtures',
	'e2e',
]);
function* sourceFiles(dir) {
	const entries = readdirSync(dir, {withFileTypes: true});
	entries.sort((a, b) => a.name.localeCompare(b.name, 'en'));
	for (const entry of entries) {
		if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
		const path = join(dir, entry.name);
		if (entry.isDirectory() && !skip.has(entry.name.toLowerCase())) {
			yield* sourceFiles(path);
		} else if (
			entry.isFile() &&
			/\.[cm]?[jt]sx?$/i.test(entry.name) &&
			!/\.(?:d|test|spec)\.[cm]?[jt]sx?$/i.test(entry.name)
		) {
			yield path;
		}
	}
}

function candidates(ts, file, code) {
	const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
	const matches = new Map();
	const remember = (name, tag, node, hint = '') => {
		if (!/^[A-Z][\w$]*$/.test(name) && name !== 'default' && name !== '*')
			return;
		const line =
			source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
		matches.set(name === '*' ? `*:${line}` : name, {name, tag, line, hint});
	};
	for (const node of source.statements) {
		const modifiers = ts.canHaveModifiers(node) ? ts.getModifiers(node) : [];
		const has = (kind) => modifiers?.some((modifier) => modifier.kind === kind);
		if (has(ts.SyntaxKind.DeclareKeyword)) continue;
		const tag = has(ts.SyntaxKind.DefaultKeyword)
			? 'default'
			: has(ts.SyntaxKind.ExportKeyword)
				? 'export'
				: 'local';
		if (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) {
			remember(node.name?.text ?? 'default', tag, node);
		} else if (ts.isVariableStatement(node)) {
			for (const declaration of node.declarationList.declarations) {
				if (ts.isIdentifier(declaration.name) && declaration.initializer) {
					remember(declaration.name.text, tag, declaration);
				}
			}
		}
	}
	for (const node of source.statements) {
		if (ts.isExportAssignment(node) && !node.isExportEquals) {
			const name = ts.isIdentifier(node.expression)
				? node.expression.text
				: 'default';
			remember(/^[A-Z]/.test(name) ? name : 'default', 'default', node, name);
		} else if (ts.isExportDeclaration(node) && !node.isTypeOnly) {
			const target = node.moduleSpecifier?.getText(source) ?? '';
			const tag = target ? 're-export' : 'export';
			if (node.exportClause && ts.isNamedExports(node.exportClause)) {
				for (const specifier of node.exportClause.elements) {
					if (specifier.isTypeOnly) continue;
					const name = specifier.name.text;
					remember(
						name,
						name === 'default' && !target ? 'default' : tag,
						specifier,
						[specifier.propertyName?.text, target].filter(Boolean).join(' '),
					);
				}
			} else if (node.exportClause && ts.isNamespaceExport(node.exportClause)) {
				remember(node.exportClause.name.text, 're-export', node, target);
			} else if (target) {
				remember('*', 're-export', node, target);
			}
		}
	}
	return matches.values();
}

try {
	const from = realpathSync(resolve(repo, directory));
	const scope = relative(repo, from);
	if (scope === '..' || scope.startsWith(`..${sep}`) || isAbsolute(scope)) {
		throw new Error('Chọn thư mục mã nguồn trong repo.');
	}
	const require = createRequire(join(repo, 'packages/example/package.json'));
	const ts = require('typescript');
	let count = 0;
	for (const file of sourceFiles(from)) {
		const path = relative(repo, file).split(sep).join('/');
		const code = readFileSync(file, 'utf8');
		const searchable = `${path}\n${code}`.toLowerCase();
		if (!keywords.some((word) => searchable.includes(word))) continue;
		const entry = /\bregisterRoot\b/.test(code) ? '; registerRoot?' : '';
		for (const choice of candidates(ts, file, code)) {
			const haystack = `${path} ${choice.name} ${choice.hint}`.toLowerCase();
			if (!keywords.some((word) => haystack.includes(word))) continue;
			console.log(
				`[${choice.tag}${entry}] ${path}:${choice.line} #${choice.name}${choice.hint ? ` (${choice.hint})` : ''}`,
			);
			count++;
		}
	}
	if (!count)
		console.log(
			'Không thấy ứng viên. Kiểm tra từ khóa khác và nơi sử dụng bằng grep/glob.',
		);
} catch (error) {
	console.error(`Dò component thất bại: ${error.message}`);
	if (error.code === 'MODULE_NOT_FOUND')
		console.error(
			'Không có TypeScript đã cài trong packages/example; dùng grep/glob.',
		);
	process.exitCode = 2;
}
