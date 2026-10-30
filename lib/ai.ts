// lib/ai.ts
import { GoogleGenerativeAI } from "@google/generative-ai";

export interface AIMatchResult {
  matchScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  strengths: string[];
  concerns: string[];
  summary: string;
  recommendation: "Strong Match" | "Moderate Match" | "Low Match";
  source: "gemini" | "heuristic";
}

const COMMON_SKILLS_DICTIONARY = [
  // Programming Languages
  "JavaScript", "TypeScript", "Python", "Java", "C++", "C#", "Go", "Rust", "PHP", "Ruby", "Swift", "Kotlin", "SQL", "R", "Dart",
  // Frontend
  "React", "Next.js", "Vue.js", "Angular", "Svelte", "HTML", "CSS", "Tailwind CSS", "Bootstrap", "Redux", "GraphQL", "REST API",
  // Backend & Cloud
  "Node.js", "Express.js", "NestJS", "Django", "FastAPI", "Flask", "Spring Boot", "ASP.NET", "PostgreSQL", "MySQL", "MongoDB", "Redis",
  "Prisma", "TypeORM", "AWS", "Google Cloud", "Azure", "Docker", "Kubernetes", "CI/CD", "Git", "GitHub", "Linux",
  // AI & Data
  "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch", "Pandas", "NumPy", "Scikit-Learn", "NLP", "LLM", "OpenAI", "Gemini",
  // Soft Skills & Practices
  "Agile", "Scrum", "Problem Solving", "Team Leadership", "Communication", "System Design", "Microservices", "Unit Testing"
];

/**
 * Extracts skills from raw text using heuristic matching
 */
export function extractSkillsHeuristic(text: string): string[] {
  const normalized = text.toLowerCase();
  const matched = new Set<string>();

  for (const skill of COMMON_SKILLS_DICTIONARY) {
    const escaped = skill.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
    const regex = new RegExp(`(^|[^a-zA-Z0-9])${escaped}([^a-zA-Z0-9]|$)`, "i");
    if (regex.test(normalized)) {
      matched.add(skill);
    }
  }

  return Array.from(matched);
}

/**
 * Extract skills from text using Gemini AI, with heuristic fallback
 */
export async function extractSkillsWithAI(text: string): Promise<{ skills: string[]; source: "gemini" | "heuristic" }> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey && apiKey.trim().length > 0) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

      const prompt = `Extract a comprehensive list of technical skills, programming languages, frameworks, developer tools, and domain competencies from the following resume text.
Return ONLY a valid JSON array of strings, without any markdown formatting, code fences, or additional text.
If no skills are found, return an empty array [].

Resume Text:
"${text.slice(0, 10000)}"`;

      const result = await model.generateContent(prompt);
      const rawText = result.response.text().trim();
      const cleaned = rawText.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim();

      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed) && parsed.every(s => typeof s === "string")) {
        const unique = Array.from(new Set(parsed.map(s => s.trim()))).filter(s => s.length > 0);
        return { skills: unique, source: "gemini" };
      }
    } catch (err: any) {
      console.warn("Gemini skill extraction failed, falling back to heuristics:", err.message);
    }
  }

  // Heuristic fallback
  const skills = extractSkillsHeuristic(text);
  return { skills, source: "heuristic" };
}

/**
 * Match a candidate's resume/skills against a job using Gemini AI, with algorithmic fallback
 */
export async function matchCandidateJobWithAI(params: {
  candidateName: string;
  candidateSkills: string[];
  resumeText?: string;
  jobTitle: string;
  jobDescription: string;
  jobMode?: string;
}): Promise<AIMatchResult> {
  const { candidateName, candidateSkills, resumeText, jobTitle, jobDescription, jobMode } = params;

  // Extract job required skills heuristics
  const jobSkills = extractSkillsHeuristic(`${jobTitle} ${jobDescription}`);
  const candSkillsNormalized = new Set((candidateSkills || []).map(s => s.toLowerCase()));

  // Heuristic computation as baseline
  const matchingFromCand = jobSkills.filter(s => candSkillsNormalized.has(s.toLowerCase()));
  const missingFromCand = jobSkills.filter(s => !candSkillsNormalized.has(s.toLowerCase()));

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey.trim().length > 0) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: "gemini-1.5-flash",
        generationConfig: { responseMimeType: "application/json" }
      });

      const prompt = `You are an expert technical recruiter analyzing a job applicant for an open position.
Perform an objective, structured evaluation comparing the candidate's qualifications with the job requirements.

Job Details:
- Title: ${jobTitle}
- Mode: ${jobMode || "Not specified"}
- Description: ${jobDescription.slice(0, 4000)}

Candidate:
- Name: ${candidateName}
- Extracted Skills: ${candidateSkills.join(", ") || "None"}
- Resume Snippet: ${(resumeText || "").slice(0, 4000) || "Not provided"}

Evaluate:
1. matchScore: Integer between 0 and 100 based on skill overlap, experience relevance, and alignment.
2. matchingSkills: Array of skills possessed by the candidate that are relevant to this job.
3. missingSkills: Array of important job requirements or skills the candidate appears to lack.
4. strengths: Array of 2 to 4 key strengths the candidate brings to this role.
5. concerns: Array of 1 to 3 potential skill gaps or considerations.
6. summary: Concise 2-3 sentence recruiter briefing summarizing candidate fit.
7. recommendation: Exactly one of ["Strong Match", "Moderate Match", "Low Match"].

Return JSON in this schema:
{
  "matchScore": number,
  "matchingSkills": string[],
  "missingSkills": string[],
  "strengths": string[],
  "concerns": string[],
  "summary": string,
  "recommendation": "Strong Match" | "Moderate Match" | "Low Match"
}`;

      const result = await model.generateContent(prompt);
      const text = result.response.text().trim();
      const parsed = JSON.parse(text);

      if (typeof parsed.matchScore === "number") {
        return {
          matchScore: Math.min(100, Math.max(0, Math.round(parsed.matchScore))),
          matchingSkills: Array.isArray(parsed.matchingSkills) ? parsed.matchingSkills : matchingFromCand,
          missingSkills: Array.isArray(parsed.missingSkills) ? parsed.missingSkills : missingFromCand,
          strengths: Array.isArray(parsed.strengths) ? parsed.strengths : ["Demonstrates core technical competencies"],
          concerns: Array.isArray(parsed.concerns) ? parsed.concerns : ["Verify specific domain experience in interview"],
          summary: parsed.summary || `${candidateName} has relevant experience aligning with key requirements of ${jobTitle}.`,
          recommendation: ["Strong Match", "Moderate Match", "Low Match"].includes(parsed.recommendation)
            ? parsed.recommendation
            : (parsed.matchScore >= 75 ? "Strong Match" : parsed.matchScore >= 50 ? "Moderate Match" : "Low Match"),
          source: "gemini"
        };
      }
    } catch (err: any) {
      console.warn("Gemini match analysis failed, using heuristic scoring:", err.message);
    }
  }

  // Fallback heuristic scoring
  const totalRelevantSkills = Math.max(jobSkills.length, 1);
  const matchedCount = matchingFromCand.length;
  const rawRatio = matchedCount / totalRelevantSkills;
  const matchScore = Math.min(95, Math.max(25, Math.round(rawRatio * 70 + 20)));

  const recommendation = matchScore >= 70 ? "Strong Match" : matchScore >= 45 ? "Moderate Match" : "Low Match";

  return {
    matchScore,
    matchingSkills: matchingFromCand.length > 0 ? matchingFromCand : candidateSkills.slice(0, 5),
    missingSkills: missingFromCand.slice(0, 6),
    strengths: [
      `Demonstrates familiarity with ${matchingFromCand.slice(0, 3).join(", ") || "core technical concepts"}`,
      `Applied for ${jobMode || "full-time"} employment matching vacancy`,
    ],
    concerns: missingFromCand.length > 0
      ? [`Candidate may need onboarding in: ${missingFromCand.slice(0, 3).join(", ")}`]
      : ["Validate hands-on project depth during technical interview"],
    summary: `${candidateName} matches ${matchedCount} of ${totalRelevantSkills} identified key skills for the ${jobTitle} position with a calculated compatibility score of ${matchScore}%.`,
    recommendation,
    source: "heuristic"
  };
}
