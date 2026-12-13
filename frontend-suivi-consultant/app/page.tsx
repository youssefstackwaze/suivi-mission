import { Suspense } from "react";
import LoginForm from "@/components/login-form";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center bg-gray-100 p-4 sm:p-6">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
