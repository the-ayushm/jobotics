// app/api/hr/signup/route.ts
import { client } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";

// Define a Zod schema for input validation for HR signup
const hrSignupSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters long"),
    email: z.string().email("Invalid email format"),
    phone: z.string().regex(/^\+?[\d\s-]{10,20}$/, "Invalid phone number format (10-15 digits, optional +)"),
    company: z.string().min(2, "Company name must be at least 2 characters long"),
    password: z.string().min(8, "Password must be at least 8 characters long"),
});

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        const validationResult = hrSignupSchema.safeParse(body);
        if (!validationResult.success) {
            const fieldErrors = validationResult.error.flatten().fieldErrors;
            const firstError = Object.values(fieldErrors)[0]?.[0];
            return NextResponse.json(
                { message: firstError || "Validation Error", errors: fieldErrors },
                { status: 400 }
            );
        }

        const { name, email, phone, company, password } = validationResult.data;
        const normalizedEmail = email.toLowerCase().trim();
        const cleanedPhone = phone.replace(/[\s-]/g, "");

        // Check for existing user by email in the single User table
        const existingUser = await client.user.findUnique({
            where: { email: normalizedEmail },
        });

        if (existingUser) {
            return NextResponse.json({ message: "A user with this email already exists!" }, { status: 409 });
        }

        const hashedPassword = await hash(password, 10);

        // *** HERE IS WHERE THE ROLE IS SET FOR HR ***
        const newHrUser = await client.user.create({
            data: {
                name: name.trim(),
                email: normalizedEmail,
                phone: cleanedPhone,
                company: company.trim(), // Company will be stored for HR users
                password: hashedPassword,
                role: "hr", // Explicitly set role to "hr"
            },
            select: { // Select only safe fields to return
                id: true,
                name: true,
                email: true,
                role: true,
                company: true,
            }
        });

        return NextResponse.json({
            message: "HR account added successfully! Please sign in.",
            user: newHrUser,
        }, { status: 201 });

    } catch (err: any) {
        console.error("Error in HR signup:", err);
        return NextResponse.json({ message: err?.message || "Internal server error" }, { status: 500 });
    }
}