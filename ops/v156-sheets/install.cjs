'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const title = 'XMS Bingo V156 Backup System';

function configure(source, spreadsheetId, operator) {
  if (!/^[A-Za-z0-9_-]{12,}$/.test(spreadsheetId) ||
      !/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(operator)) {
    throw new Error('Invalid spreadsheet ID or operator email');
  }
  return source.replace("const V156_SHEET_ID = '';", 'const V156_SHEET_ID = ' + JSON.stringify(spreadsheetId) + ';')
    .replace("const V156_OPERATOR_EMAIL = '';", 'const V156_OPERATOR_EMAIL = ' + JSON.stringify(operator) + ';')
    .replace(/const V156_AUTO_RETENTION = (?:true|false);/, 'const V156_AUTO_RETENTION = false;');
}

async function install({ scriptId, spreadsheetId, operator, token, source, apply, saveBackup, fetcher = fetch }) {
  if (!/^[A-Za-z0-9_-]{12,}$/.test(scriptId) || !token || /\s/.test(token)) throw new Error('Script ID and authorized OAuth access token required');
  const base = 'https://script.googleapis.com/v1/projects/' + scriptId;
  async function call(suffix, method = 'GET', payload) {
    const response = await fetcher(base + suffix, {
      method, redirect: 'error', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20000), body: payload ? JSON.stringify(payload) : undefined,
    });
    if (!response.ok) throw new Error('Google Apps Script API ' + method + ' HTTP ' + response.status);
    return response.json();
  }
  const project = await call('');
  if (project.scriptId !== scriptId || project.title !== title) throw new Error('Unexpected Apps Script project');
  const current = await call('/content');
  const files = current.files.map(({ name, type, source: data }) => ({ name, type, source: data }));
  if (!files.some(file => file.name === 'appsscript' && file.type === 'JSON')) throw new Error('Manifest missing');
  const named = files.filter(file => file.name === 'V156Backup');
  if (named.length !== 1 || named[0].type !== 'SERVER_JS') throw new Error('Expected existing V156Backup.gs');
  for (const file of files) {
    if (file !== named[0] && file.type === 'SERVER_JS' && /\bfunction\s+v156(?:Setup|InstallHourly|BackupHourly|ProvisionSynthetic)\b/.test(file.source)) {
      throw new Error('V156 adapter also declared in another file');
    }
  }
  const adapter = configure(source, spreadsheetId, operator);
  if (adapter === named[0].source) return { state: 'unchanged' };
  if (!apply) return { state: 'ready', preservedFiles: files.length - 1 };
  saveBackup({ scriptId, files });
  const verified = await call('/content');
  const comparable = list => list.map(f => [f.name, f.type, f.source]).sort((a, b) => a[0].localeCompare(b[0]));
  if (JSON.stringify(comparable(verified.files)) !== JSON.stringify(comparable(files))) {
    throw new Error('Project changed since inspection. No update sent.');
  }
  named[0].source = adapter;
  await call('/content', 'PUT', { files });
  const after = await call('/content');
  if (JSON.stringify(comparable(after.files)) !== JSON.stringify(comparable(files))) throw new Error('Google read-back differed from upload');
  return { state: 'installed', preservedFiles: files.length - 1 };
}

module.exports = { install, configure };
if (require.main === module) {
  (async () => {
    const { values } = parseArgs({ options: {
      'script-id': { type: 'string' }, 'spreadsheet-id': { type: 'string' }, operator: { type: 'string' },
      apply: { type: 'boolean' }, backup: { type: 'string' },
    } });
    if (values.apply && !values.backup) throw new Error('Provide --backup outside the repository');
    const result = await install({
      scriptId: values['script-id'], spreadsheetId: values['spreadsheet-id'], operator: values.operator,
      token: process.env.V156_GOOGLE_ACCESS_TOKEN, apply: values.apply,
      source: fs.readFileSync(path.join(__dirname, 'Backup.gs'), 'utf8'),
      saveBackup: snapshot => fs.writeFileSync(values.backup, JSON.stringify(snapshot, null, 2), { mode: 0o600, flag: 'wx' }),
    });
    console.log(JSON.stringify(result));
  })().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
