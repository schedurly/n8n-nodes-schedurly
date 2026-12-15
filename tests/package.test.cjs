const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const { resolve } = require('node:path');

// n8n's verification reads the node and credential sources from the repository root.
test('the n8n package is strict, dependency-free and ships only compiled assets and docs', () => {
	const root = resolve(__dirname, '..');
	const manifest = require('../package.json');
	assert.equal(manifest.name, '@schedurly/n8n-nodes-schedurly');
	assert.equal(manifest.n8n.strict, true);
	assert.equal(manifest.overrides, undefined);
	assert.equal(manifest.resolutions, undefined);
	assert.deepEqual(manifest.dependencies ?? {}, {});
	for (const file of [...manifest.n8n.credentials, ...manifest.n8n.nodes]) {
		assert.ok(existsSync(resolve(root, file.replace(/^dist\//, '').replace(/\.js$/, '.ts'))), file);
	}
	const [bundle] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--ignore-scripts', '--json'], { cwd: root, encoding: 'utf8' }));
	const files = bundle.files.map(file => file.path);
	assert.deepEqual(files.filter(file => !file.startsWith('dist/')).sort(), ['LICENSE.md', 'README.md', 'package.json']);
	for (const file of [...manifest.n8n.credentials, ...manifest.n8n.nodes]) assert.ok(files.includes(file), file);
});
