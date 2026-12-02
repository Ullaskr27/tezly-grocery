"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "@/components/providers";
import { supabaseBrowser } from "@/lib/supabase/browser";

interface Address {
  id: number;
  label: string;
  line1: string;
  area: string;
}

export default function AccountPage() {
  const { userEmail } = useApp();
  const router = useRouter();
  const [addresses, setAddresses] = useState<Address[]>([]);

  useEffect(() => {
    if (!userEmail) return;
    fetch("/api/addresses")
      .then((r) => r.json())
      .then((d) => setAddresses(d.addresses ?? []));
  }, [userEmail]);

  if (!userEmail)
    return (
      <div className="py-20 text-center">
        <Link href="/login?next=/account" className="rounded-lg bg-brand px-5 py-3 font-semibold text-white">
          Log in
        </Link>
      </div>
    );

  async function remove(id: number) {
    await fetch(`/api/addresses?id=${id}`, { method: "DELETE" });
    setAddresses((a) => a.filter((x) => x.id !== id));
  }

  async function logout() {
    await supabaseBrowser().auth.signOut();
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <section className="rounded-2xl bg-white p-5">
        <p className="text-sm text-zinc-500">Logged in as</p>
        <p className="text-lg font-semibold">{userEmail}</p>
      </section>
      <nav className="grid grid-cols-2 gap-3">
        <Link href="/orders" className="rounded-2xl bg-white p-4 font-semibold hover:shadow-md">
          📦 My orders
        </Link>
        <button onClick={logout} className="rounded-2xl bg-white p-4 text-left font-semibold hover:shadow-md">
          🚪 Log out
        </button>
      </nav>
      <section className="rounded-2xl bg-white p-5">
        <h2 className="mb-3 font-bold">Saved addresses</h2>
        {addresses.length === 0 ? (
          <p className="text-sm text-zinc-500">No addresses yet. You can add one at checkout.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {addresses.map((a) => (
              <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                <span>
                  <b>{a.label}</b> · {a.line1}
                  {a.area ? `, ${a.area}` : ""}
                </span>
                <button onClick={() => remove(a.id)} className="text-xs font-semibold text-red-700">
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
