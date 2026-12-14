"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { currentUser, signIn, signUp } from "@/lib/auth";
import { useHydrated } from "@/lib/hydration";
import { Logo } from "./Logo";

const inputClass =
  "mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-[#209dd7] focus:outline-none focus:ring-1 focus:ring-[#209dd7]";

const MODES = {
  signin: {
    heading: "Welcome back",
    intro: "Sign in to pick up your agreements where you left off.",
    submit: "Sign in",
    busy: "Signing in…",
    switchText: "New to Prelegal?",
    switchLink: "Create an account",
    switchHref: "/signup/",
    action: signIn,
  },
  signup: {
    heading: "Create your account",
    intro: "Draft agreements from Common Paper's standard templates, with an AI assistant.",
    submit: "Create account",
    busy: "Creating account…",
    switchText: "Already have an account?",
    switchLink: "Sign in",
    switchHref: "/",
    action: signUp,
  },
};

/** Sign-in or sign-up, beside a panel introducing the product. Signed-in users go to their documents. */
export function AuthForm({ mode }: { mode: keyof typeof MODES }) {
  const text = MODES[mode];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Submitting is enabled once hydrated, so the form is never posted natively.
  const hydrated = useHydrated();

  useEffect(() => {
    currentUser()
      .then((user) => user && router.replace("/documents/"))
      .catch(() => {});
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await text.action({ email: String(form.get("email")).trim(), password: String(form.get("password")) });
      router.push("/documents/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-[#032147] p-12 text-white lg:flex">
        <Logo inverted />
        <div>
          <p className="text-3xl font-semibold leading-tight">
            Legal agreements, drafted in a conversation.
          </p>
          <ul className="mt-6 space-y-3 text-zinc-200">
            <li>11 Common Paper standard agreements, from NDAs to cloud service agreements.</li>
            <li>An AI assistant asks the right questions and fills in the details.</li>
            <li>Your drafts are saved as you go. Download them as PDFs at any time.</li>
          </ul>
        </div>
        <p className="text-sm text-zinc-400">Templates by Common Paper, licensed under CC BY 4.0.</p>
      </aside>

      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="lg:hidden">
            <Logo />
          </div>
          <h1 className="mt-8 text-2xl font-semibold text-[#032147] lg:mt-0">{text.heading}</h1>
          <p className="mt-1 text-sm text-zinc-600">{text.intro}</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm font-medium text-zinc-800">
              Email
              <input type="email" name="email" autoComplete="email" required className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-zinc-800">
              Password
              <input
                type="password"
                name="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                minLength={mode === "signup" ? 8 : undefined}
                aria-describedby={mode === "signup" ? "password-hint" : undefined}
                required
                className={inputClass}
              />
            </label>
            {mode === "signup" && (
              <p id="password-hint" className="-mt-2 text-xs text-zinc-600">
                At least 8 characters.
              </p>
            )}
            {error && (
              <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy || !hydrated}
              className="w-full rounded-md bg-[#753991] px-4 py-2 text-sm font-medium text-white hover:bg-[#5f2e76] disabled:opacity-60"
            >
              {busy ? text.busy : text.submit}
            </button>
          </form>
          <p className="mt-6 text-sm text-zinc-600">
            {text.switchText}{" "}
            <Link href={text.switchHref} className="font-medium text-[#176f9c] hover:underline">
              {text.switchLink}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
