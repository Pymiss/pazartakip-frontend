import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, formatTL, mpName, Product } from "@/src/api";
import { useToast } from "@/src/components/toast";
import { Button, MarketBadge, StockPill } from "@/src/components/ui";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Edit = { stock: string; price: string };

// "1.499,90" (Turkish) or "1499.90" / "1499,90" all mean 1499.90
const toPrice = (s: string) => Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
const priceText = (v: number) => String(v).replace(".", ",");

export function ProductEditSheet({ productId, onClose }: { productId: string | null; onClose: () => void }) {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["group", productId], queryFn: () => api<Product[]>(`/products/${productId}/group`), enabled: !!productId });
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [threshold, setThreshold] = useState("");
  const [confirmBig, setConfirmBig] = useState(false);
  useEffect(() => setConfirmBig(false), [productId, edits]);

  useEffect(() => {
    if (!q.data) return;
    setEdits(Object.fromEntries(q.data.map((p) => [p.id, { stock: String(p.stock), price: priceText(p.price) }])));
    const th = q.data.find((p) => p.threshold != null)?.threshold;
    setThreshold(th != null ? String(th) : "");
  }, [q.data]);

  const save = useMutation({
    mutationFn: async () => {
      const list = q.data ?? [];
      const items = list
        .map((p) => {
          const e = edits[p.id];
          const stock = e.stock === "" ? null : Number(e.stock);
          const price = e.price === "" ? null : toPrice(e.price);
          if (price !== null && (!isFinite(price) || price <= 0)) throw new Error(`${mpName(p.marketplace)}: geçersiz fiyat`);
          return {
            id: p.id,
            stock: stock !== null && stock !== p.stock ? stock : null,
            price: price !== null && Math.abs(price - p.price) > 0.009 ? price : null,
          };
        })
        .filter((i) => i.stock !== null || i.price !== null);
      const big = items.some((i) => {
        const old = list.find((p) => p.id === i.id)!.price;
        return i.price !== null && old > 0 && Math.abs(i.price - old) / old > 0.5;
      });
      if (big && !confirmBig) {
        setConfirmBig(true);
        throw new Error("Fiyat %50'den fazla değişiyor. Doğruysa onaylamak için tekrar basın.");
      }
      const oldTh = list.find((p) => p.threshold != null)?.threshold ?? null;
      const newTh = threshold === "" ? null : Number(threshold);
      const r = items.length
        ? await api<{ updated: number; errors: string[] }>("/products/bulk-update", { method: "POST", body: { items } })
        : { updated: 0, errors: [] as string[] };
      if (newTh !== oldTh) {
        await Promise.all(list.map((p) => api(`/products/${p.id}/threshold`, { method: "PATCH", body: { threshold: newTh } })));
      }
      return { ...r, thresholdOnly: !items.length && newTh !== oldTh };
    },
    onSuccess: (r) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      ["products", "group", "dashboard", "alerts"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      if (r.errors.length) toast(`${r.updated} güncellendi · ${r.errors.join(" · ")}`, "error");
      else if (r.updated) toast(`${r.updated} pazaryerinde güncellendi`);
      else toast(r.thresholdOnly ? "Eşik kaydedildi" : "Değişiklik yok");
      onClose();
    },
    onError: (e: Error) => toast(e.message, "error"),
  });

  const first = q.data?.[0];
  const copy = async (text: string, what: string) => {
    await Clipboard.setStringAsync(text);
    Haptics.selectionAsync().catch(() => {});
    toast(`${what} kopyalandı`);
  };
  const setField = (id: string, k: keyof Edit, v: string) => setEdits((e) => ({ ...e, [id]: { ...e[id], [k]: v } }));
  const copyPrice = () => {
    if (!first) return;
    const v = edits[first.id]?.price ?? "";
    setEdits((e) => Object.fromEntries(Object.entries(e).map(([id, x]) => [id, { ...x, price: v }])));
  };
  const copyStock = () => {
    if (!first) return;
    const v = edits[first.id]?.stock ?? "";
    setEdits((e) => Object.fromEntries(Object.entries(e).map(([id, x]) => [id, { ...x, stock: v }])));
  };

  return (
    <Modal visible={!!productId} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        <Pressable style={[s.scrim, { backgroundColor: colors.scrim }]} onPress={onClose} testID="edit-sheet-backdrop" />
        <View style={[s.sheet, { paddingBottom: insets.bottom + spacing.lg }]} testID="product-edit-sheet">
          <View style={s.handle} />
          {q.isLoading || !first ? (
            <ActivityIndicator color={colors.brand} style={{ margin: spacing.xl }} />
          ) : (
            <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled">
              <Pressable testID="copy-name-button" onPress={() => copy(first.name, "Ürün adı")} style={s.copyRow}>
                <Text style={[s.title, { flex: 1 }]} selectable>{first.name}</Text>
                <Ionicons name="copy-outline" size={18} color={colors.brand} />
              </Pressable>
              {!!first.barcode && (
                <Pressable testID="copy-barcode-button" onPress={() => copy(first.barcode!, "Barkod")} style={s.copyChip}>
                  <Ionicons name="barcode-outline" size={16} color={colors.onBrandTertiary} />
                  <Text style={s.copyChipText} selectable>{first.barcode}</Text>
                  <Ionicons name="copy-outline" size={14} color={colors.onBrandTertiary} />
                </Pressable>
              )}
              {q.data!.map((p) => (
                <View key={p.id} style={s.listing} testID={`edit-listing-${p.marketplace}`}>
                  <View style={s.listingHead}>
                    <MarketBadge id={p.marketplace} size={24} />
                    <Text style={s.mp}>{mpName(p.marketplace)}</Text>
                    <Text style={s.meta}>şu an {formatTL(p.price)}</Text>
                    <StockPill state={p.state} stock={p.stock} />
                  </View>
                  <View style={s.inputs}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.label}>Stok</Text>
                      <TextInput testID={`edit-stock-${p.marketplace}`} value={edits[p.id]?.stock ?? ""} onChangeText={(t) => setField(p.id, "stock", t.replace(/[^0-9]/g, ""))} keyboardType="number-pad" style={s.input} />
                    </View>
                    <View style={{ flex: 1.4 }}>
                      <Text style={s.label}>Satış fiyatı (₺)</Text>
                      <TextInput testID={`edit-price-${p.marketplace}`} value={edits[p.id]?.price ?? ""} onChangeText={(t) => setField(p.id, "price", t.replace(/[^0-9,.]/g, ""))} keyboardType="decimal-pad" style={s.input} />
                    </View>
                  </View>
                </View>
              ))}
              {q.data!.length > 1 && (
                <Button testID="copy-stock-button" label={`${mpName(first.marketplace)} stoğunu hepsine uygula`} icon="copy" variant="secondary" onPress={copyStock} style={{ marginTop: spacing.sm }} />
              )}
              {q.data!.length > 1 && (
                <Button testID="copy-price-button" label={`${mpName(first.marketplace)} fiyatını hepsine uygula`} icon="pricetags" variant="secondary" onPress={copyPrice} style={{ marginTop: spacing.sm }} />
              )}
              <View style={[s.inputs, { marginTop: spacing.md }]}>
                <Text style={[s.label, { flex: 1 }]}>Düşük stok eşiği (boş = varsayılan)</Text>
                <TextInput testID="threshold-input" value={threshold} onChangeText={(t) => setThreshold(t.replace(/[^0-9]/g, ""))} keyboardType="number-pad" placeholder="—" placeholderTextColor={colors.muted} style={[s.input, { width: 80 }]} />
              </View>
              <Button testID="product-save-button" label={confirmBig ? "Evet, fiyatı onayla ve gönder" : "Kaydet ve pazaryerlerine gönder"} icon="cloud-upload" loading={save.isPending} onPress={() => save.mutate()} style={{ marginTop: spacing.lg }} />
            </KeyboardAwareScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((c) => ({
  scrim: { flex: 1 },
  sheet: { maxHeight: "88%", backgroundColor: c.surfaceSecondary, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, borderTopWidth: 1, borderColor: c.borderStrong },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: c.borderStrong, marginBottom: spacing.md },
  title: { color: c.onSurface, fontFamily: fonts.text, fontSize: 16, fontWeight: "600" },
  meta: { color: c.muted, fontFamily: fonts.text, fontSize: 12 },
  copyRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, minHeight: 44, paddingVertical: spacing.xs },
  copyChip: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: spacing.xs, height: 36, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: c.brandTertiary },
  copyChipText: { color: c.onBrandTertiary, fontFamily: fonts.text, fontSize: 13, letterSpacing: 0.5 },
  listing: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
  listingHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  mp: { flex: 1, color: c.onSurface, fontFamily: fonts.text, fontSize: 14, fontWeight: "600" },
  inputs: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm, alignItems: "center" },
  label: { color: c.onSurfaceTertiary, fontFamily: fonts.text, fontSize: 12, marginBottom: spacing.xs },
  input: { height: 44, borderRadius: radius.md, backgroundColor: c.surfaceTertiary, color: c.onSurface, paddingHorizontal: spacing.md, fontFamily: fonts.displayBold, fontSize: 18 },
}));
