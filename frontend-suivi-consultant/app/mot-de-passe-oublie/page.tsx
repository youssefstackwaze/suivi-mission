import { Suspense } from "react";
import ForgotPasswordForm from "@/components/forgot-password-form";

export default function MotDePasseOubliePage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-gray-100 p-4 sm:p-6">
      <Suspense fallback={null}>
        <ForgotPasswordForm />
      </Suspense>
    </main>
  );
}
