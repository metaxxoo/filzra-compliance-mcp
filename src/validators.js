'use strict';

// ============================================================================
// 1. ICAO 9303 MRZ Validator (TD3 Passport 2x44, TD1 ID 3x30, TD2 2x36)
// ============================================================================
const MRZ_WEIGHTS = [7, 3, 1];

function mrzCharValue(ch) {
  if (ch === '<') return 0;
  const code = ch.charCodeAt(0);
  if (code >= 48 && code <= 57) return code - 48; // 0-9
  if (code >= 65 && code <= 90) return code - 55; // A-Z -> 10-35
  return -1;
}

function mrzCheckDigit(field) {
  let sum = 0;
  for (let i = 0; i < field.length; i++) {
    const val = mrzCharValue(field[i]);
    if (val < 0) return null;
    sum += val * MRZ_WEIGHTS[i % 3];
  }
  return String(sum % 10);
}

function parseMrzNames(raw) {
  const parts = raw.split('<<');
  const surname = (parts[0] || '').replace(/<+/g, ' ').trim();
  const givenNames = parts.slice(1).join(' ').replace(/<+/g, ' ').trim();
  return { surname, givenNames };
}

function formatMrzDate(yymmdd) {
  if (!/^\d{6}$/.test(yymmdd)) return null;
  const yy = Number(yymmdd.slice(0, 2));
  const mm = Number(yymmdd.slice(2, 4));
  const dd = Number(yymmdd.slice(4, 6));
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  return { raw: yymmdd, yy, mm, dd };
}

function validateMrz(mrzText) {
  const lines = String(mrzText || '')
    .toUpperCase()
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, '').trim())
    .filter(Boolean);

  if (lines.length < 2 || lines.length > 3) {
    return {
      valid: false,
      format: 'UNKNOWN',
      errors: [`Expected 2 lines (TD2/TD3) or 3 lines (TD1), got ${lines.length} line(s).`],
    };
  }

  const invalidChars = lines.some((l) => !/^[A-Z0-9<]+$/.test(l));
  if (invalidChars) {
    return {
      valid: false,
      format: 'UNKNOWN',
      errors: ['MRZ contains illegal characters. Only A-Z, 0-9, and "<" are allowed.'],
    };
  }

  const checks = [];
  const errors = [];
  const checkField = (name, field, actualDigit) => {
    const expected = mrzCheckDigit(field);
    const ok = expected !== null && expected === actualDigit;
    checks.push({ field: name, value: field, actual: actualDigit, expected, valid: ok });
    if (!ok) errors.push(`${name} check digit mismatch: expected ${expected}, got ${actualDigit}`);
  };

  // TD3: 2 lines x 44 chars (Passport)
  if (lines.length === 2 && lines[0].length === 44 && lines[1].length === 44) {
    const [l1, l2] = lines;
    const docType = l1.slice(0, 2).replace(/<+$/g, '');
    const issuingCountry = l1.slice(2, 5).replace(/<+$/g, '');
    const { surname, givenNames } = parseMrzNames(l1.slice(5, 44));

    const docNumber = l2.slice(0, 9);
    const docNumberCd = l2[9];
    const nationality = l2.slice(10, 13).replace(/<+$/g, '');
    const birthDate = l2.slice(13, 19);
    const birthDateCd = l2[19];
    const sex = l2[20];
    const expiryDate = l2.slice(21, 27);
    const expiryDateCd = l2[27];
    const personalNumber = l2.slice(28, 42);
    const personalNumberCd = l2[42];
    const compositeCd = l2[43];

    checkField('document_number', docNumber, docNumberCd);
    checkField('birth_date', birthDate, birthDateCd);
    checkField('expiry_date', expiryDate, expiryDateCd);
    if (personalNumber.replace(/</g, '') !== '' || personalNumberCd !== '<') {
      checkField('personal_number', personalNumber, personalNumberCd);
    }
    const compositeInput = l2.slice(0, 10) + l2.slice(13, 20) + l2.slice(21, 43);
    checkField('composite', compositeInput, compositeCd);

    if (!formatMrzDate(birthDate)) errors.push(`Invalid birth_date calendar format: ${birthDate}`);
    if (!formatMrzDate(expiryDate)) errors.push(`Invalid expiry_date calendar format: ${expiryDate}`);
    if (!['M', 'F', '<'].includes(sex)) errors.push(`Invalid sex code: ${sex}`);

    return {
      valid: errors.length === 0,
      format: 'TD3',
      fields: {
        documentType: docType,
        issuingCountry,
        surname,
        givenNames,
        documentNumber: docNumber.replace(/<+$/g, ''),
        nationality,
        birthDate,
        sex: sex === '<' ? 'X' : sex,
        expiryDate,
        personalNumber: personalNumber.replace(/<+$/g, ''),
      },
      checks,
      errors,
    };
  }

  // TD1: 3 lines x 30 chars (ID Card)
  if (lines.length === 3 && lines.every((l) => l.length === 30)) {
    const [l1, l2, l3] = lines;
    const docType = l1.slice(0, 2).replace(/<+$/g, '');
    const issuingCountry = l1.slice(2, 5).replace(/<+$/g, '');
    const docNumber = l1.slice(5, 14);
    const docNumberCd = l1[14];
    const opt1 = l1.slice(15, 30);

    const birthDate = l2.slice(0, 6);
    const birthDateCd = l2[6];
    const sex = l2[7];
    const expiryDate = l2.slice(8, 14);
    const expiryDateCd = l2[14];
    const nationality = l2.slice(15, 18).replace(/<+$/g, '');
    const opt2 = l2.slice(18, 29);
    const compositeCd = l2[29];
    const { surname, givenNames } = parseMrzNames(l3);

    checkField('document_number', docNumber, docNumberCd);
    checkField('birth_date', birthDate, birthDateCd);
    checkField('expiry_date', expiryDate, expiryDateCd);
    const compositeInput = l1.slice(5, 30) + l2.slice(0, 7) + l2.slice(8, 15) + l2.slice(18, 29);
    checkField('composite', compositeInput, compositeCd);

    if (!formatMrzDate(birthDate)) errors.push(`Invalid birth_date calendar format: ${birthDate}`);
    if (!formatMrzDate(expiryDate)) errors.push(`Invalid expiry_date calendar format: ${expiryDate}`);
    if (!['M', 'F', '<'].includes(sex)) errors.push(`Invalid sex code: ${sex}`);

    return {
      valid: errors.length === 0,
      format: 'TD1',
      fields: {
        documentType: docType,
        issuingCountry,
        surname,
        givenNames,
        documentNumber: docNumber.replace(/<+$/g, ''),
        nationality,
        birthDate,
        sex: sex === '<' ? 'X' : sex,
        expiryDate,
        optionalData1: opt1.replace(/<+$/g, ''),
        optionalData2: opt2.replace(/<+$/g, ''),
      },
      checks,
      errors,
    };
  }

  // TD2: 2 lines x 36 chars
  if (lines.length === 2 && lines[0].length === 36 && lines[1].length === 36) {
    const [l1, l2] = lines;
    const docType = l1.slice(0, 2).replace(/<+$/g, '');
    const issuingCountry = l1.slice(2, 5).replace(/<+$/g, '');
    const { surname, givenNames } = parseMrzNames(l1.slice(5, 36));
    const docNumber = l2.slice(0, 9);
    const docNumberCd = l2[9];
    const nationality = l2.slice(10, 13).replace(/<+$/g, '');
    const birthDate = l2.slice(13, 19);
    const birthDateCd = l2[19];
    const sex = l2[20];
    const expiryDate = l2.slice(21, 27);
    const expiryDateCd = l2[27];
    const opt = l2.slice(28, 35);
    const compositeCd = l2[35];

    checkField('document_number', docNumber, docNumberCd);
    checkField('birth_date', birthDate, birthDateCd);
    checkField('expiry_date', expiryDate, expiryDateCd);
    const compositeInput = l2.slice(0, 10) + l2.slice(13, 20) + l2.slice(21, 35);
    checkField('composite', compositeInput, compositeCd);

    return {
      valid: errors.length === 0,
      format: 'TD2',
      fields: {
        documentType: docType,
        issuingCountry,
        surname,
        givenNames,
        documentNumber: docNumber.replace(/<+$/g, ''),
        nationality,
        birthDate,
        sex: sex === '<' ? 'X' : sex,
        expiryDate,
        optionalData: opt.replace(/<+$/g, ''),
      },
      checks,
      errors,
    };
  }

  return {
    valid: false,
    format: 'UNKNOWN',
    errors: [
      `Unsupported line lengths: [${lines.map((l) => l.length).join(', ')}]. Expected TD3 [44,44], TD1 [30,30,30], or TD2 [36,36].`,
    ],
  };
}

// ============================================================================
// 2. ISO 13616 IBAN (MOD-97-10) & ISO 9362 SWIFT/BIC Validator (75+ countries)
// ============================================================================
const IBAN_LENGTHS = {
  AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BI: 27,
  BR: 29, BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DJ: 27, DK: 18, DO: 28,
  EE: 20, EG: 29, ES: 24, FI: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23, GL: 18,
  GR: 27, GT: 28, HR: 21, HU: 28, IE: 22, IL: 23, IQ: 23, IS: 26, IT: 27, JO: 30,
  KW: 30, KZ: 20, LB: 28, LC: 32, LI: 21, LT: 20, LU: 20, LV: 21, LY: 25, MC: 27,
  MD: 24, ME: 22, MK: 19, MR: 27, MT: 31, MU: 30, NL: 18, NO: 15, PK: 24, PL: 28,
  PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, RU: 33, SA: 24, SC: 31, SD: 18, SE: 24,
  SI: 19, SK: 24, SM: 27, SO: 23, ST: 25, SV: 28, TL: 23, TN: 24, TR: 26, UA: 29,
  VA: 22, VG: 24, XK: 20, YE: 30,
};

function mod97(iban) {
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let numeric = '';
  for (let i = 0; i < rearranged.length; i++) {
    const ch = rearranged[i];
    const code = ch.charCodeAt(0);
    if (code >= 48 && code <= 57) {
      numeric += ch;
    } else if (code >= 65 && code <= 90) {
      numeric += String(code - 55);
    } else {
      return -1;
    }
  }
  return Number(BigInt(numeric) % 97n);
}

function validateIbanAndSwift(ibanInput, swiftInput) {
  const result = {};

  if (ibanInput !== undefined && ibanInput !== null && String(ibanInput).trim() !== '') {
    const clean = String(ibanInput).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const country = clean.slice(0, 2);
    const checkDigits = clean.slice(2, 4);
    const bban = clean.slice(4);
    const errors = [];

    if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(clean)) {
      errors.push('IBAN must start with 2 country letters, 2 check digits, followed by alphanumeric BBAN.');
    }
    const expectedLen = IBAN_LENGTHS[country];
    if (!expectedLen) {
      errors.push(`Unknown or unsupported IBAN country code: ${country || '(empty)'}`);
    } else if (clean.length !== expectedLen) {
      errors.push(`Invalid length for ${country}: expected ${expectedLen}, got ${clean.length}.`);
    }

    const remainder = errors.length === 0 ? mod97(clean) : null;
    if (remainder !== null && remainder !== 1) {
      errors.push(`MOD-97-10 checksum failed (remainder=${remainder}, expected 1).`);
    }

    result.iban = {
      valid: errors.length === 0,
      normalized: clean,
      formatted: clean.replace(/(.{4})/g, '$1 ').trim(),
      country,
      checkDigits,
      bban,
      expectedLength: expectedLen || null,
      actualLength: clean.length,
      mod97Remainder: remainder,
      errors,
    };
  }

  if (swiftInput !== undefined && swiftInput !== null && String(swiftInput).trim() !== '') {
    const clean = String(swiftInput).toUpperCase().replace(/\s+/g, '');
    const m = clean.match(/^([A-Z]{4})([A-Z]{2})([A-Z0-9]{2})([A-Z0-9]{3})?$/);
    result.swift = m
      ? {
          valid: true,
          normalized: clean,
          bankCode: m[1],
          countryCode: m[2],
          locationCode: m[3],
          branchCode: m[4] || 'XXX (Primary Office)',
          errors: [],
        }
      : {
          valid: false,
          normalized: clean,
          errors: ['SWIFT/BIC must be 8 or 11 characters: 4 bank letters + 2 country letters + 2 location chars + optional 3 branch chars.'],
        };
  }

  if (!result.iban && !result.swift) {
    return { valid: false, errors: ['Provide at least one of "iban" or "swift".'] };
  }

  result.valid =
    (result.iban ? result.iban.valid : true) &&
    (result.swift ? result.swift.valid : true);
  return result;
}

// ============================================================================
// 3. Bank Statement Balance Reconciler (Exact Integer-Cent Arithmetic)
// ============================================================================
function toCents(n) {
  return Math.round(Number(n) * 100);
}

function fromCents(c) {
  return Number((c / 100).toFixed(2));
}

function reconcileStatementBalance({ opening_balance, closing_balance, transactions = [] }) {
  const openCents = toCents(opening_balance);
  const closeCents = toCents(closing_balance);
  if (!Number.isFinite(openCents) || !Number.isFinite(closeCents)) {
    return { valid: false, errors: ['opening_balance and closing_balance must be valid numbers.'] };
  }

  let running = openCents;
  let totalCredits = 0;
  let totalDebits = 0;
  const rowAnomalies = [];

  transactions.forEach((tx, idx) => {
    const credit = toCents(tx.credit || 0);
    const debit = toCents(tx.debit || 0);
    const amount = tx.amount !== undefined ? toCents(tx.amount) : credit - debit;
    if (amount >= 0) totalCredits += amount;
    else totalDebits += Math.abs(amount);
    running += amount;

    if (tx.running_balance !== undefined && tx.running_balance !== null) {
      const stated = toCents(tx.running_balance);
      if (stated !== running) {
        rowAnomalies.push({
          rowIndex: idx,
          description: tx.description || `Row #${idx + 1}`,
          expectedRunningBalance: fromCents(running),
          statedRunningBalance: fromCents(stated),
          diff: fromCents(stated - running),
        });
      }
    }
  });

  const diffCents = closeCents - running;
  return {
    balanced: diffCents === 0 && rowAnomalies.length === 0,
    openingBalance: fromCents(openCents),
    totalCredits: fromCents(totalCredits),
    totalDebits: fromCents(totalDebits),
    computedClosingBalance: fromCents(running),
    statedClosingBalance: fromCents(closeCents),
    discrepancy: fromCents(diffCents),
    transactionCount: transactions.length,
    rowAnomalies,
  };
}

// ============================================================================
// 4. Document Print DPI & POA Freshness Spec Checker
// ============================================================================
const PAPER_STANDARDS_MM = {
  A4: { widthMm: 210, heightMm: 297, label: 'ISO 216 A4' },
  LETTER: { widthMm: 215.9, heightMm: 279.4, label: 'US Letter' },
  ID1: { widthMm: 85.6, heightMm: 53.98, label: 'ISO/IEC 7810 ID-1 (CR80 Card)' },
  ID3: { widthMm: 125, heightMm: 88, label: 'ISO/IEC 7810 ID-3 (Passport Bio Page)' },
};

function checkDocumentLayoutSpec({
  standard = 'A4',
  width_px,
  height_px,
  target_dpi = 300,
  issue_date,
  max_age_days = 90,
}) {
  const stdKey = String(standard).toUpperCase();
  const spec = PAPER_STANDARDS_MM[stdKey];
  if (!spec) {
    return { valid: false, errors: [`Unsupported standard "${standard}". Use A4, LETTER, ID1, or ID3.`] };
  }

  const mmToPx = (mm, dpi) => Math.round((mm / 25.4) * dpi);
  const expectedW = mmToPx(spec.widthMm, target_dpi);
  const expectedH = mmToPx(spec.heightMm, target_dpi);
  const issues = [];

  let effectiveDpi = null;
  if (width_px && height_px) {
    const w = Number(width_px);
    const h = Number(height_px);
    // Support portrait or landscape orientation
    const sameOrient = (w <= h) === (expectedW <= expectedH);
    const refW = sameOrient ? expectedW : expectedH;
    const refH = sameOrient ? expectedH : expectedW;
    const refWm = sameOrient ? spec.widthMm : spec.heightMm;
    const refHm = sameOrient ? spec.heightMm : spec.widthMm;
    const dpiX = Math.round((w / refWm) * 25.4);
    const dpiY = Math.round((h / refHm) * 25.4);
    effectiveDpi = { dpiX, dpiY, minDpi: Math.min(dpiX, dpiY) };

    if (effectiveDpi.minDpi < target_dpi - 10) {
      issues.push(`Effective resolution (${effectiveDpi.minDpi} DPI) is below target ${target_dpi} DPI.`);
    }
    const aspectActual = w / h;
    const aspectRef = refW / refH;
    if (Math.abs(aspectActual - aspectRef) / aspectRef > 0.04) {
      issues.push(`Aspect ratio mismatch: actual ${aspectActual.toFixed(3)} vs ${stdKey} ${aspectRef.toFixed(3)}.`);
    }
  }

  let freshness = null;
  if (issue_date) {
    const dt = new Date(issue_date);
    if (Number.isNaN(dt.getTime())) {
      issues.push(`Invalid issue_date: "${issue_date}". Use ISO YYYY-MM-DD.`);
    } else {
      const ageDays = Math.floor((Date.now() - dt.getTime()) / 86400000);
      const isFresh = ageDays >= 0 && ageDays <= Number(max_age_days);
      freshness = { issueDate: issue_date, ageDays, maxAgeDays: Number(max_age_days), withinWindow: isFresh };
      if (ageDays < 0) issues.push(`issue_date is ${Math.abs(ageDays)} day(s) in the future.`);
      else if (!isFresh) issues.push(`Document is ${ageDays} days old, exceeding the ${max_age_days}-day freshness window.`);
    }
  }

  return {
    valid: issues.length === 0,
    standard: stdKey,
    standardLabel: spec.label,
    targetDpi: target_dpi,
    recommendedPixels: { width: expectedW, height: expectedH },
    effectiveDpi,
    freshness,
    issues,
  };
}

module.exports = {
  mrzCheckDigit,
  validateMrz,
  validateIbanAndSwift,
  reconcileStatementBalance,
  checkDocumentLayoutSpec,
};
