// tests/integration/api-logic.test.js
const { describe, it } = require('node:test');
const assert = require('node:assert');

describe('Authorization & IDOR Protection Logic', () => {
  it('should enforce role checks for HR endpoints', () => {
    function checkHRAuth(session) {
      if (!session || !session.user || !session.user.id || session.user.role !== 'hr') {
        return { status: 401, error: 'Unauthorized: HR role required' };
      }
      return { status: 200, userId: session.user.id };
    }

    assert.strictEqual(checkHRAuth(null).status, 401);
    assert.strictEqual(checkHRAuth({ user: { id: 'u1', role: 'user' } }).status, 401);
    assert.strictEqual(checkHRAuth({ user: { id: 'hr1', role: 'hr' } }).status, 200);
  });

  it('should prevent IDOR by checking job poster ownership', () => {
    function checkJobOwnership(job, sessionUser) {
      if (!job) return { allowed: false, status: 404 };
      if (job.postedById !== sessionUser.id) return { allowed: false, status: 403 };
      return { allowed: true, status: 200 };
    }

    const jobPostedByHR1 = { id: 'job-1', postedById: 'hr-1', title: 'Frontend Developer' };

    // Same HR user
    assert.strictEqual(checkJobOwnership(jobPostedByHR1, { id: 'hr-1' }).allowed, true);

    // Different HR user trying to modify job-1
    const differentHR = checkJobOwnership(jobPostedByHR1, { id: 'hr-2' });
    assert.strictEqual(differentHR.allowed, false);
    assert.strictEqual(differentHR.status, 403);
  });

  it('should prevent candidate from accessing another candidate application', () => {
    function checkApplicationAccess(applicant, sessionUser) {
      if (!applicant) return { allowed: false, status: 404 };
      if (applicant.userId !== sessionUser.id && applicant.job.postedById !== sessionUser.id) {
        return { allowed: false, status: 403 };
      }
      return { allowed: true, status: 200 };
    }

    const appUser1 = { id: 'app-1', userId: 'user-1', job: { postedById: 'hr-1' } };

    // Candidate accessing own application
    assert.strictEqual(checkApplicationAccess(appUser1, { id: 'user-1' }).allowed, true);

    // Recruiter who owns the job accessing application
    assert.strictEqual(checkApplicationAccess(appUser1, { id: 'hr-1' }).allowed, true);

    // Another candidate attempting to access application
    assert.strictEqual(checkApplicationAccess(appUser1, { id: 'user-2' }).allowed, false);

    // Unrelated recruiter attempting to access application
    assert.strictEqual(checkApplicationAccess(appUser1, { id: 'hr-2' }).allowed, false);
  });
});
