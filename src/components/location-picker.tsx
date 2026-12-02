"use client";
import { useEffect, useState } from "react";
import { PRESET_LOCATIONS } from "@/lib/config";
import { useApp } from "./providers";
import { Sheet } from "./sheet";

interface Address {
  id: number;
  label: string;
  line1: string;
  area: string;
  lat: number;
  lng: number;
}

export function LocationPicker() {
  const { panel, openPanel, setLocation, userEmail } = useApp();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);

  useEffect(() => {
    if (panel !== "location" || !userEmail) return;
    fetch("/api/addresses")
      .then((r) => (r.ok ? r.json() : { addresses: [] }))
      .then((d) => setAddresses(d.addresses));
  }, [panel, userEmail]);

  async function choose(input: { lat: number; lng: number; label: string; addressId?: number }) {
    setBusy(true);
    setMessage(null);
    try {
      const { serviceable } = await setLocation(input);
      if (serviceable) openPanel(null);
      else setMessage("Sorry, we don't deliver there yet. Try one of the areas below.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function useGps() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setMessage("Current location requires HTTPS or localhost. You can pick a Hyderabad area below.");
      return;
    }
    setMessage(null);
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => choose({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: "Current location" }),
      (error) => {
        setBusy(false);
        const reason = error.code === error.PERMISSION_DENIED
          ? "Location permission was denied."
          : error.code === error.TIMEOUT
            ? "Finding your location took too long."
            : "Your device couldn't determine its location.";
        setMessage(`${reason} Pick a Hyderabad area below.`);
      },
      { timeout: 10000 },
    );
  }

  return (
    <Sheet open={panel === "location"} onClose={() => openPanel(null)} title="Choose delivery location">
      <div className="space-y-5 p-4">
        <button onClick={useGps} disabled={busy} className="w-full rounded-lg bg-brand py-3 font-semibold text-white disabled:opacity-60">
          📍 Use my current location
        </button>
        {message && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}

        {addresses.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-semibold text-zinc-500">Saved addresses</h3>
            <ul className="space-y-2">
              {addresses.map((a) => (
                <li key={a.id}>
                  <button
                    disabled={busy}
                    onClick={() => choose({ lat: a.lat, lng: a.lng, label: `${a.label} - ${a.line1}`, addressId: a.id })}
                    className="w-full rounded-lg border border-zinc-200 p-3 text-left hover:border-brand"
                  >
                    <p className="font-semibold">{a.label}</p>
                    <p className="text-sm text-zinc-600">
                      {a.line1}
                      {a.area ? `, ${a.area}` : ""}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <h3 className="mb-2 text-sm font-semibold text-zinc-500">Popular areas (Hyderabad)</h3>
          <div className="grid grid-cols-2 gap-2">
            {PRESET_LOCATIONS.map((p) => (
              <button key={p.label} disabled={busy} onClick={() => choose({ ...p })} className="rounded-lg border border-zinc-200 p-3 text-left text-sm font-medium hover:border-brand">
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
