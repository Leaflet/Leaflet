// Closes the PRs and issues listed in a file, one `number comment` per line. A number without a comment is closed
// silently, and any line that doesn't start with a number is ignored. The file has to include a `reviewed <ISO time>`
// line: items updated since then are skipped, so that nothing is closed over activity that nobody has looked at.
// Usage: node build/close-prs.js [file] [--go]; without `--go`, only prints what it would do
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import {parseArgs} from 'node:util';

const REPO = 'Leaflet/Leaflet';
const PAUSE = 5000; // between items, to stay clear of GitHub's limits on posting comments
const STARTS_WITH_NUMBER = /^\d/;
const ITEM = /^(\d+)(?:\s+(.*))?$/;
const REVIEWED = /^reviewed (\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?Z)$/m;
const CONTROL_CHARS = /\p{Cc}/gu;

const {values: {go}, positionals: [file = 'PLAN-CLOSE.md']} = parseArgs({
	options: {go: {type: 'boolean', default: false}},
	allowPositionals: true
});
const gh = (...args) => execFileSync('gh', args, {encoding: 'utf8'});

const text = readFileSync(file, 'utf8');
const reviewed = Date.parse(text.match(REVIEWED)?.[1]);
if (!reviewed) { throw new Error(`${file} has no valid "reviewed <ISO time>" line`); }

const comments = new Map();
for (const line of text.split('\n').map(l => l.trim()).filter(l => STARTS_WITH_NUMBER.test(l))) {
	const [, number, comment = ''] = line.match(ITEM) ?? [];
	if (!number || comments.has(number)) { throw new Error(`Malformed or repeated line: ${line}`); }
	comments.set(number, comment);
}
if (!comments.size) { throw new Error(`Nothing to close in ${file}`); }

// fetched before closing anything, since closing a PR can also update the issues linked to it
const [owner, name] = REPO.split('/');
const fields = 'state title updatedAt author { login }';
const queries = Array.from(comments.keys(), n => `_${n}: issueOrPullRequest(number: ${n}) {
	type: __typename ... on PullRequest { ${fields} } ... on Issue { ${fields} } }`);
const {data: {repository}} = JSON.parse(gh('api', 'graphql', '-f',
	`query={ repository(owner: "${owner}", name: "${name}") { ${queries.join('\n')} } }`));

let closed = 0;
for (const [number, comment] of comments) {
	const {type, state, title, updatedAt, author} = repository[`_${number}`];
	const label = `#${number} ${title.replace(CONTROL_CHARS, '')} (${author?.login ?? 'ghost'})`;
	const skip = state !== 'OPEN' ? state.toLowerCase() : Date.parse(updatedAt) > reviewed ? `updated ${updatedAt}` : '';
	if (skip) {
		console.log(`SKIP  ${label}: ${skip}`);
		continue;
	}
	console.log(`CLOSE ${label}\n      ${comment || '(no comment)'}`);
	if (go) {
		if (closed) { await sleep(PAUSE); } // eslint-disable-line no-await-in-loop
		const args = type === 'Issue' ? ['issue', 'close', number, '--reason', 'not planned'] : ['pr', 'close', number];
		gh(...args, '--repo', REPO, ...(comment ? ['--comment', comment] : []));
	}
	closed++;
}
console.log(`\n${go ? 'Closed' : 'Would close'} ${closed} of ${comments.size}${go ? '' : '; run with --go to do it'}`);
