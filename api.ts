const BASE = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;
const APP_KEY = process.env.EXPO_PUBLIC_APP_KEY ?? "";

export async function api<T = any>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: init?.method ?? "GET",
    headers: {
      "X-App-Key": APP_KEY,
      ...(init?.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = typeof data?.detail === "string" ? data.detail : "Bağlantı hatası";
    throw new Error(detail);
  }
  return data as T;
}

export type Marketplace = "trendyol" | "hepsiburada" | "n11";

export const MARKETPLACES: { id: Marketplace; name: string; initial: string }[] = [
  { id: "trendyol", name: "Trendyol", initial: "T" },
  { id: "hepsiburada", name: "Hepsiburada", initial: "H" },
  { id: "n11", name: "n11", initial: "N" },
];

export const mpName = (id?: string | null) => MARKETPLACES.find((m) => m.id === id)?.name ?? "Genel";

export type Product = {
  id: string; marketplace: Marketplace; sku: string; barcode?: string; name: string; stock: number;
  price: number; prev_price?: number | null; image?: string | null; threshold?: number | null; state: "ok" | "low" | "out";
};
export type Order = {
  id: string; marketplace: Marketplace; order_id: string; total: number; status: string; item_count: number;
  customer: string; items: string[]; ordered_at: string;
};
export type AlertItem = { id: string; type: string; marketplace?: string | null; title: string; message: string; created_at: string };

export const formatTL = (v: number) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(v || 0);

export const formatTime = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};
