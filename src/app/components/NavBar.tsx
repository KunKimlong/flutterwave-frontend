"use client";

import Link from "next/link";
import { useAuth } from "../context/AuthContext";

export default function NavBar() {
  const { user, logout, token } = useAuth();

  return (
    <nav className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3">
      <Link href="/" className="text-lg font-bold text-zinc-900">
        Flutterwave Payment
      </Link>
      <div className="flex items-center gap-4 text-sm">
        {token && user ? (
          <>
            <Link href="/" className="rounded-lg px-3 py-2 font-medium text-zinc-600 transition hover:bg-zinc-100">
              Payment
            </Link>
            <Link href="/saved-cards" className="rounded-lg px-3 py-2 font-medium text-zinc-600 transition hover:bg-zinc-100">
              Saved Cards
            </Link>
            <Link href="/subaccounts" className="rounded-lg px-3 py-2 font-medium text-zinc-600 transition hover:bg-zinc-100">
              Sub-accounts
            </Link>
            <span className="text-zinc-600">{user.firstName} {user.lastName}</span>
            <button
              onClick={logout}
              className="rounded-lg bg-zinc-100 px-4 py-2 font-medium text-zinc-700 transition hover:bg-zinc-200"
            >
              Sign Out
            </button>
          </>
        ) : (
          <>
            <Link
              href="/auth/signin"
              className="rounded-lg bg-zinc-100 px-4 py-2 font-medium text-zinc-700 transition hover:bg-zinc-200"
            >
              Sign In
            </Link>
            <Link
              href="/auth/signup"
              className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white transition hover:bg-blue-700"
            >
              Sign Up
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
