// app/api/upload-resume/route.ts
export const dynamic = "force-dynamic";
import { put } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx', '.txt'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(request: Request): Promise<NextResponse> {
  const session = await getServerSession(authOptions);

  // Ensure only authenticated users can upload resumes
  if (!session || !session.user || !session.user.id) {
    return NextResponse.json({ message: 'Unauthorized: Authentication required.' }, { status: 401 });
  }

  // Only candidates upload resumes; HR accounts must not write into candidate storage paths
  if (session.user.role !== 'user') {
    return NextResponse.json({ message: 'Forbidden: Only candidate accounts can upload resumes.' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const rawFilename = searchParams.get('filename');

  if (!rawFilename) {
    return NextResponse.json({ message: 'Filename parameter is required.' }, { status: 400 });
  }

  // Sanitize filename to prevent path traversal
  const sanitizedFilename = rawFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const lowerName = sanitizedFilename.toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some(ext => lowerName.endsWith(ext));

  if (!hasValidExt) {
    return NextResponse.json({
      message: `Invalid file format. Allowed formats are: ${ALLOWED_EXTENSIONS.join(', ')}.`
    }, { status: 400 });
  }

  if (!request.body) {
    return NextResponse.json({ message: 'Request body is empty.' }, { status: 400 });
  }

  try {
    const arrayBuffer = await request.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json({
        message: 'File size exceeds maximum limit of 5MB.'
      }, { status: 400 });
    }

    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      console.warn("BLOB_READ_WRITE_TOKEN is not set in environment variables.");
      return NextResponse.json({
        message: 'Storage configuration error: BLOB_READ_WRITE_TOKEN is missing on server.',
        hint: 'Please configure BLOB_READ_WRITE_TOKEN from Vercel Blob in your environment variables.'
      }, { status: 503 });
    }

    const uniqueFilename = `resumes/${session.user.id}/${Date.now()}-${sanitizedFilename}`;

    const blob = await put(uniqueFilename, Buffer.from(arrayBuffer), {
      access: 'public',
    });

    console.log(`Resume uploaded successfully: ${blob.url}`);
    return NextResponse.json({ url: blob.url, filename: sanitizedFilename }, { status: 200 });
  } catch (error: any) {
    console.error('Error uploading resume:', error);
    return NextResponse.json({
      message: 'Failed to upload resume.',
      error: error.message || 'Unknown error'
    }, { status: 500 });
  }
}
