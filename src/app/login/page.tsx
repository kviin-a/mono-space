"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  AdminLanguageSelect,
  AdminTranslatedContent,
} from "@/components/admin-language";

function subscribeToLocation(callback: () => void) {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getLocationSearch() {
  return window.location.search;
}

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const search = useSyncExternalStore(
    subscribeToLocation,
    getLocationSearch,
    () => "",
  );
  const errorCode = new URLSearchParams(search).get("error");
  const queryError =
    errorCode === "INVALID_CREDENTIALS"
      ? "Email atau password salah."
      : errorCode
        ? "Gagal memproses login."
        : "";

  useEffect(() => {
    const url = new URL(window.location.href);
    const hadSensitiveParams =
      url.searchParams.has("email") || url.searchParams.has("password");
    if (hadSensitiveParams) {
      url.searchParams.delete("email");
      url.searchParams.delete("password");
      window.history.replaceState(
        window.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
      window.dispatchEvent(new Event("popstate"));
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (errorCode) {
      const url = new URL(window.location.href);
      url.searchParams.delete("error");
      window.history.replaceState(
        window.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
      window.dispatchEvent(new Event("popstate"));
    }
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
    <AdminTranslatedContent>
    <main className="grid min-h-screen bg-background lg:grid-cols-2">
      <section className="relative flex min-h-[360px] flex-col justify-between bg-sidebar px-lg py-lg text-beige sm:px-2xl">
        <div><h1 className="font-title text-section-title">Mono Space</h1><p className="mt-xs text-body-sm text-sidebar-muted">Smart Inventory. Better Decisions.</p></div>
        <div className="my-xl max-w-[420px]">
          <p className="font-title text-section-title">Inventory and operations workspace</p>
          <p className="mt-sm max-w-[360px] text-body-md text-sidebar-muted">
            Sign in to review stock, purchases, suppliers, and sales recorded in your database.
          </p>
        </div>
        <p className="font-mono text-mono-sm text-sidebar-muted">Internal workspace</p>
      </section>
      <section className="relative flex items-center justify-center px-lg py-2xl sm:px-2xl">
        <div className="absolute right-md top-md sm:right-lg">
          <AdminLanguageSelect />
        </div>
        <div className="w-full max-w-[380px]">
          <h2 className="font-title text-page-title">Welcome back</h2>
          <p className="mt-xs text-body-md text-text-muted">Sign in to review stock levels and purchase drafts.</p>
          {error || queryError ? <p role="alert" className="mt-lg rounded-control border border-[#e7b3ad] bg-critical-surface px-md py-sm text-body-sm text-critical">{error || queryError}</p> : null}
          <form
            method="post"
            action="/api/auth/login"
            onSubmit={handleSubmit}
            className="mt-lg space-y-md"
          >
            <label className="block text-body-sm">Email<input autoComplete="username" className="field-control mt-xs" name="email" type="email" required /></label>
            <label className="block text-body-sm">Password<input autoComplete="current-password" className="field-control mt-xs" name="password" type="password" required /></label>
            <div className="flex items-center justify-between text-body-sm"><label className="flex items-center gap-xs"><input type="checkbox" className="accent-olive-strong" />Remember me</label><a href="#forgot-password" className="text-olive-strong">Forgot password?</a></div>
            <button type="submit" disabled={isSubmitting} className="min-h-[40px] w-full rounded-control bg-olive-strong px-md py-sm text-label-md text-white hover:bg-olive-strong/90 disabled:cursor-wait disabled:opacity-70">{isSubmitting ? "Signing in..." : "Sign in"}</button>
          </form>
        </div>
      </section>
    </main>
    </AdminTranslatedContent>
  );
}
