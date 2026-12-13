const { copyFileSync } = require('node:fs');
const { resolve } = require('node:path');

// Keep one copy of the project license and usage guide in git.
for (const file of ['README.md', 'LICENSE.md']) {
	copyFileSync(resolve(__dirname, '..', file), resolve(__dirname, '..', 'connector', file));
}
