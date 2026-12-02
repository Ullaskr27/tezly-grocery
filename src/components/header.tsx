"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { APP_NAME } from "@/lib/config";
import { rupees, useApp, useCart } from "./providers";

export function Header() {
  const { location, openPanel, userEmail } = useApp();
  const { count, approxTotal } = useCart();

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap">
        <Link href="/" className="shrink-0 text-2xl font-black tracking-tight text-brand">
          {APP_NAME.toLowerCase()}
          <span className="text-accent">.</span>
        </Link>

        <button onClick={() => openPanel("location")} className="hidden min-w-0 shrink-0 flex-col items-start text-left sm:flex sm:w-36 lg:w-56">
          <span className="text-sm font-bold">{location?.etaMinutes ? `Delivery in ${location.etaMinutes} minutes` : "Set delivery location"}</span>
          <span className="w-full truncate text-xs text-zinc-600">{location?.label ?? "Choose where to deliver"} ▾</span>
        </button>

        <div className="order-last flex min-w-0 grow basis-full items-center gap-2 sm:order-none sm:basis-auto">
          <Suspense fallback={<div className="flex-1" />}>
            <SearchBox />
          </Suspense>
          <button
            type="button"
            onClick={() => openPanel("cook")}
            aria-haspopup="dialog"
            className="h-11 shrink-0 rounded-lg border border-brand/30 bg-brand-50 px-3 text-sm font-semibold text-brand-700 hover:bg-brand-100"
          >
            Cook with AI
          </button>
        </div>

        <Link href={userEmail ? "/account" : "/login"} className="hidden text-sm font-medium text-zinc-700 md:block">
          {userEmail ? "Account" : "Login"}
        </Link>

        <button
          onClick={() => openPanel("cart")}
          className={`ml-auto flex h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white sm:ml-0 ${count ? "bg-brand" : "bg-zinc-300"}`}
        >
          <span aria-hidden>🛒</span>
          {count ? (
            <span className="flex flex-col leading-tight">
              <span>{count} item{count > 1 ? "s" : ""}</span>
              <span>{rupees(Math.round(approxTotal))}</span>
            </span>
          ) : (
            <span>My Cart</span>
          )}
        </button>
      </div>
      <button onClick={() => openPanel("location")} className="block w-full truncate border-t border-zinc-100 px-4 py-1.5 text-left text-xs sm:hidden">
        <b>{location?.etaMinutes ? `${location.etaMinutes} min` : "Set location"}</b> · {location?.label ?? "Choose where to deliver"} ▾
      </button>
    </header>
  );
}

function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (q.trim().length < 2) return setSuggestions([]);
    timer.current = setTimeout(async () => {
      const res = await fetch(`/api/search?suggest=${encodeURIComponent(q.trim())}`);
      if (res.ok) setSuggestions((await res.json()).suggestions);
    }, 180);
  }, [q]);

  const go = (term: string) => {
    if (!term.trim()) return;
    setOpen(false);
    router.push(`/s?q=${encodeURIComponent(term.trim())}`);
  };

  return (
    <form
      className="relative min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        go(q);
      }}
    >
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder='Search "milk", or "snacks for movie night"'
        className="h-11 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-4 text-sm outline-none focus:border-brand focus:bg-white"
        aria-label="Search products"
      />
      {open && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 top-12 overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-lg">
          {suggestions.map((s) => (
            <li key={s}>
              <button type="button" onMouseDown={() => go(s)} className="block w-full px-4 py-2 text-left text-sm hover:bg-zinc-50">
                🔍 {s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
