import { BlockRenderer } from "@/components/blocks";
import { ShoppingAssistantCard } from "@/components/chat";
import { LocationGate } from "@/components/location-gate";
import { getLocation } from "@/lib/catalog";
import { homeLayout } from "@/lib/layouts";

export const dynamic = "force-dynamic";

export default async function Home() {
  const loc = await getLocation();
  if (!loc?.storeId) return <LocationGate />;
  const layout = await homeLayout(loc.storeId, loc.etaMinutes);
  return (
    <>
      <ShoppingAssistantCard />
      <BlockRenderer blocks={layout.blocks} />
    </>
  );
}
