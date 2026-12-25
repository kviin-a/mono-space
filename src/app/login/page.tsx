"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { DaysOfCover } from "@/components/inventory-ui";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });
      const result = (await response.json()) as {
        success: boolean;
        error?: { message?: string };
      };

      if (!response.ok || !result.success) {
        setError(result.error?.message ?? "Email atau password salah.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-2">
      <section className="relative flex min-h-[360px] flex-col justify-between bg-sidebar px-lg py-lg text-beige sm:px-2xl">
        <div><h1 className="font-title text-section-title">Mono Space</h1><p className="mt-xs text-body-sm text-sidebar-muted">Smart Inventory. Better Decisions.</p></div>
        <div className="my-xl w-full max-w-[420px] rounded-panel border border-white/15 bg-white/5 p-lg">
          <div className="flex items-center justify-between border-b border-white/15 pb-sm text-body-sm"><span>Days of cover</span><span className="font-mono text-mono-sm text-sidebar-muted">24 Dec 2026</span></div>
          <div className="mt-sm divide-y divide-white/10">
            {[["Fresh Milk", "1.3", "critical"], ["Chocolate Powder", "4.0", "low"], ["Arabica Coffee Beans", "6.7", "normal"]].map(([name, days, tone]) => <div key={name} className="flex items-center justify-between py-sm text-body-sm"><span>{name}</span><DaysOfCover days={days} tone={tone as "critical" | "low" | "normal"} compact /></div>)}
          </div>
        </div>
        <p className="font-mono text-mono-sm text-sidebar-muted">Internal stock ledger / Bandung</p>
      </section>
      <section className="flex items-center justify-center px-lg py-2xl sm:px-2xl">
        <div className="w-full max-w-[380px]">
          <h2 className="font-title text-page-title">Welcome back</h2>
          <p className="mt-xs text-body-md text-text-muted">Sign in to review stock levels and purchase drafts.</p>
          {error ? <p role="alert" className="mt-lg rounded-control border border-[#e7b3ad] bg-critical-surface px-md py-sm text-body-sm text-critical">{error}</p> : null}
          <form onSubmit={handleSubmit} className="mt-lg space-y-md">
            <label className="block text-body-sm">Email<input autoComplete="username" className="field-control mt-xs" name="email" type="email" required /></label>
            <label className="block text-body-sm">Password<input autoComplete="current-password" className="field-control mt-xs" name="password" type="password" required /></label>
            <div className="flex items-center justify-between text-body-sm"><label className="flex items-center gap-xs"><input type="checkbox" className="accent-olive-strong" />Remember me</label><a href="#forgot-password" className="text-olive-strong">Forgot password?</a></div>
            <button type="submit" disabled={isSubmitting} className="min-h-[40px] w-full rounded-control bg-olive-strong px-md py-sm text-label-md text-white hover:bg-olive-strong/90 disabled:cursor-wait disabled:opacity-70">{isSubmitting ? "Signing in..." : "Sign in"}</button>
          </form>
        </div>
      </section>
    </main>
  );
}
