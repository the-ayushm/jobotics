// app/api/extract-skills/route.ts
export const dynamic = "force-dynamic";

import { NextResponse, NextRequest } from 'next/server';
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { client } from "@/lib/prisma";
import { extractSkillsWithAI } from "@/lib/ai";

import pdf from 'pdf-parse';
import mammoth from 'mammoth';

export async function POST(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);

        if (!session || !session.user || session.user.role !== 'user' || !session.user.id) {
            return NextResponse.json({ message: 'Unauthorized: Only authenticated users can extract skills.' }, { status: 401 });
        }

        const userId = session.user.id;
        const { resumeUrl, mimeType } = await req.json();

        if (!resumeUrl || !mimeType) {
            return NextResponse.json({ message: 'Resume URL and MIME type are required for skill extraction.' }, { status: 400 });
        }

        let resumeTextContent = '';
        let buffer: Buffer;

        // 1. Fetch Resume Content (binary)
        try {
            const resumeResponse = await fetch(resumeUrl);
            if (!resumeResponse.ok) {
                throw new Error(`HTTP error! status: ${resumeResponse.status}`);
            }
            const arrayBuffer = await resumeResponse.arrayBuffer();
            buffer = Buffer.from(arrayBuffer);
        } catch (fetchError: any) {
            console.error("Error fetching resume content:", fetchError.message);
            return NextResponse.json({ message: `Failed to download resume: ${fetchError.message}` }, { status: 400 });
        }

        // 2. Parse content based on MIME type
        try {
            if (mimeType === 'application/pdf') {
                const data = await pdf(buffer);
                resumeTextContent = data.text;
            } else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
                const result = await mammoth.extractRawText({ buffer: buffer });
                resumeTextContent = result.value;
            } else if (mimeType === 'application/msword') {
                const result = await mammoth.extractRawText({ buffer: buffer });
                resumeTextContent = result.value;
            } else if (mimeType.startsWith('text/')) {
                resumeTextContent = buffer.toString('utf8');
            } else {
                return NextResponse.json({ message: `Unsupported resume file type. Please upload PDF, DOCX, or plain text.` }, { status: 400 });
            }
        } catch (parseError: any) {
            console.error(`Error parsing resume content:`, parseError.message);
            return NextResponse.json({ message: `Failed to parse resume content: ${parseError.message}` }, { status: 400 });
        }

        // 3. Extract skills with Gemini AI or intelligent heuristic fallback
        const { skills: extractedSkills, source } = await extractSkillsWithAI(resumeTextContent);

        // 4. Save Extracted Skills to User Profile in Database (merge with existing)
        const currentUser = await client.user.findUnique({
            where: { id: userId },
            select: { skills: true },
        });
        const updatedSkills = Array.from(new Set([...(currentUser?.skills || []), ...extractedSkills]));

        await client.user.update({
            where: { id: userId },
            data: {
                skills: updatedSkills,
            },
        });

        return NextResponse.json({
            message: 'Skills extracted and saved successfully!',
            skills: updatedSkills,
            source,
        }, { status: 200 });

    } catch (error: any) {
        console.error("Error in skill extraction API:", error);
        return NextResponse.json(
            { message: 'Failed to extract skills.', error: error.message || 'Unknown error' },
            { status: 500 }
        );
    }
}
