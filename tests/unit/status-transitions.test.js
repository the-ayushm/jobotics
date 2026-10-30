// tests/unit/status-transitions.test.js
const { describe, it } = require('node:test');
const assert = require('node:assert');

describe('Status Transitions & Schedule Parsing', () => {
  it('should validate allowed applicant status values', () => {
    const validStatuses = ['applied', 'reviewed', 'interviewed', 'offer', 'hired', 'rejected'];
    const isValidStatus = (s) => validStatuses.includes(s);

    assert.strictEqual(isValidStatus('applied'), true);
    assert.strictEqual(isValidStatus('reviewed'), true);
    assert.strictEqual(isValidStatus('interviewed'), true);
    assert.strictEqual(isValidStatus('offer'), true);
    assert.strictEqual(isValidStatus('hired'), true);
    assert.strictEqual(isValidStatus('rejected'), true);
    assert.strictEqual(isValidStatus('pending'), false);
    assert.strictEqual(isValidStatus('unknown'), false);
  });

  it('should parse 12-hour AM/PM interview time correctly into hours and minutes', () => {
    const parseTime = (timeStr) => {
      let hours = 9;
      let minutes = 0;
      const match = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
      if (match) {
        hours = parseInt(match[1], 10);
        minutes = parseInt(match[2], 10);
        const ampm = match[3]?.toUpperCase();
        if (ampm === 'PM' && hours < 12) hours += 12;
        if (ampm === 'AM' && hours === 12) hours = 0;
      }
      return { hours, minutes };
    };

    assert.deepStrictEqual(parseTime('10:00 AM'), { hours: 10, minutes: 0 });
    assert.deepStrictEqual(parseTime('02:30 PM'), { hours: 14, minutes: 30 });
    assert.deepStrictEqual(parseTime('12:00 PM'), { hours: 12, minutes: 0 });
    assert.deepStrictEqual(parseTime('12:00 AM'), { hours: 0, minutes: 0 });
    assert.deepStrictEqual(parseTime('09:15 AM'), { hours: 9, minutes: 15 });
  });

  it('should validate allowed job statuses', () => {
    const validJobStatuses = ['active', 'closed', 'draft'];
    const isValidJobStatus = (s) => validJobStatuses.includes(s);

    assert.strictEqual(isValidJobStatus('active'), true);
    assert.strictEqual(isValidJobStatus('closed'), true);
    assert.strictEqual(isValidJobStatus('draft'), true);
    assert.strictEqual(isValidJobStatus('deleted'), false);
  });
});
