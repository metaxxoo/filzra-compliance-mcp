#!/usr/bin/env node
'use strict';

const readline = require('readline');
const pkg = require('../package.json');
const {
  validateMrz,
  validateIbanAndSwift,
  reconcileStatementBalance,
  checkDocumentLayoutSpec,
} = require('./validators');

const PROTOCOL_VERSION = '2024-11-05';

const TOOLS = [
  {
    name: 'validate_mrz',
    description:
      'Validate and parse ICAO 9303 Machine-Readable Zone (MRZ) strings for TD3 passports (2x44), TD1 ID cards (3x30), and TD2 travel documents (2x36). Computes all 7-3-1 check digits locally.',
    inputSchema: {
      type: 'object',
      properties: {
        mrz: {
          type: 'string',
          description: 'Full MRZ string with 2 lines (TD2/TD3) or 3 lines (TD1) separated by newline.',
        },
      },
      required: ['mrz'],
    },
  },
  {
    name: 'validate_iban',
    description:
      'Validate ISO 13616 IBAN (country length + MOD-97-10 checksum across 75+ countries) and/or ISO 9362 SWIFT/BIC bank identifier codes.',
    inputSchema: {
      type: 'object',
      properties: {
        iban: { type: 'string', description: 'IBAN string (spaces/hyphens ignored).' },
        swift: { type: 'string', description: 'Optional 8- or 11-character SWIFT/BIC code.' },
      },
    },
  },
  {
    name: 'reconcile_statement_balance',
    description:
      'Reconcile bank statement opening balance, credits, debits, per-row running balances, and closing balance using exact integer-cent arithmetic.',
    inputSchema: {
      type: 'object',
      properties: {
        opening_balance: { type: 'number', description: 'Opening statement balance.' },
        closing_balance: { type: 'number', description: 'Stated closing statement balance.' },
        transactions: {
          type: 'array',
          description: 'Ordered list of transactions.',
          items: {
            type: 'object',
            properties: {
              description: { type: 'string' },
              credit: { type: 'number' },
              debit: { type: 'number' },
              amount: { type: 'number', description: 'Signed amount (positive=credit, negative=debit). Optional if credit/debit given.' },
              running_balance: { type: 'number', description: 'Optional stated balance after this row.' },
            },
          },
        },
      },
      required: ['opening_balance', 'closing_balance'],
    },
  },
  {
    name: 'check_document_layout_spec',
    description:
      'Verify document print/OCR pixel dimensions against ISO A4, US Letter, ID-1 (CR80), or ID-3 (Passport) standards at a target DPI, and optionally check POA issue-date freshness (e.g. 90-day window).',
    inputSchema: {
      type: 'object',
      properties: {
        standard: { type: 'string', enum: ['A4', 'LETTER', 'ID1', 'ID3'], default: 'A4' },
        width_px: { type: 'number', description: 'Image width in pixels.' },
        height_px: { type: 'number', description: 'Image height in pixels.' },
        target_dpi: { type: 'number', default: 300, description: 'Target print/OCR DPI (default 300).' },
        issue_date: { type: 'string', description: 'Optional document issue date in YYYY-MM-DD.' },
        max_age_days: { type: 'number', default: 90, description: 'Maximum allowed age in days (default 90).' },
      },
    },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function handleRequest(req) {
  const { id, method, params } = req;

  // Notifications have no id and expect no response
  if (id === undefined || id === null) {
    return;
  }

  try {
    if (method === 'initialize') {
      return send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: {
            name: pkg.name,
            version: pkg.version,
          },
        },
      });
    }

    if (method === 'ping') {
      return send({ jsonrpc: '2.0', id, result: {} });
    }

    if (method === 'tools/list') {
      return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    }

    if (method === 'tools/call') {
      const name = params && params.name;
      const args = (params && params.arguments) || {};
      let output;

      if (name === 'validate_mrz') {
        output = validateMrz(args.mrz);
      } else if (name === 'validate_iban') {
        output = validateIbanAndSwift(args.iban, args.swift);
      } else if (name === 'reconcile_statement_balance') {
        output = reconcileStatementBalance(args);
      } else if (name === 'check_document_layout_spec') {
        output = checkDocumentLayoutSpec(args);
      } else {
        return send({
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown tool: ${name}` },
        });
      }

      return send({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
          isError: false,
        },
      });
    }

    return send({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    return send({
      jsonrpc: '2.0',
      id,
      error: { code: -32603, message: err.message || 'Internal error' },
    });
  }
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleRequest(JSON.parse(trimmed));
  } catch (err) {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
});
