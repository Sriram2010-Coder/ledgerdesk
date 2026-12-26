const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const BIN_NAME = process.platform === 'win32' ? 'ledgerdesk-core.exe' : 'ledgerdesk-core';

function locateBinary() {
  const candidates = [
    path.join(__dirname, '..', 'rust', 'ledgerdesk-core', 'target', 'release', BIN_NAME),
    path.join(process.resourcesPath || '', 'rust', BIN_NAME),
    path.join(__dirname, '..', 'bin', BIN_NAME)
  ];
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

const binaryPath = locateBinary();

function runRust(args, input = '') {
  if (!binaryPath) return null;
  return execFileSync(binaryPath, args, {
    input,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024
  });
}

function isRustAvailable() {
  return Boolean(binaryPath);
}

function parseCsvRust(text) {
  if (!binaryPath) return null;
  const output = runRust(['parse-csv'], String(text || ''));
  return JSON.parse(output);
}

function escapeCsvCellRust(value) {
  if (!binaryPath) return null;
  return runRust(['escape-csv'], String(value ?? '')).replace(/\r?\n$/, '');
}

function parseMoneyMinorRust(input) {
  if (!binaryPath) return null;
  const output = runRust(['parse-money', String(input ?? '')]).trim();
  return Number.parseInt(output, 10);
}

function computeGstSplitRust(taxableMinor, gstRateBp, intraState = true) {
  if (!binaryPath) return null;
  const output = runRust([
    'gst-split',
    String(taxableMinor),
    String(gstRateBp),
    intraState ? 'true' : 'false'
  ]);
  return JSON.parse(output);
}

function bankRowFingerprintRust(date, description, reference, amountMinor) {
  if (!binaryPath) return null;
  const output = runRust([
    'fingerprint',
    String(date ?? ''),
    String(description ?? ''),
    String(reference ?? ''),
    String(amountMinor ?? 0)
  ]);
  return JSON.parse(output);
}

function sha256HexRust(buffer) {
  if (!binaryPath) {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }
  return execFileSync(binaryPath, ['sha256'], {
    input: Buffer.from(buffer),
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
  }).trim();
}

module.exports = {
  isRustAvailable,
  parseCsvRust,
  escapeCsvCellRust,
  parseMoneyMinorRust,
  computeGstSplitRust,
  bankRowFingerprintRust,
  sha256HexRust
};
