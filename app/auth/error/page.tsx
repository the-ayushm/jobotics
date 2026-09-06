"use client";

import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, ArrowLeft, Briefcase, User } from "lucide-react";
import Link from "next/link";

function AuthErrorContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawError = searchParams.get("error");

  let title = "Authentication Error";
  let description = "An error occurred during authentication. Please try signing in again.";
  let isRoleMismatch = false;

  if (rawError) {
    const lower = rawError.toLowerCase();
    if (lower.includes("unauthorized role") || lower.includes("expected") || lower.includes("candidate") || lower.includes("hr")) {
      isRoleMismatch = true;
      title = "Role Mismatch";
      description = rawError;
    } else if (rawError === "CredentialsSignin") {
      description = "Invalid email or password. Please check your credentials and try again.";
    } else if (rawError === "AccessDenied") {
      description = "You do not have permission to sign in with this account.";
    } else {
      description = rawError;
    }
  }

  return (
    <Card className="w-full max-w-md p-6 bg-card text-card-foreground shadow-lg rounded-xl border border-border">
      <CardHeader className="text-center space-y-2">
        <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
          <AlertCircle className="w-6 h-6" />
        </div>
        <CardTitle className="text-2xl font-bold tracking-tight">{title}</CardTitle>
        <CardDescription className="text-muted-foreground text-sm">
          {description}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        <div className="grid gap-3">
          <Button
            variant="default"
            className="w-full flex items-center justify-center gap-2"
            onClick={() => router.push("/auth/user/signin")}
          >
            <User className="w-4 h-4" />
            Sign In as Candidate
          </Button>
          <Button
            variant="outline"
            className="w-full flex items-center justify-center gap-2"
            onClick={() => router.push("/auth/hr/signin")}
          >
            <Briefcase className="w-4 h-4" />
            Sign In as HR
          </Button>
        </div>

        <div className="pt-2 text-center">
          <Link
            href="/"
            className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            Back to Home
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AuthErrorPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-12">
      <Suspense fallback={<div className="text-muted-foreground">Loading error details...</div>}>
        <AuthErrorContent />
      </Suspense>
    </div>
  );
}
