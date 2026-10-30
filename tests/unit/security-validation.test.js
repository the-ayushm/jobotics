// tests/unit/security-validation.test.js
const { describe, it } = require('node:test');
const assert = require('node:assert');

describe('Security & Input Validation', () => {
  it('should validate email format strictly', () => {
    const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    assert.strictEqual(isValidEmail('candidate@example.com'), true);
    assert.strictEqual(isValidEmail('recruiter.hr@company.org'), true);
    assert.strictEqual(isValidEmail('invalid-email'), false);
    assert.strictEqual(isValidEmail('@nodomain.com'), false);
    assert.strictEqual(isValidEmail('spaces in@email.com'), false);
  });

  it('should sanitize filename to prevent path traversal', () => {
    const sanitizeFilename = (raw) => raw.replace(/[^a-zA-Z0-9._-]/g, '_');

    assert.strictEqual(sanitizeFilename('../../../etc/passwd'), '.._.._.._etc_passwd');
    assert.strictEqual(sanitizeFilename('..\\..\\resume.pdf'), '.._.._resume.pdf');
    assert.strictEqual(sanitizeFilename('john_doe_resume.pdf'), 'john_doe_resume.pdf');
    assert.strictEqual(sanitizeFilename('my resume (1).pdf'), 'my_resume__1_.pdf');
  });

  it('should validate allowed resume extensions', () => {
    const ALLOWED = ['.pdf', '.doc', '.docx', '.txt'];
    const isAllowedExt = (filename) => {
      const lower = filename.toLowerCase();
      return ALLOWED.some(ext => lower.endsWith(ext));
    };

    assert.strictEqual(isAllowedExt('resume.pdf'), true);
    assert.strictEqual(isAllowedExt('resume.DOCX'), true);
    assert.strictEqual(isAllowedExt('resume.txt'), true);
    assert.strictEqual(isAllowedExt('malicious.exe'), false);
    assert.strictEqual(isAllowedExt('script.js'), false);
    assert.strictEqual(isAllowedExt('document.sh'), false);
  });

  it('should validate salary ranges properly', () => {
    const validateSalary = (min, max) => {
      const nMin = Number(min);
      const nMax = Number(max);
      if (isNaN(nMin) || isNaN(nMax)) return { valid: false, reason: 'NaN' };
      if (nMin < 0 || nMax < 0) return { valid: false, reason: 'Negative' };
      if (nMin > nMax) return { valid: false, reason: 'Min exceeds Max' };
      return { valid: true };
    };

    assert.strictEqual(validateSalary(50000, 100000).valid, true);
    assert.strictEqual(validateSalary('40000', '80000').valid, true);
    assert.strictEqual(validateSalary(120000, 80000).valid, false);
    assert.strictEqual(validateSalary(-5000, 50000).valid, false);
    assert.strictEqual(validateSalary('abc', 50000).valid, false);
  });
});
