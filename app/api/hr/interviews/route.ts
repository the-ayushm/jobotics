// app/api/hr/interviews/route.ts
export const dynamic = "force-dynamic";
import { NextResponse, NextRequest } from 'next/server';
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { google } from 'googleapis';
import nodemailer from 'nodemailer';
import { client } from "@/lib/prisma";

// All interview times entered by HR are treated as India Standard Time.
const INTERVIEW_TIME_ZONE = 'Asia/Kolkata';

// POST handler
export async function POST(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);

        if (!session || !session.user || session.user.role !== 'hr' || !session.user.id) {
            console.warn("Unauthorized attempt to schedule interview.");
            return NextResponse.json({ message: 'Unauthorized: Only HR users can schedule interviews.' }, { status: 401 });
        }

        const hrUserId = session.user.id;
        const body = await req.json();
        const {
            applicantId,
            jobId,
            interviewDate,
            interviewTime,
            interviewType,
            notes
        } = body;

        if (!applicantId || !jobId || !interviewDate || !interviewTime || !interviewType) {
            return NextResponse.json({ message: 'Missing required interview fields.' }, { status: 400 });
        }

        const parsedInterviewDate = new Date(interviewDate);
        if (isNaN(parsedInterviewDate.getTime())) {
            return NextResponse.json({ message: 'Invalid interview date format.' }, { status: 400 });
        }

        const applicant = await client.applicant.findUnique({
            where: { id: applicantId },
            include: { user: true, job: true }
        });
        
        const job = applicant?.job;

        if (!applicant || !job) {
            return NextResponse.json({ message: 'Applicant or Job not found for scheduling.' }, { status: 404 });
        }

        // Verify that the authenticated HR is the owner of this job
        if (job.postedById !== hrUserId) {
            return NextResponse.json({ message: 'Forbidden: You do not have permission to schedule interviews for this job.' }, { status: 403 });
        }

        let startHours = 9;
        let startMinutes = 0;
        const timeMatch = interviewTime.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
        if (timeMatch) {
            startHours = parseInt(timeMatch[1], 10);
            startMinutes = parseInt(timeMatch[2], 10);
            const ampm = timeMatch[3]?.toUpperCase();
            if (ampm === 'PM' && startHours < 12) startHours += 12;
            if (ampm === 'AM' && startHours === 12) startHours = 0;
        }

        // Interpret the picked day and time in Asia/Kolkata regardless of the server's own time zone.
        // The client sends the calendar day as local midnight in ISO form (e.g. 5 Dec IST arrives as
        // 2026-12-04T18:30:00Z), so the IST calendar date must be read back with an explicit time zone.
        const istDate = new Intl.DateTimeFormat('en-CA', { timeZone: INTERVIEW_TIME_ZONE }).format(parsedInterviewDate); // YYYY-MM-DD
        const toLocalDateTime = (totalMinutes: number) => {
            // Build "YYYY-MM-DDTHH:mm:00" (no offset) by doing day arithmetic on a UTC-anchored date
            const base = new Date(`${istDate}T00:00:00Z`);
            const d = new Date(base.getTime() + totalMinutes * 60 * 1000);
            return d.toISOString().slice(0, 19);
        };
        const startMinutesOfDay = startHours * 60 + startMinutes;
        const interviewStartLocal = toLocalDateTime(startMinutesOfDay);
        const interviewEndLocal = toLocalDateTime(startMinutesOfDay + 30);
        const interviewDateLabel = new Intl.DateTimeFormat('en-IN', { timeZone: INTERVIEW_TIME_ZONE, dateStyle: 'long' }).format(parsedInterviewDate);

        let meetLink = '';
        let calendarCreated = false;

        // Try Google Calendar event creation if credentials are present
        if (process.env.GOOGLE_CALENDAR_CLIENT_ID && process.env.GOOGLE_REFRESH_TOKEN) {
            try {
                const oauth2Client = new google.auth.OAuth2(
                    process.env.GOOGLE_CALENDAR_CLIENT_ID,
                    process.env.GOOGLE_CALENDAR_CLIENT_SECRET,
                    process.env.GOOGLE_REDIRECT_URI
                );
                oauth2Client.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
                const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

                const eventResponse = await calendar.events.insert({
                    calendarId: 'primary',
                    conferenceDataVersion: 1,
                    requestBody: {
                        summary: `${interviewType} Interview: ${applicant.fullName} - ${job.jobTitle}`,
                        description: `Applicant: ${applicant.fullName}\nJob: ${job.jobTitle}\nNotes: ${notes || 'N/A'}`,
                        // dateTime without an offset is read by Google Calendar in the given timeZone
                        start: {
                            dateTime: interviewStartLocal,
                            timeZone: INTERVIEW_TIME_ZONE,
                        },
                        end: {
                            dateTime: interviewEndLocal,
                            timeZone: INTERVIEW_TIME_ZONE,
                        },
                        attendees: [
                            { email: applicant.contactEmail },
                            ...(session.user.email ? [{ email: session.user.email }] : []),
                        ],
                        conferenceData: {
                            createRequest: { requestId: `${applicant.id}-${job.id}-${Date.now()}` },
                        },
                    },
                });
                meetLink = eventResponse.data.hangoutLink || '';
                calendarCreated = true;
                console.log(`Google Meet event created: ${meetLink}`);
            } catch (calError: any) {
                console.warn("Google Calendar event creation skipped or failed:", calError.message);
            }
        }

        // No real Meet link without a Calendar event: store null rather than an invented URL,
        // so the UI hides the join button and the email says the link will follow.

        const newInterview = await client.interview.create({
            data: {
                applicantId,
                jobId,
                interviewDate: parsedInterviewDate,
                interviewTime,
                interviewType,
                scheduledById: hrUserId,
                interviewerId: null,
                notes,
                status: "scheduled",
                meetLink: meetLink || null,
            },
        });

        // Email Notification
        let emailSent = false;
        const emailContent = `
Dear ${applicant.fullName},

Your interview for the position of ${job.jobTitle} has been scheduled.

Interview Details:
- Type: ${interviewType}
- Date: ${interviewDateLabel}
- Time: ${interviewTime} (Asia/Kolkata)
${meetLink
    ? `- Platform: Google Meet\n- Join Link: ${meetLink}`
    : `- Meeting Link: will be shared with you separately by the HR team`}

Please be ready a few minutes before the scheduled time.

Best regards,
${session.user.name || 'HR Team'} ${session.user.company ? `at ${session.user.company}` : 'at Jobotics'}
`;

        if (process.env.GOOGLE_CALENDAR_EMAIL && process.env.GOOGLE_REFRESH_TOKEN) {
            try {
                const transporter = nodemailer.createTransport({
                    service: 'gmail',
                    auth: {
                        type: 'OAuth2',
                        user: process.env.GOOGLE_CALENDAR_EMAIL,
                        clientId: process.env.GOOGLE_CALENDAR_CLIENT_ID,
                        clientSecret: process.env.GOOGLE_CALENDAR_CLIENT_SECRET,
                        refreshToken: process.env.GOOGLE_REFRESH_TOKEN,
                    },
                });

                const mailOptions: any = {
                    from: process.env.GOOGLE_CALENDAR_EMAIL,
                    to: applicant.contactEmail,
                    subject: `Interview Invitation: ${interviewType} for ${job.jobTitle}`,
                    text: emailContent,
                    html: emailContent.replace(/\n/g, '<br/>'),
                };
                if (typeof session.user.email === 'string') {
                    mailOptions.cc = session.user.email;
                }
                await transporter.sendMail(mailOptions);
                emailSent = true;
                console.log("Interview invitation email sent successfully.");
            } catch (mailError: any) {
                console.warn("Email sending notification skipped or failed:", mailError.message);
            }
        }
        
        // Update applicant status to 'interviewed'
        await client.applicant.update({
            where: { id: applicantId },
            data: { status: 'interviewed' }
        });

        return NextResponse.json({
            message: 'Interview scheduled successfully!',
            interview: newInterview,
            meetLink: meetLink || null,
            calendarCreated,
            emailSent,
        }, { status: 201 });

    } catch (error: any) {
        console.error("Error scheduling interview:", error);
        if (error.code === 'P2003') {
            return NextResponse.json({ message: 'Invalid Applicant, Job, or Interviewer ID provided.' }, { status: 400 });
        }
        return NextResponse.json(
            { message: 'Failed to schedule interview.', error: error.message || 'Unknown error' },
            { status: 500 }
        );
    } 
}

// GET handler to fetch interview listings for the HR user
export async function GET(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);

        if (!session || !session.user || session.user.role !== 'hr' || !session.user.id) {
            return NextResponse.json({ message: 'Unauthorized: Access denied.' }, { status: 401 });
        }

        const hrUserId = session.user.id;

        // Fetch interviews scheduled by this HR user OR interviews for jobs posted by this HR user
        const interviews = await client.interview.findMany({
            where: {
                OR: [
                    { scheduledById: hrUserId },
                    { job: { postedById: hrUserId } }
                ]
            },
            include: {
                applicant: {
                    select: {
                        id: true,
                        fullName: true,
                        contactEmail: true,
                    },
                },
                job: {
                    select: {
                        id: true,
                        jobTitle: true,
                        jobMode: true,
                    },
                },
                interviewer: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
            orderBy: [
                { interviewDate: 'asc' }, 
                { interviewTime: 'asc'}
            ],
        });

        return NextResponse.json(interviews, { status: 200 });

    } catch (error: any) {
        console.error("API Error in /api/hr/interviews:", error);
        return NextResponse.json(
            { message: 'Failed to fetch interviews.', error: error.message || 'Unknown error' },
            { status: 500 }
        );
    } 
}
