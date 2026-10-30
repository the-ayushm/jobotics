// app/api/hr/applicants/[applicantId]/route.ts
export const dynamic = "force-dynamic";
import { NextResponse, NextRequest } from 'next/server';
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { client } from "@/lib/prisma";

interface RouteParams {
  applicantId: string;
}

export async function GET(req: NextRequest, context: { params: RouteParams }) {
    try {
        const session = await getServerSession(authOptions);

        if (!session || !session.user || session.user.role !== 'hr' || !session.user.id) {
            return NextResponse.json({ message: 'Unauthorized: Access denied.' }, { status: 401 });
        }

        const { applicantId } = context.params;
        if (!applicantId) {
            return NextResponse.json({ message: 'Applicant ID is required' }, { status: 400 });
        }

        const applicant = await client.applicant.findUnique({
            where: {
                id: applicantId,
            },
            select: {
                id: true,
                status: true,
                appliedAt: true,
                fullName: true,
                contactEmail: true,
                phoneNumber: true,
                resumeUrl: true,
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
                        jobMode: true,
                        jobDescription: true,
                        minSalary: true,
                        maxSalary: true,
                        deadline: true,
                        postedById: true,
                        postedBy: {
                            select: {
                                name: true,
                                company: true,
                                email: true,
                            },
                        },
                    },
                },
            },
        });

        if (!applicant) {
            return NextResponse.json({ message: 'Applicant not found' }, { status: 404 });
        }

        // Enforce data isolation: verify the job was posted by this HR user
        if (applicant.job.postedById !== session.user.id) {
            return NextResponse.json({ message: 'Forbidden: You do not have permission to view this applicant.' }, { status: 403 });
        }

        return NextResponse.json(applicant, { status: 200 });

    } catch (error: any) {
        console.error(`API Error fetching applicant details for ID ${context.params.applicantId}:`, error);
        return NextResponse.json(
            { message: 'Failed to fetch applicant details.', error: error.message || 'Unknown error' },
            { status: 500 }
        );
    } 
}

// PATCH handler to update applicant status
export async function PATCH(req: NextRequest, context: { params: RouteParams }) {
    try {
        const session = await getServerSession(authOptions);

        if (!session || !session.user || session.user.role !== 'hr' || !session.user.id) {
            return NextResponse.json({ message: 'Unauthorized: Access denied.' }, { status: 401 });
        }

        const { applicantId } = context.params;
        if (!applicantId) {
            return NextResponse.json({ message: 'Applicant ID is required' }, { status: 400 });
        }

        const body = await req.json();
        const { status } = body;

        // Basic validation for status
        const validStatuses = ["applied", "reviewed", "interviewed", "offer", "hired", "rejected"];
        if (!status || !validStatuses.includes(status)) {
            return NextResponse.json({ message: 'Invalid or missing status for update.' }, { status: 400 });
        }

        // Verify that applicant belongs to a job posted by the authenticated HR user
        const existingApplicant = await client.applicant.findUnique({
            where: { id: applicantId },
            select: {
                id: true,
                job: {
                    select: {
                        postedById: true,
                    },
                },
            },
        });

        if (!existingApplicant) {
            return NextResponse.json({ message: 'Applicant not found' }, { status: 404 });
        }

        if (existingApplicant.job.postedById !== session.user.id) {
            return NextResponse.json({ message: 'Forbidden: You do not have permission to update this applicant.' }, { status: 403 });
        }

        // Update the applicant's status in the database
        const updatedApplicant = await client.applicant.update({
            where: { id: applicantId },
            data: {
                status: status,
                updatedAt: new Date(),
            },
        });

        console.log(`Applicant ${applicantId} status updated to ${status} by HR user ${session.user.id}.`);
        return NextResponse.json({ message: 'Applicant status updated successfully!', applicant: updatedApplicant }, { status: 200 });

    } catch (error: any) {
        if (error.code === 'P2025') {
            return NextResponse.json({ message: 'Applicant not found.' }, { status: 404 });
        }
        console.error(`Error updating applicant status for ID ${context.params.applicantId}:`, error);
        return NextResponse.json(
            { message: 'Failed to update applicant status.', error: error.message || 'Unknown error' },
            { status: 500 }
        );
    }
}
