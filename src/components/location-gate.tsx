"use client";
import { useEffect } from "react";
import { useApp } from "./providers";

export function LocationGate({ message = "Tell us where to deliver so we can show what's in stock near you." }: { message?: string }) {
  const { openPanel } = useApp();
  useEffect(() => openPanel("location"), [openPanel]);
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-20 text-center">
      <span className="text-6xl">📍</span>
      <h1 className="text-2xl font-bold">Where should we deliver?</h1>
      <p className="text-zinc-600">{message}</p>
      <button onClick={() => openPanel("location")} className="rounded-lg bg-brand px-5 py-3 font-semibold text-white">
        Choose location
      </button>
    </div>
  );
}
