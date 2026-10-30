// app/api/hr/jobs/[jobId]/route.ts
export const dynamic = "force-dynamic";
import { NextResponse, NextRequest } from 'next/server';
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { client } from '@/lib/prisma';

interface RouteParams {
  jobId: string;
}

// GET handler
export async function GET(req: NextRequest, context: { params: RouteParams }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || !session.user.id || session.user.role !== "hr") {
      return NextResponse.json({ message: "Unauthorized access" }, { status: 401 });
    }

    const { jobId } = context.params;
    if (!jobId) {
      return NextResponse.json({ message: 'Job ID is required' }, { status: 400 });
    }

    const job = await client.job.findUnique({
      where: { id: jobId },
      select: {
        id: true,
        jobTitle: true,
        numOpenings: true,
        minSalary: true,
        maxSalary: true,
        jobMode: true,
        jobDescription: true,
        deadline: true,
        status: true,
        createdAt: true,
        postedById: true,
        postedBy: {
          select: {
            id: true,
            name: true,
            email: true,
            company: true,
          },
        },
      },
    });

    if (!job) {
      return NextResponse.json({ message: 'Job not found' }, { status: 404 });
    }

    // Enforce ownership: only the HR who created the job can view its management details
    if (job.postedById !== session.user.id) {
      return NextResponse.json({ message: 'Forbidden: You do not have permission to view this job.' }, { status: 403 });
    }

    return NextResponse.json({
      ...job,
      postedAt: job.createdAt,
    }, { status: 200 });
  } catch (error: any) {
    console.error(`Error fetching job details for ID ${context.params.jobId}:`, error);
    return NextResponse.json(
      { message: 'Failed to fetch job details.', error: error.message || 'Unknown error' },
      { status: 500 }
    );
  }
}

// PATCH (update) job details
export async function PATCH(req: NextRequest, context: { params: RouteParams }) {
  try {
    const { jobId } = context.params;
    const session = await getServerSession(authOptions);
    if (!session || !session.user || session.user.role !== 'hr' || !session.user.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    if (!jobId) {
      return NextResponse.json({ message: 'Job ID is required.' }, { status: 400 });
    }

    const body = await req.json();
    const {
      jobTitle,
      numOpenings,
      minSalary,
      maxSalary,
      jobMode,
      jobDescription,
      deadline,
      status,
    } = body;

    if (!jobTitle || numOpenings === '' || minSalary === '' || maxSalary === '' || !jobMode || !jobDescription || !deadline) {
      return NextResponse.json({ message: 'Missing required job fields for update' }, { status: 400 });
    }

    const numericMinSalary = Number(minSalary);
    const numericMaxSalary = Number(maxSalary);
    const numericNumOpenings = Number(numOpenings);

    if (isNaN(numericMinSalary) || isNaN(numericMaxSalary) || isNaN(numericNumOpenings) || numericMinSalary < 0 || numericMaxSalary < 0 || numericNumOpenings <= 0) {
      return NextResponse.json({ message: 'Salary and openings must be valid positive numbers' }, { status: 400 });
    }

    const parsedDeadline = new Date(deadline);
    if (isNaN(parsedDeadline.getTime())) {
      return NextResponse.json({ message: 'Invalid deadline date format' }, { status: 400 });
    }

    // Verify ownership before updating
    const existingJob = await client.job.findUnique({
      where: { id: jobId },
      select: { id: true, postedById: true },
    });

    if (!existingJob) {
      return NextResponse.json({ message: 'Job not found' }, { status: 404 });
    }

    if (existingJob.postedById !== session.user.id) {
      return NextResponse.json({ message: 'Forbidden: You do not have permission to edit this job.' }, { status: 403 });
    }

    const updatedJob = await client.job.update({
      where: { id: jobId },
      data: {
        jobTitle,
        numOpenings: numericNumOpenings,
        minSalary: numericMinSalary,
        maxSalary: numericMaxSalary,
        jobMode,
        jobDescription,
        deadline: parsedDeadline,
        status: status || 'active',
      },
    });

    return NextResponse.json({ message: 'Job updated successfully!', job: updatedJob }, { status: 200 });
  } catch (error: any) {
    console.error(`Error updating job with ID ${context.params.jobId}:`, error);
    return NextResponse.json(
      { message: 'Failed to update job.', error: error.message || 'Unknown error' },
      { status: 500 }
    );
  }
}

// DELETE job by ID
export async function DELETE(req: NextRequest, context: { params: RouteParams }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || session.user.role !== 'hr' || !session.user.id) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { jobId } = context.params;
    if (!jobId) {
      return NextResponse.json({ message: 'Job ID is required.' }, { status: 400 });
    }

    // Verify ownership before deleting
    const existingJob = await client.job.findUnique({
      where: { id: jobId },
      select: { id: true, postedById: true },
    });

    if (!existingJob) {
      return NextResponse.json({ message: 'Job not found' }, { status: 404 });
    }

    if (existingJob.postedById !== session.user.id) {
      return NextResponse.json({ message: 'Forbidden: You do not have permission to delete this job.' }, { status: 403 });
    }

    const deletedJob = await client.job.delete({
      where: { id: jobId },
    });

    return NextResponse.json({ message: 'Job deleted successfully!', job: deletedJob }, { status: 200 });
  } catch (error: any) {
    if (error.code === 'P2025') {
      return NextResponse.json({ message: 'Job not found or already deleted.' }, { status: 404 });
    }
    console.error(`Error deleting job with ID ${context.params.jobId}:`, error);
    return NextResponse.json(
      { message: 'Failed to delete job.', error: error.message || 'Unknown error' },
      { status: 500 }
    );
  }
}
