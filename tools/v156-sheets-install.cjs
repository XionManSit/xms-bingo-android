'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { install } = require('../ops/v156-sheets/install.cjs');

const metadata = { scriptId: 'fake_script_identifier', title: 'XMS Bingo V156 Backup System' };
const untouched = [
  { name: 'appsscript', type: 'JSON', source: '{"runtimeVersion":"V8"}' },
  { name: 'Code', type: 'SERVER_JS', source: 'function testKoneksi() {}' },
];
const original = [...untouched, { name: 'V156Backup', type: 'SERVER_JS', source: 'old' }];
async function run() {
  let files = structuredClone(original);
  let saved;
  let writes = 0;
  let updateReads = 0;
  let simulateConcurrent = false;
  const options = {
    scriptId: metadata.scriptId, spreadsheetId: 'fake_sheet_identifier', operator: 'operator@example.invalid',
    token: 'fixture', apply: false, source: fs.readFileSync('ops/v156-sheets/Backup.gs', 'utf8'),
    saveBackup: snapshot => { saved = structuredClone(snapshot); },
    fetcher: async (url, config) => {
      assert(url.startsWith('https://script.googleapis.com/v1/projects/' + metadata.scriptId));
      if (!url.endsWith('/content')) return Response.json(metadata);
      if (config.method === 'PUT') {
        writes++;
        files = JSON.parse(config.body).files;
      } else if (simulateConcurrent && ++updateReads === 2) {
        files[1].source += '\n// concurrent edit';
      }
      return Response.json({ files });
    },
  };
  assert.equal((await install(options)).state, 'ready');
  assert.equal(writes, 0);
  simulateConcurrent = true;
  await assert.rejects(install({ ...options, apply: true }), /Project changed/);
  assert.equal(writes, 0);
  files = structuredClone(original);
  simulateConcurrent = false;
  assert.equal((await install({ ...options, apply: true })).state, 'installed');
  assert.deepEqual(saved.files, original);
  assert.deepEqual(files.slice(0, 2), untouched);
  assert.match(files[2].source, /V156_AUTO_RETENTION = false/);
  assert.match(files[2].source, /fake_sheet_identifier/);
  assert.equal((await install({ ...options, apply: true })).state, 'unchanged');
  assert.equal(writes, 1);
  console.log('PASS official API mock: dry run, conflict guard, private backup, single-file change, read-back and replay');
}
run().catch(error => { console.error(error.message); process.exitCode = 1; });
