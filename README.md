# Filzra Compliance MCP Server (`filzra-compliance-mcp`)

A **zero-dependency, privacy-first Model Context Protocol (MCP) server** for FinTech engineers, OCR QA testers, and compliance workflows. Every validation runs 100% locally in Node.js (`>= 18`) with zero external API calls and zero data uploads.

> **Prefer a browser UI?** Try the free online calculators (zero upload, pure client-side) at **[Filzra Compliance & Document Tools](https://www.filzra.com/tools/)** and browse 300DPI global document layout specifications at **[Filzra](https://www.filzra.com/en/)**.

## Tools Included

| Tool | Standard / Algorithm | What It Checks |
|---|---|---|
| `validate_mrz` | **ICAO 9303** (TD3 2×44, TD1 3×30, TD2 2×36) | Parses surname, given names, document number, DOB, sex, expiry, nationality, and verifies all `7-3-1` weighted check digits + composite check digit. |
| `validate_iban` | **ISO 13616** (75+ countries) & **ISO 9362** | Verifies country-specific IBAN lengths, BigInt **MOD-97-10** checksums, BBAN extraction, and 8/11-character SWIFT/BIC format. |
| `reconcile_statement_balance` | Exact Integer-Cent Arithmetic | Checks `opening_balance + credits - debits === closing_balance` and flags per-row running balance discrepancies with zero floating-point drift. |
| `check_document_layout_spec` | **ISO 216 A4 / US Letter / ID-1 / ID-3** | Verifies effective print/OCR DPI against 300DPI specs, aspect ratio tolerance, and Proof-of-Address (POA) 90-day freshness windows. |

## Quick Start

### Claude Desktop / Cursor / Windsurf (`mcpServers` config)

```json
{
  "mcpServers": {
    "filzra-compliance": {
      "command": "npx",
      "args": ["-y", "filzra-compliance-mcp"]
    }
  }
}
```

### Programmatic Node.js Usage

```js
const { validateMrz, validateIbanAndSwift, reconcileStatementBalance } = require('filzra-compliance-mcp');

console.log(validateIbanAndSwift('DE89 3704 0044 0532 0130 00', 'COBADEFFXXX'));
```

## Run Tests

```bash
npm test
```

## Related Online Tools (Free & Client-Side)

- [Free Online Document & Compliance Toolkit](https://www.filzra.com/tools/)
- [Online IBAN & SWIFT/BIC Validator](https://www.filzra.com/iban-tool/)
- [Online Bank Statement Balance Reconciler](https://www.filzra.com/balance-tool/)
- [Online Proof-of-Address (POA) Layout Checker](https://www.filzra.com/poa-tool/)
- [Commercial Invoice PDF Generator](https://www.filzra.com/invoice-tool/)

## License

MIT © [Filzra](https://www.filzra.com/en/)
