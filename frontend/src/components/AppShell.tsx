"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { currentUser, signOut, type User } from "@/lib/auth";
import { Logo } from "./Logo";

const navClass = (active: boolean) =>
  `rounded-md px-3 py-2 text-sm font-medium ${
    active ? "bg-zinc-100 text-[#032147]" : "text-zinc-600 hover:text-[#032147]"
  }`;

/**
 * The signed-in app: a top bar with navigation and the account, around the
 * page. Without a session the user is sent to sign in; the page is shown
 * only once the session is confirmed.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    currentUser()
      .then((u) => (u ? setUser(u) : router.replace("/")))
      .catch(() => router.replace("/"));
  }, [router]);

  async function leave() {
    await signOut();
    router.replace("/");
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-100">
      <header className="no-print border-b border-zinc-200 bg-white">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:gap-x-6 sm:px-6">
          <Link href="/documents/">
            <Logo />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1">
            <Link
              href="/documents/"
              aria-current={pathname === "/documents/" ? "page" : undefined}
              className={navClass(pathname === "/documents/")}
            >
              My documents
            </Link>
            {/* A full page load, so a new document always starts from scratch. */}
            <a
              href="/draft/"
              className="ml-2 rounded-md bg-[#176f9c] px-3 py-2 text-sm font-medium text-white hover:bg-[#156a95]"
            >
              New document
            </a>
          </nav>
          {user && (
            <div className="ml-auto flex items-center gap-3 text-sm">
              <span className="hidden text-zinc-600 sm:inline">{user.email}</span>
              <button
                type="button"
                onClick={leave}
                className="rounded-md border border-zinc-300 px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>
      {user ? (
        children
      ) : (
        <p className="py-24 text-center text-zinc-600">Loading…</p>
      )}
    </div>
  );
}
