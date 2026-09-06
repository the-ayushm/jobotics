import { Suspense } from "react";
import { LoginForm } from "@/components/hr-login-form";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-background text-foreground">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}