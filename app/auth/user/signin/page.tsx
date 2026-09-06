// app/auth/user/signin/page.tsx
"use client";

import { Suspense } from "react";
import { UserLoginForm } from '@/components/user-login-form';

export default function UserSignInPageWrapper() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <Suspense fallback={<div className="text-center py-6 text-muted-foreground">Loading...</div>}>
          <UserLoginForm />
        </Suspense>
      </div>
    </div>
  );
}