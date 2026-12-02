"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { CartLine } from "@/lib/types";
import { useApp, useCart } from "./providers";
import { Sheet } from "./sheet";

interface Turn {
  role: "user" | "assistant";
  content: string;
}

export function ChatBox({
  intro,
  suggestions,
  send,
}: {
  intro: string;
  suggestions: string[];
  send: (history: Turn[]) => Promise<string>;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [turns, busy]);

  async function submit(text: string) {
    if (!text.trim() || busy) return;
    const history: Turn[] = [...turns, { role: "user", content: text.trim() }];
    setTurns(history);
    setInput("");
    setBusy(true);
    try {
      const recent = history.slice(-39).map((turn) => ({ ...turn, content: turn.content.slice(0, 4000) }));
      const reply = await send(recent);
      setTurns([...history, { role: "assistant", content: reply }]);
    } catch (e) {
      setTurns([...history, { role: "assistant", content: `⚠️ ${(e as Error).message}` }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div role="log" aria-label="Conversation" className="flex-1 space-y-3 overflow-y-auto p-4">
        <Bubble role="assistant">{intro}</Bubble>
        {turns.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button key={s} onClick={() => submit(s)} className="rounded-full border border-violet-200 bg-white px-3 py-1.5 text-left text-sm text-violet-800 hover:bg-violet-50">
                {s}
              </button>
            ))}
          </div>
        )}
        {turns.map((t, i) => (
          <Bubble key={i} role={t.role}>
            {t.content}
          </Bubble>
        ))}
        {busy && <Bubble role="assistant">Thinking…</Bubble>}
        <div ref={endRef} />
      </div>
      <form
        className="flex gap-2 border-t border-zinc-200 bg-white p-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
      >
        <input
          value={input}
          maxLength={4000}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message…"
          className="h-11 flex-1 rounded-lg border border-zinc-200 px-3 text-sm outline-none focus:border-violet-500"
          aria-label="Message"
        />
        <button disabled={busy || !input.trim()} className="rounded-lg bg-violet-600 px-4 font-semibold text-white disabled:opacity-50">
          Send
        </button>
      </form>
    </div>
  );
}

function Bubble({ role, children }: { role: Turn["role"]; children: React.ReactNode }) {
  return (
    <div className={`flex ${role === "user" ? "justify-end" : "justify-start"}`}>
      <p className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm ${role === "user" ? "bg-violet-600 text-white" : "bg-white text-zinc-800 shadow-sm"}`}>{children}</p>
    </div>
  );
}

export function ShoppingAssistantCard() {
  const { aiEnabled, openPanel } = useApp();
  if (!aiEnabled) return null;

  return (
    <section className="mb-6 flex flex-col items-start gap-4 rounded-2xl border border-violet-200 bg-violet-50 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-bold text-violet-950">Shop with Tezly AI</h2>
        <p className="mt-1 text-sm text-violet-900">Plan a meal, find groceries within your budget, or build a cart from your shopping list.</p>
      </div>
      <button
        type="button"
        onClick={() => openPanel("chat")}
        className="shrink-0 rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
      >
        Ask Tezly
      </button>
    </section>
  );
}

export function ShoppingAssistant() {
  const { aiEnabled, panel, openPanel, location } = useApp();
  const cart = useCart();
  const router = useRouter();
  if (!aiEnabled) return null;

  async function send(history: Turn[]) {
    const res = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: history, cart: cart.items.map(({ variantId, qty }) => ({ variantId, qty })) }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Assistant unavailable");
    await applyCart(data.cart as CartLine[]);
    if (data.uiActions?.some((a: { type: string }) => a.type === "open_checkout")) {
      openPanel(null);
      router.push("/checkout");
    }
    return data.reply as string;
  }

  /** The agent returns the new cart; fetch names/prices for new lines so the header stays accurate. */
  async function applyCart(lines: CartLine[]) {
    const res = await fetch("/api/cart/price", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines }) });
    if (!res.ok) return cart.replaceLines(lines);
    const priced = await res.json();
    const known = new Map<number, { name: string; price: number; emoji: string; unit: string }>(
      priced.bill.lines.map((l: { variantId: number; name: string; unitPrice: number; emoji: string; unit: string }) => [l.variantId, { name: l.name, price: l.unitPrice, emoji: l.emoji, unit: l.unit }]),
    );
    cart.replaceLines(lines, known);
  }

  return (
    <>
      {panel === null && (
        <button
          onClick={() => openPanel("chat")}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-violet-600 px-5 py-3 font-semibold text-white shadow-lg hover:bg-violet-700"
        >
          ✨ Ask Tezly
        </button>
      )}
      <Sheet open={panel === "chat"} onClose={() => openPanel(null)} title="✨ Tezly Assistant">
        {location?.storeId ? (
          <ChatBox
            intro="Tell me what you're shopping for. I can find groceries at your local store and add them to your cart."
            suggestions={["Ingredients for paneer butter masala for 4", "Healthy breakfast under ₹300", "Party snacks and drinks for 10", "What's in my cart?"]}
            send={send}
          />
        ) : (
          <div className="space-y-3 p-4 text-sm">
            <p>Choose a delivery location so I can find groceries in stock near you.</p>
            <button type="button" onClick={() => openPanel("location")} className="rounded-lg bg-violet-700 px-4 py-2 font-semibold text-white">
              Choose delivery location
            </button>
          </div>
        )}
      </Sheet>
    </>
  );
}
