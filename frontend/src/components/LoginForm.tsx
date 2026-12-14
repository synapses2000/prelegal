"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";

const inputClass =
  "mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-[#209dd7] focus:outline-none focus:ring-1 focus:ring-[#209dd7]";

/**
 * Placeholder sign-in. Nothing is checked yet: submitting the form simply
 * takes the user into the platform. Real authentication comes later.
 */
export function LoginForm() {
  const router = useRouter();

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push("/draft/");
  }

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-lg border-t-4 border-[#ecad0a] bg-white p-8 shadow">
        <h1 className="text-2xl font-semibold text-[#032147]">Prelegal</h1>
        <p className="mt-1 text-sm text-zinc-600">Sign in to draft your legal agreements.</p>
        <form onSubmit={signIn} className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-zinc-800">
            Email
            <input type="email" name="email" autoComplete="email" required className={inputClass} />
          </label>
          <label className="block text-sm font-medium text-zinc-800">
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              className={inputClass}
            />
          </label>
          <button
            type="submit"
            className="w-full rounded-md bg-[#753991] px-4 py-2 text-sm font-medium text-white hover:bg-[#5f2e76]"
          >
            Sign in
          </button>
        </form>
      </div>
    </main>
  );
}
