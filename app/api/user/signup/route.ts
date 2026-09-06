// app/api/user/signup/route.ts
import { client } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";

// Define a Zod schema for input validation for regular user signup
const userSignupSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters long"),
    email: z.string().email("Invalid email format"),
    // Phone is optional for regular user signup
    phone: z.string().regex(/^\+?[\d\s-]{8,20}$/, "Invalid phone number format (8-20 digits, optional +)").optional().or(z.literal('')),
    password: z.string().min(8, "Password must be at least 8 characters long"),
    // 'company' field is explicitly omitted for regular user signup
});

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        console.log("Backend received signup body:", body); // Debugging: Check incoming payload

        const validationResult = userSignupSchema.safeParse(body);
        if (!validationResult.success) {
            const fieldErrors = validationResult.error.flatten().fieldErrors;
            const firstError = Object.values(fieldErrors)[0]?.[0];
            console.error("Zod Validation Errors:", fieldErrors);
            return NextResponse.json(
                { message: firstError || "Validation Error", errors: fieldErrors },
                { status: 400 }
            );
        }

        // Destructure data. Phone is optional.
        const { name, email, phone, password } = validationResult.data;
        const normalizedEmail = email.toLowerCase().trim();

        // Check for existing user by email in the single User table
        const existingUser = await client.user.findUnique({
            where: { email: normalizedEmail },
        });

        if (existingUser) {
            return NextResponse.json({ message: "A user with this email already exists!" }, { status: 409 });
        }

        const hashedPassword = await hash(password, 10);

        // *** Setting the role to "user" for regular user signups ***
        const newUser = await client.user.create({
            data: {
                name: name.trim(),
                email: normalizedEmail,
                phone: phone ? phone.replace(/[\s-]/g, "") : null, // Handle optional phone
                password: hashedPassword,
                role: "user", // Explicitly set role to "user"
                // 'company' field is not included here, as it's optional in schema and not provided by user signup
            },
            select: { // Select only safe fields to return
                id: true,
                name: true,
                email: true,
                role: true,
                // Do NOT return password
            }
        });

        return NextResponse.json({
            message: "User account added successfully! Please sign in.",
            user: newUser,
        }, { status: 201 });

    } catch (err: any) {
        console.error("General Server Error in /api/user/signup:", err);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}