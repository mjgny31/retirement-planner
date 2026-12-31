'use strict';
// Export-only helper; original test suites and application files are unchanged.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const suites = fs.readdirSync(__dirname).filter(name => /^test-.*\.cjs$/.test(name)).sort();
let failed = 0;
for (const name of suites) {
  console.log('\nRunning ' + name);
  const result = spawnSync(process.execPath, [path.join(__dirname, name)], {cwd: __dirname, stdio: 'inherit'});
  if (result.error || result.status !== 0) { failed++; console.error('FAILED: ' + name); }
}
console.log('\n' + (suites.length - failed) + '/' + suites.length + ' suites passed.');
process.exitCode = failed ? 1 : 0;
