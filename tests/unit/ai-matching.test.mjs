// tests/unit/ai-matching.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractSkillsHeuristic, matchCandidateJobWithAI } from '../../lib/ai.ts';

describe('AI Skills Extraction & Candidate Matching', () => {
  it('should extract common programming languages and frameworks from text', () => {
    const resumeSample = `
      Experienced Full Stack Developer skilled in React, Next.js, Node.js, and TypeScript.
      Proficient with PostgreSQL, Docker, AWS, and Git.
      Passionate about Agile methodologies and system design.
    `;
    const skills = extractSkillsHeuristic(resumeSample);

    assert.ok(Array.isArray(skills), 'Skills should be an array');
    assert.ok(skills.includes('React'), 'Should extract React');
    assert.ok(skills.includes('Next.js'), 'Should extract Next.js');
    assert.ok(skills.includes('TypeScript'), 'Should extract TypeScript');
    assert.ok(skills.includes('Node.js'), 'Should extract Node.js');
    assert.ok(skills.includes('PostgreSQL'), 'Should extract PostgreSQL');
    assert.ok(skills.includes('Docker'), 'Should extract Docker');
    assert.ok(skills.includes('Git'), 'Should extract Git');
  });

  it('should return empty array for text with no technical skills', () => {
    const randomText = 'Hello, this is a plain document without any technical keywords.';
    const skills = extractSkillsHeuristic(randomText);
    assert.strictEqual(skills.length, 0, 'Should find 0 skills');
  });

  it('should match candidate against job description and return structured analysis', async () => {
    const result = await matchCandidateJobWithAI({
      candidateName: 'Jane Doe',
      candidateSkills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL'],
      jobTitle: 'Senior Full Stack Engineer',
      jobDescription: 'Seeking an engineer with strong React, TypeScript, Node.js, and AWS experience.',
      jobMode: 'Remote',
    });

    assert.ok(typeof result.matchScore === 'number', 'matchScore should be a number');
    assert.ok(result.matchScore >= 0 && result.matchScore <= 100, 'matchScore should be between 0 and 100');
    assert.ok(Array.isArray(result.matchingSkills), 'matchingSkills should be array');
    assert.ok(Array.isArray(result.missingSkills), 'missingSkills should be array');
    assert.ok(['Strong Match', 'Moderate Match', 'Low Match'].includes(result.recommendation), 'recommendation must be valid enum');
    assert.ok(result.matchingSkills.includes('React'), 'React should be in matching skills');
    assert.ok(result.missingSkills.includes('AWS'), 'AWS should be recognized as missing');
    assert.ok(typeof result.summary === 'string' && result.summary.length > 10, 'Summary should be non-empty string');
  });
});
