'use strict';

const assert = require('assert');
const { spawn } = require('child_process');
const path = require('path');
const {
  validateMrz,
  validateIbanAndSwift,
  reconcileStatementBalance,
  checkDocumentLayoutSpec,
} = require('../src/validators');

// 1. Unit tests: ICAO 9303 TD3 Passport MRZ (official ICAO specimen)
const td3Valid = validateMrz(
  'P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\n' +
  'L898902C36UTO7408122F1204159ZE184226B<<<<<10'
);
assert.strictEqual(td3Valid.valid, true, 'Official ICAO TD3 specimen must pass');
assert.strictEqual(td3Valid.format, 'TD3');
assert.strictEqual(td3Valid.fields.surname, 'ERIKSSON');
assert.strictEqual(td3Valid.fields.givenNames, 'ANNA MARIA');

// Tampered check digit must fail
const td3Bad = validateMrz(
  'P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\n' +
  'L898902C35UTO7408122F1204159ZE184226B<<<<<10'
);
assert.strictEqual(td3Bad.valid, false, 'Tampered TD3 check digit must fail');

// TD1 ID Card (official ICAO specimen)
const td1Valid = validateMrz(
  'I<UTOD231458907<<<<<<<<<<<<<<<\n' +
  '7408122F1204159UTO<<<<<<<<<<<6\n' +
  'ERIKSSON<<ANNA<MARIA<<<<<<<<<<'
);
assert.strictEqual(td1Valid.valid, true, 'Official ICAO TD1 specimen must pass');
assert.strictEqual(td1Valid.format, 'TD1');

// 2. Unit tests: IBAN + SWIFT
const deIban = validateIbanAndSwift('DE89 3704 0044 0532 0130 00', 'COBADEFFXXX');
assert.strictEqual(deIban.valid, true, 'Valid German IBAN + SWIFT must pass');
assert.strictEqual(deIban.iban.mod97Remainder, 1);

const badIban = validateIbanAndSwift('DE89 3704 0044 0532 0130 01');
assert.strictEqual(badIban.valid, false, 'Corrupted German IBAN must fail MOD-97');

// 3. Unit tests: Statement Balance Reconciler
const balOk = reconcileStatementBalance({
  opening_balance: 1000.0,
  closing_balance: 1245.55,
  transactions: [
    { description: 'ACH Deposit', credit: 500.0, running_balance: 1500.0 },
    { description: 'Cloud Hosting', debit: 254.45, running_balance: 1245.55 },
  ],
});
assert.strictEqual(balOk.balanced, true, 'Exact cent reconciliation must balance');

const balBad = reconcileStatementBalance({
  opening_balance: 1000.0,
  closing_balance: 1300.0,
  transactions: [{ description: 'Deposit', credit: 200.0 }],
});
assert.strictEqual(balBad.balanced, false);
assert.strictEqual(balBad.discrepancy, 100);

// 4. Unit tests: Document Layout & POA Freshness
const todayIso = new Date().toISOString().slice(0, 10);
const specOk = checkDocumentLayoutSpec({
  standard: 'A4',
  width_px: 2480,
  height_px: 3508,
  target_dpi: 300,
  issue_date: todayIso,
  max_age_days: 90,
});
assert.strictEqual(specOk.valid, true, '300DPI A4 with today issue_date must pass');

const specOld = checkDocumentLayoutSpec({
  standard: 'A4',
  width_px: 1200,
  height_px: 1700,
  target_dpi: 300,
  issue_date: '2020-01-01',
  max_age_days: 90,
});
assert.strictEqual(specOld.valid, false, 'Low-DPI + expired POA must fail');

console.log('UNIT_TESTS: ALL PASSED (8/8)');

// 5. End-to-end MCP stdio JSON-RPC 2.0 protocol test
const child = spawn(process.execPath, [path.join(__dirname, '../src/index.js')], {
  stdio: ['pipe', 'pipe', 'inherit'],
});

const requests = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } } },
  { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
  { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'validate_iban', arguments: { iban: 'GB29 NWBK 6016 1331 9268 19' } } },
];

const responses = [];
let buf = '';
child.stdout.on('data', (chunk) => {
  buf += chunk.toString('utf8');
  let nl;
  while ((nl = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (line) responses.push(JSON.parse(line));
  }
  if (responses.length === requests.length) {
    child.stdin.end();
  }
});

child.on('close', (code) => {
  assert.strictEqual(code, 0, 'MCP server must exit cleanly with code 0');
  assert.strictEqual(responses.length, 3, 'Must receive 3 JSON-RPC responses');
  assert.strictEqual(responses[0].result.serverInfo.name, 'filzra-compliance-mcp');
  assert.strictEqual(responses[1].result.tools.length, 4, 'Must expose 4 MCP tools');
  const ibanPayload = JSON.parse(responses[2].result.content[0].text);
  assert.strictEqual(ibanPayload.valid, true, 'UK IBAN via MCP tools/call must validate');
  console.log('MCP_STDIO_E2E_TESTS: ALL PASSED (3/3)');
});

requests.forEach((r) => child.stdin.write(JSON.stringify(r) + '\n'));
