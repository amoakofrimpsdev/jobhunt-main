"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SignIn() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))) }).catch(() => null);
    if (res?.ok) return router.refresh();
    setError(res ? ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Something went wrong. Try again." : "Could not reach the site.");
    setBusy(false);
  }
  return (
    <form onSubmit={go} className="mt-8 max-w-[420px]">
      <label className="block font-semibold text-ink">Password<input name="password" type="password" required autoComplete="current-password" className="field mt-2" /></label>
      {error && <p role="alert" className="mt-4 animate-rise rounded-xl bg-[#ffe0dc] px-4 py-3 text-[15px] text-[#7a1a10]">{error}</p>}
      <button className="btn btn-ink mt-5" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

export function SignOut() {
  const router = useRouter();
  return <button className="min-h-11 px-3 text-[15px] font-medium text-body hover:text-ink" onClick={async () => { await fetch("/api/admin/session", { method: "DELETE" }); router.push("/admin"); router.refresh(); }}>Sign out</button>;
}
