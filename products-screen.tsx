import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, formatTL, MARKETPLACES, mpName, Product } from "@/src/api";
import { ProductEditSheet } from "@/src/components/product-edit-sheet";
import { EmptyState, ErrorState, FilterChips, MarketBadge, StockPill } from "@/src/components/ui";
import { usesNativeTabs } from "@/src/navigation";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Listing = { id: string; marketplace: string; stock: number; price: number; state: string; sku: string };
type Group = { key: string; name: string; image?: string | null; barcode?: string | null; state: string; listings: Listing[]; bucket: number; stock_diff: boolean; price_diff: boolean };
type Page<T> = { items: T[]; total: number };

const PAGE = 50;
const OPTS = [
  { id: "all", label: "Tümü" },
  { id: "mismatch", label: "Uyuşmayan" },
  { id: "critical", label: "Kritik" },
  { id: "unmatched", label: "Tek pazaryeri" },
  ...MARKETPLACES.map((m) => ({ id: m.id, label: m.name })),
];

export default function ProductsScreen() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const grouped = ["all", "critical", "mismatch", "unmatched"].includes(filter);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const q = useInfiniteQuery({
    queryKey: ["products", filter, debounced],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams({ skip: String(pageParam), limit: String(PAGE) });
      if (debounced) p.set("search", debounced);
      if (["critical", "mismatch", "unmatched"].includes(filter)) p.set("state", filter);
      if (!grouped) p.set("marketplace", filter);
      return api<Page<Group | Product>>(`/products/${grouped ? "grouped" : "list"}?${p}`);
    },
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((n, pg) => n + pg.items.length, 0);
      return loaded < last.total ? loaded : undefined;
    },
  });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  const total = q.data?.pages[0]?.total ?? 0;

  return (
    <View style={s.root}>
      <View style={[s.header, { paddingTop: insets.top + spacing.sm }]}>
        <View style={s.titleRow}>
          <Text style={s.title}>Ürünler</Text>
          <Text style={s.count} testID="products-total">{q.data ? `${total.toLocaleString("tr-TR")} ${grouped ? "barkod" : "ürün"}` : ""}</Text>
        </View>
        <View style={s.search}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput testID="product-search-input" value={search} onChangeText={setSearch} placeholder="Ürün adı, barkod veya SKU" placeholderTextColor={colors.muted} style={s.searchInput} returnKeyType="search" />
        </View>
      </View>
      <FilterChips options={OPTS} value={filter} onChange={setFilter} testIDPrefix="product-filter" />
      {grouped && (
        <View style={s.colHead}>
          <Text style={[s.colHeadText, { flex: 1 }]}>Ürün</Text>
          {MARKETPLACES.map((m) => <Text key={m.id} style={[s.colHeadText, s.cell]} numberOfLines={1} adjustsFontSizeToFit>{m.name}</Text>)}
        </View>
      )}
      {q.isLoading ? (
        <ActivityIndicator style={{ marginTop: spacing.xxxl }} color={colors.brand} />
      ) : q.isError ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => { q.refetch(); }} />
      ) : (
        <FlatList
          testID="products-list"
          data={items as any[]}
          keyExtractor={(it) => (grouped ? it.key : it.id)}
          keyboardDismissMode="on-drag"
          onEndReachedThreshold={0.5}
          onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.xl }}
          refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} />}
          ListEmptyComponent={<EmptyState testID="products-empty" title="Ürün bulunamadı" subtitle="Ayarlar sekmesinden pazaryeri senkronizasyonunu başlatın." />}
          ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator color={colors.brand} style={{ margin: spacing.lg }} /> : undefined}
          renderItem={({ item }) => (grouped ? <GroupRow g={item} onPress={() => setEditing(item.listings[0].id)} /> : <SingleRow p={item} onPress={() => setEditing(item.id)} />)}
        />
      )}
      <ProductEditSheet productId={editing} onClose={() => setEditing(null)} />
    </View>
  );
}

function GroupRow({ g, onPress }: { g: Group; onPress: () => void }) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable testID={`group-row-${g.key}`} onPress={onPress} style={({ pressed }) => [s.row, pressed && { opacity: 0.8 }]}>
      <View style={{ flex: 1, paddingRight: spacing.sm }}>
        <Text style={s.name} numberOfLines={2}>{g.name}</Text>
        <Text style={s.meta} numberOfLines={1}>{g.barcode || "barkodsuz"}</Text>
        {g.bucket === 0 && (
          <Text style={s.diffTag} testID={`diff-tag-${g.key}`}>{[g.stock_diff && "Stok farkı", g.price_diff && "Fiyat farkı"].filter(Boolean).join(" · ")}</Text>
        )}
        {g.bucket === 2 && <Text style={s.soloTag}>Tek pazaryerinde</Text>}
      </View>
      {MARKETPLACES.map((m) => {
        const l = g.listings.find((x) => x.marketplace === m.id);
        const c = !l ? colors.muted : l.state === "out" ? colors.error : l.state === "low" ? colors.warning : colors.onSurface;
        return (
          <View key={m.id} style={[s.cell, g.bucket === 0 && l && s.cellDiff]} testID={`group-cell-${g.key}-${m.id}`}>
            <Text style={[s.cellStock, { color: c }]}>{l ? l.stock : "—"}</Text>
            <Text style={s.cellPrice} numberOfLines={1} adjustsFontSizeToFit>{l ? formatTL(l.price) : ""}</Text>
          </View>
        );
      })}
    </Pressable>
  );
}

function SingleRow({ p, onPress }: { p: Product; onPress: () => void }) {
  const s = useStyles();
  return (
    <Pressable testID={`product-row-${p.id}`} onPress={onPress} style={({ pressed }) => [s.row, pressed && { opacity: 0.8 }]}>
      {p.image ? <Image source={{ uri: p.image }} style={s.img} contentFit="cover" /> : <MarketBadge id={p.marketplace} size={44} />}
      <View style={{ flex: 1, marginLeft: spacing.md }}>
        <Text style={s.name} numberOfLines={2}>{p.name}</Text>
        <Text style={s.meta} numberOfLines={1}>{mpName(p.marketplace)} · {formatTL(p.price)}{p.threshold != null ? ` · eşik ${p.threshold}` : ""}</Text>
      </View>
      <StockPill state={p.state} stock={p.stock} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  titleRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  title: { color: c.onSurface, fontFamily: fonts.displayBold, fontSize: 32 },
  count: { color: c.muted, fontFamily: fonts.text, fontSize: 13 },
  search: { flexDirection: "row", alignItems: "center", gap: spacing.sm, height: 44, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: c.surfaceTertiary, marginTop: spacing.sm },
  searchInput: { flex: 1, color: c.onSurface, fontFamily: fonts.text, fontSize: 14, height: 44 },
  colHead: { flexDirection: "row", paddingHorizontal: spacing.lg + spacing.md, paddingBottom: spacing.xs },
  colHeadText: { color: c.muted, fontFamily: fonts.text, fontSize: 10 },
  cell: { width: 64, alignItems: "center", textAlign: "center" },
  cellDiff: { borderRadius: radius.sm, backgroundColor: c.brandTertiary, paddingVertical: 2 },
  diffTag: { color: c.brand, fontFamily: fonts.text, fontSize: 11, marginTop: 2, fontWeight: "600" },
  soloTag: { color: c.muted, fontFamily: fonts.text, fontSize: 11, marginTop: 2, fontStyle: "italic" },
  cellStock: { fontFamily: fonts.displayBold, fontSize: 20 },
  cellPrice: { color: c.muted, fontFamily: fonts.text, fontSize: 10 },
  row: { flexDirection: "row", alignItems: "center", padding: spacing.md, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, marginBottom: spacing.sm, borderWidth: 1, borderColor: c.border },
  img: { width: 44, height: 44, borderRadius: radius.md },
  name: { color: c.onSurface, fontFamily: fonts.text, fontSize: 13, fontWeight: "600" },
  meta: { color: c.muted, fontFamily: fonts.text, fontSize: 11, marginTop: 2 },
}));
