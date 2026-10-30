// app/api/hr/applicants/[applicantId]/match/route.ts
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { client } from "@/lib/prisma";
import { matchCandidateJobWithAI } from "@/lib/ai";

import pdf from "pdf-parse";
import mammoth from "mammoth";

interface RouteParams {
  applicantId: string;
}

export async function POST(req: NextRequest, context: { params: RouteParams }) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user || session.user.role !== "hr" || !session.user.id) {
      return NextResponse.json({ message: "Unauthorized: Access denied." }, { status: 401 });
    }

    const { applicantId } = context.params;
    if (!applicantId) {
      return NextResponse.json({ message: "Applicant ID is required." }, { status: 400 });
    }

    const applicant = await client.applicant.findUnique({
      where: { id: applicantId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            skills: true,
          },
        },
        job: {
          select: {
            id: true,
            jobTitle: true,
            jobDescription: true,
            jobMode: true,
            postedById: true,
          },
        },
      },
    });

    if (!applicant) {
      return NextResponse.json({ message: "Applicant not found." }, { status: 404 });
    }

    // Verify ownership: job must belong to authenticated HR
    if (applicant.job.postedById !== session.user.id) {
      return NextResponse.json({ message: "Forbidden: You do not have permission to screen this candidate." }, { status: 403 });
    }

    // Attempt to download and parse resume text if available
    let resumeText = "";
    if (applicant.resumeUrl) {
      try {
        const resumeRes = await fetch(applicant.resumeUrl);
        if (resumeRes.ok) {
          const arrayBuffer = await resumeRes.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          const lowerUrl = applicant.resumeUrl.toLowerCase();

          if (lowerUrl.endsWith(".pdf")) {
            const data = await pdf(buffer);
            resumeText = data.text;
          } else if (lowerUrl.endsWith(".docx")) {
            const data = await mammoth.extractRawText({ buffer });
            resumeText = data.value;
          } else {
            resumeText = buffer.toString("utf8");
          }
        }
      } catch (e: any) {
        console.warn("Could not parse resume text for AI match, using extracted skills:", e.message);
      }
    }

    const candidateSkills = applicant.user.skills && applicant.user.skills.length > 0
      ? applicant.user.skills
      : [];

    const matchAnalysis = await matchCandidateJobWithAI({
      candidateName: applicant.fullName || applicant.user.name || "Candidate",
      candidateSkills,
      resumeText,
      jobTitle: applicant.job.jobTitle,
      jobDescription: applicant.job.jobDescription,
      jobMode: applicant.job.jobMode,
    });

    return NextResponse.json(matchAnalysis, { status: 200 });

  } catch (error: any) {
    console.error("Error in AI candidate match:", error);
    return NextResponse.json({
      message: "Failed to perform AI candidate screening.",
      error: error.message || "Unknown error"
    }, { status: 500 });
  }
}
