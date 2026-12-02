// The embedding model (~25 MB) downloads once on first use and is cached on disk.
type Extractor = (texts: string[], opts: { pooling: "mean"; normalize: boolean }) => Promise<{ tolist(): number[][] }>;

let extractorPromise: Promise<Extractor> | null = null;

export const EMBEDDING_MODEL = "Xenova/all-MiniLM-L6-v2";

async function getExtractor(): Promise<Extractor> {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      const { pipeline } = await import("@huggingface/transformers");
      return (await pipeline("feature-extraction", EMBEDDING_MODEL, { dtype: "fp32" })) as unknown as Extractor;
    })();
  }
  return extractorPromise;
}

export async function embed(texts: string[]): Promise<number[][]> {
  const extractor = await getExtractor();
  const out = await extractor(texts, { pooling: "mean", normalize: true });
  return out.tolist();
}

export function productText(p: { name: string; brand: string; description?: string; tags?: string[]; category?: string }): string {
  return [p.name, p.brand, p.category, p.description, (p.tags ?? []).join(" ")].filter(Boolean).join(". ");
}

export const toPgVector = (v: number[]) => `[${v.map((x) => x.toFixed(6)).join(",")}]`;
