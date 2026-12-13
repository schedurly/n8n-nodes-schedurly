const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

test('the n8n package contains only the strict connector, compiled assets and project docs', () => {
	const root = resolve(__dirname, '..');
	const manifest = require('../connector/package.json');
	assert.equal(require('../package.json').private, true);
	assert.equal(manifest.n8n.strict, true);
	assert.equal(manifest.overrides, undefined);
	assert.equal(manifest.resolutions, undefined);
	assert.deepEqual(manifest.dependencies ?? {}, {});
	const [bundle] = JSON.parse(execFileSync('npm', ['pack', '--workspace=connector', '--dry-run', '--ignore-scripts', '--json'], { cwd: root, encoding: 'utf8' }));
	assert.equal(bundle.name, '@schedurly/n8n-nodes-schedurly');
	const files = bundle.files.map(file => file.path);
	assert.deepEqual(files.filter(file => !file.startsWith('dist/')).sort(), ['LICENSE.md', 'README.md', 'package.json']);
	for (const file of [...manifest.n8n.credentials, ...manifest.n8n.nodes]) assert.ok(files.includes(file), file);
	for (const file of ['LICENSE.md', 'README.md']) assert.deepEqual(readFileSync(resolve(root, 'connector', file)), readFileSync(resolve(root, file)));
});
