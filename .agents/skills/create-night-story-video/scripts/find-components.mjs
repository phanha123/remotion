// Find reusable components by capability, not only by name. Read-only: it
// parses source with TypeScript and never executes the code it finds.
import {existsSync, readFileSync, readdirSync, realpathSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, isAbsolute, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const repo = realpathSync(resolve(here, '../../../..'));
const usage =
	'Usage: node .agents/skills/create-night-story-video/scripts/find-components.mjs <source-dir> <keyword | "cụm từ"> [...] [--props] [--usages] [--include-tests] [--all-names] [--no-catalog] [--limit N]';

const {values, positionals} = parseArgs({
	allowPositionals: true,
	options: {
		help: {type: 'boolean'},
		props: {type: 'boolean'},
		usages: {type: 'boolean'},
		'include-tests': {type: 'boolean'},
		'all-names': {type: 'boolean'},
		'no-catalog': {type: 'boolean'},
		limit: {type: 'string', default: '15'},
	},
});
const limit = Number(values.limit);
const [directory, ...terms] = positionals;
if (values.help) {
	console.log(usage);
	process.exit(0);
}
if (
	!directory ||
	!terms.some((term) => /[\p{L}\p{N}]/u.test(term)) ||
	!Number.isSafeInteger(limit) ||
	limit < 1
) {
	console.error(usage);
	process.exit(2);
}

// Tokens keep Vietnamese diacritics so "đèn" (lamp) does not match "đen"
// (black); an ASCII-only query token is compared with folded tokens instead.
const nfc = (text) => text.normalize('NFC').toLowerCase();
const fold = (text) =>
	text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
const tokens = (text) =>
	nfc(
		text
			.replace(/([\p{Ll}0-9])(\p{Lu})/gu, '$1 $2')
			.replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2'),
	)
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean);
const field = (text) => {
	const exact = new Set(tokens(text));
	return {exact, folded: new Set([...exact].map(fold))};
};
const tokenMatches = (query, token) =>
	token === query ||
	(query.length >= 4 && token.startsWith(query)) ||
	(token.length >= 4 &&
		query.startsWith(token) &&
		query.length - token.length <= 2);
const queries = terms.map((term) => ({
	term,
	parts: tokens(term).map((part) => ({part, ascii: /^[a-z0-9]+$/.test(part)})),
}));
const matches = (query, target) =>
	query.parts.length > 0 &&
	query.parts.every(({part, ascii}) =>
		[...(ascii ? target.folded : target.exact)].some((token) =>
			tokenMatches(part, token),
		),
	);

const skipDirs = new Set([
	'node_modules',
	'dist',
	'build',
	'out',
	'coverage',
	'public',
]);
const testWords = new Set([
	'test',
	'tests',
	'tester',
	'testbed',
	'fixtures',
	'repro',
	'e2e',
	'spec',
]);
const testLike = (path) =>
	path
		.split('/')
		.some((segment) => tokens(segment).some((word) => testWords.has(word)));
function* sourceFiles(dir) {
	const entries = readdirSync(dir, {withFileTypes: true});
	entries.sort((a, b) => a.name.localeCompare(b.name, 'en'));
	for (const entry of entries) {
		if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
		const path = join(dir, entry.name);
		if (entry.isDirectory()) {
			if (!skipDirs.has(entry.name.toLowerCase())) yield* sourceFiles(path);
		} else if (
			/\.[cm]?[jt]sx?$/i.test(entry.name) &&
			!/\.d\.[cm]?ts$/i.test(entry.name)
		) {
			yield path;
		}
	}
}
const show = (file) => relative(repo, file).split(sep).join('/');

// Catalog keywords: "### Title — description" plus "- **Từ khóa:** …" lines,
// keyed by the file + symbols named on the entry's "- **File:**" line.
const catalog = new Map();
const catalogFile = join(here, '../references/component-catalog.md');
if (!values['no-catalog'] && existsSync(catalogFile)) {
	for (const section of readFileSync(catalogFile, 'utf8')
		.split(/^### /m)
		.slice(1)) {
		const heading = section.split(/\r?\n/, 1)[0];
		const keywords = /\*\*Từ khóa:\*\*\s*(.+)/u.exec(section)?.[1] ?? '';
		const fileLine = /\*\*File:\*\*\s*\[`[^`]+`\]\(([^)]+)\)\s*·\s*(.+)/u.exec(
			section,
		);
		if (!fileLine) continue;
		const file = show(resolve(dirname(catalogFile), fileLine[1]));
		const text = field(`${heading.split('—').slice(1).join(' ')} ${keywords}`);
		for (const [, name] of fileLine[2].matchAll(/`([\w$]+)`/g)) {
			catalog.set(`${file}#${name}`, text);
		}
	}
}
const emptyField = field('');
const catalogFor = (file, name) => catalog.get(`${file}#${name}`) ?? emptyField;

const membersOf = (source, members) =>
	members
		.filter((member) => member.name)
		.map((member) => ({
			name: member.name.getText(source),
			type: member.type?.getText(source).replace(/\s+/g, ' ') ?? '',
		}));
const typeMembers = (ts, source, type, depth = 0) => {
	if (!type || depth > 8) return null;
	if (ts.isTypeLiteralNode(type)) return membersOf(source, type.members);
	if (ts.isTypeReferenceNode(type)) {
		const fc = [
			'FC',
			'React.FC',
			'FunctionComponent',
			'React.FunctionComponent',
		];
		if (fc.includes(type.typeName.getText(source)))
			return typeMembers(ts, source, type.typeArguments?.[0], depth + 1);
		const name = type.typeName.getText(source);
		for (const statement of source.statements) {
			if (
				(ts.isTypeAliasDeclaration(statement) ||
					ts.isInterfaceDeclaration(statement)) &&
				statement.name.text === name
			) {
				return ts.isTypeAliasDeclaration(statement)
					? typeMembers(ts, source, statement.type, depth + 1)
					: membersOf(source, statement.members);
			}
		}
	}
	if (ts.isIntersectionTypeNode(type)) {
		return type.types.flatMap(
			(part) => typeMembers(ts, source, part, depth + 1) ?? [],
		);
	}
	return null;
};

const propsOf = (ts, source, node, locals) => {
	const fromFunction = (fn) =>
		fn &&
		(ts.isArrowFunction(fn) ||
			ts.isFunctionExpression(fn) ||
			ts.isFunctionDeclaration(fn))
			? typeMembers(ts, source, fn.parameters[0]?.type)
			: null;
	if (ts.isFunctionDeclaration(node)) return fromFunction(node);
	if (!ts.isVariableDeclaration(node)) return null;
	const typed = typeMembers(ts, source, node.type);
	if (typed) return typed;
	const init = node.initializer;
	if (!init) return null;
	const direct = fromFunction(init);
	if (direct) return direct;
	// Interactive.create({Component: Inner, …}) and memo(Inner) wrappers.
	if (ts.isCallExpression(init)) {
		const arg = init.arguments[0];
		const inner =
			arg && ts.isObjectLiteralExpression(arg)
				? arg.properties.find((p) => p.name?.getText(source) === 'Component')
						?.initializer
				: arg;
		if (inner && ts.isIdentifier(inner)) return locals.get(inner.text) ?? null;
		return fromFunction(inner);
	}
	return null;
};

const docOf = (ts, code, node) =>
	(ts.getLeadingCommentRanges(code, node.getFullStart()) ?? [])
		.map(({pos, end}) => code.slice(pos, end))
		.join(' ')
		.slice(0, 400);

function candidates(ts, file, code) {
	const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
	const found = [];
	const locals = new Map();
	const add = (name, tag, node, declaration, hint = '') => {
		const screaming = /^[A-Z0-9_]+$/.test(name) && /[_A-Z]{2}/.test(name);
		const component = /^[A-Z]/.test(name);
		if (!values['all-names']) {
			if (screaming) return;
			if (!component && tag === 'local') return;
		}
		const props = declaration ? propsOf(ts, source, declaration, locals) : null;
		if (props) locals.set(name, props);
		found.push({
			name,
			tag,
			line:
				source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
			props,
			doc: docOf(ts, code, node),
			hint,
		});
	};
	for (const node of source.statements) {
		const modifiers = ts.canHaveModifiers(node)
			? (ts.getModifiers(node) ?? [])
			: [];
		const has = (kind) => modifiers.some((modifier) => modifier.kind === kind);
		if (has(ts.SyntaxKind.DeclareKeyword)) continue;
		const tag = has(ts.SyntaxKind.DefaultKeyword)
			? 'default'
			: has(ts.SyntaxKind.ExportKeyword)
				? 'export'
				: 'local';
		if (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) {
			add(
				node.name?.text ?? 'default',
				tag,
				node,
				ts.isFunctionDeclaration(node) ? node : null,
			);
		} else if (ts.isVariableStatement(node)) {
			for (const declaration of node.declarationList.declarations) {
				if (ts.isIdentifier(declaration.name) && declaration.initializer) {
					add(declaration.name.text, tag, node, declaration);
				}
			}
		} else if (ts.isExportAssignment(node) && !node.isExportEquals) {
			const target = ts.isIdentifier(node.expression)
				? node.expression.text
				: '';
			add('default', 'default', node, null, target);
		} else if (ts.isExportDeclaration(node) && !node.isTypeOnly) {
			const target = node.moduleSpecifier?.getText(source) ?? '';
			const clause = node.exportClause;
			if (clause && ts.isNamedExports(clause)) {
				for (const specifier of clause.elements) {
					if (specifier.isTypeOnly) continue;
					const name = specifier.name.text;
					const original = specifier.propertyName?.text ?? name;
					const type = target
						? 're-export'
						: name === 'default'
							? 'default'
							: 'export';
					const declared =
						!target && name === original
							? found.find((item) => item.name === name)
							: null;
					if (declared) declared.tag = type;
					else
						add(
							name,
							type,
							specifier,
							null,
							[original === name ? '' : original, target]
								.filter(Boolean)
								.join(' '),
						);
				}
			} else if (target) {
				add(
					clause && ts.isNamespaceExport(clause) ? clause.name.text : '*',
					're-export',
					node,
					null,
					target,
				);
			}
		}
	}
	return found;
}

try {
	const from = realpathSync(
		isAbsolute(directory) ? directory : resolve(repo, directory),
	);
	const scope = relative(repo, from);
	if (scope === '..' || scope.startsWith(`..${sep}`) || isAbsolute(scope)) {
		throw new Error('Chọn thư mục mã nguồn trong repo.');
	}
	const require = createRequire(join(repo, 'packages/example/package.json'));
	const ts = require('typescript');
	const catalogFiles = new Set(
		[...catalog.entries()]
			.filter(([, words]) => queries.some((query) => matches(query, words)))
			.map(([key]) => key.split('#')[0]),
	);
	const loose = queries.flatMap((query) =>
		query.parts.map(({part, ascii}) => ({part, ascii})),
	);
	const results = [];
	const allFiles = [];
	let hiddenTests = 0;
	for (const file of sourceFiles(from)) {
		const path = show(file);
		const isTest = testLike(path);
		if (!isTest || values['include-tests']) allFiles.push(file);
		const code = readFileSync(file, 'utf8');
		const haystack = nfc(code);
		const foldedHaystack = fold(haystack);
		const maybe =
			catalogFiles.has(path) ||
			loose.some(({part, ascii}) =>
				(ascii ? foldedHaystack : haystack).includes(part),
			);
		if (!maybe) continue;
		const area = path.includes('/lib/illustrated-story/')
			? 'lib'
			: path.includes('/lib/')
				? 'lib*'
				: 'phim';
		const entry = /\bregisterRoot\b/.test(code) ? '; registerRoot?' : '';
		for (const item of candidates(ts, file, code)) {
			const fields = {
				tên: [6, field(item.name)],
				'danh mục': [5, catalogFor(path, item.name)],
				'nguồn export': [3, field(item.hint)],
				props: [
					2,
					field((item.props ?? []).map((p) => `${p.name} ${p.type}`).join(' ')),
				],
				'chú thích': [1, field(item.doc)],
			};
			let score = 0;
			const reasons = [];
			for (const query of queries) {
				const hit = Object.entries(fields)
					.filter(([, [, target]]) => matches(query, target))
					.sort((a, b) => b[1][0] - a[1][0]);
				if (hit.length === 0) continue;
				score += hit[0][1][0];
				reasons.push(`${query.term}: ${hit.map(([label]) => label).join('+')}`);
			}
			if (score === 0) continue;
			if (isTest && !values['include-tests']) {
				hiddenTests++;
				continue;
			}
			score +=
				(area === 'lib' ? 3 : area === 'lib*' ? 2 : 0) +
				(item.tag === 'local' ? -2 : 1);
			results.push({...item, path, area, entry, score, reasons});
		}
	}
	results.sort(
		(a, b) =>
			b.score - a.score || a.path.localeCompare(b.path) || a.line - b.line,
	);
	const shown = results.slice(0, limit);
	if (values.usages && shown.length) {
		for (const item of shown) item.usages = [];
		const patterns = shown.flatMap((item) => {
			if (!/^[\w$]+$/.test(item.name) || item.name === 'default') return [];
			const name = item.name.replace(/\$/g, '\\$');
			return [
				{
					item,
					pattern: /^[A-Z]/.test(item.name)
						? new RegExp(`<${name}(?![\\w$])`)
						: new RegExp(`(?<![\\w$])${name}\\s*\\(`),
				},
			];
		});
		for (const file of allFiles) {
			const lines = readFileSync(file, 'utf8').split(/\r?\n/);
			const path = show(file);
			for (const {item, pattern} of patterns) {
				if (
					item.usages.length >= 3 ||
					(item.tag === 'local' && path !== item.path)
				)
					continue;
				const at = lines.findIndex(
					(line, i) =>
						(path !== item.path || i + 1 !== item.line) && pattern.test(line),
				);
				if (at !== -1) item.usages.push(`${path}:${at + 1}`);
			}
		}
	}
	for (const item of shown) {
		const names = (item.props ?? []).map((p) => p.name);
		const props = names.length
			? ` (${names.slice(0, 7).join(', ')}${names.length > 7 ? ', …' : ''})`
			: '';
		console.log(
			`[${item.tag} ${item.area} ${item.score}${item.entry}] ${item.path}:${item.line} #${item.name}${props}${item.hint ? ` (${item.hint})` : ''} ← ${item.reasons.join('; ')}`,
		);
		if (values.props && item.props?.length) {
			const text = item.props.map((p) => `${p.name}: ${p.type}`).join('; ');
			console.log(
				`    props: ${text.length > 240 ? `${text.slice(0, 240)}…` : text}`,
			);
		}
		if (item.usages)
			console.log(
				`    dùng ở: ${item.usages.length ? item.usages.join(', ') : '(chưa thấy JSX/call site)'}`,
			);
	}
	if (results.length > shown.length)
		console.log(`… thêm ${results.length - shown.length} kết quả (--limit N).`);
	if (hiddenTests)
		console.log(
			`Ẩn ${hiddenTests} kết quả trong tệp test/repro (--include-tests để xem).`,
		);
	if (!results.length)
		console.log(
			'Không thấy ứng viên. Thử từ đồng nghĩa (Việt/Anh), mở rộng thư mục, hoặc grep theo chức năng; nếu vẫn thiếu, xem mục "Khoảng trống đã biết" trong danh mục.',
		);
} catch (error) {
	console.error(`Dò component thất bại: ${error.message}`);
	if (error.code === 'MODULE_NOT_FOUND')
		console.error(
			'Không có TypeScript đã cài trong packages/example; dùng grep/glob.',
		);
	process.exitCode = 2;
}
