import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, MARKETPLACES, mpName, Order, formatTL } from "@/src/api";
import { EmptyState, ErrorState, FilterChips, MarketBadge } from "@/src/components/ui";
import { usesNativeTabs } from "@/src/navigation";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Totals = { count: number; cancelled: number; items: number; revenue: number; commission: number; cargo: number; net: number };
type Row = Order & { cancelled: boolean; commission: number; cargo: number; net: number };
type Resp = Totals & { orders: Row[]; by_marketplace: (Totals & { id: string; name: string })[] };
const MP_OPTS = [{ id: "all", label: "Tümü" }, ...MARKETPLACES.map((m) => ({ id: m.id, label: m.name }))];
const DAY_OPTS = [{ id: "1", label: "Bugün" }, { id: "7", label: "7 gün" }, { id: "30", label: "30 gün" }];

export default function OrdersScreen() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [mp, setMp] = useState("all");
  const [days, setDays] = useState("1");
  const q = useQuery({
    queryKey: ["orders", mp, days],
    queryFn: () => api<Resp>(`/orders?days=${days}${mp !== "all" ? `&marketplace=${mp}` : ""}`),
    refetchInterval: 60000,
  });

  return (
    <View style={s.root}>
      <View style={[s.header, { paddingTop: insets.top + spacing.sm }]}>
        <Text style={s.title}>Siparişler</Text>
      </View>
      <FilterChips options={DAY_OPTS} value={days} onChange={setDays} testIDPrefix="orders-days" />
      <FilterChips options={MP_OPTS} value={mp} onChange={setMp} testIDPrefix="orders-filter" />
      {q.isLoading ? (
        <ActivityIndicator style={{ marginTop: spacing.xxxl }} color={colors.brand} />
      ) : q.isError ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />
      ) : (
        <FlatList
          testID="orders-list"
          data={q.data?.orders}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.xs, paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.xl }}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} />}
          ListHeaderComponent={q.data ? <Summary d={q.data} /> : undefined}
          ListEmptyComponent={<EmptyState testID="orders-empty" title="Bu dönemde sipariş yok" subtitle="Yeni siparişler otomatik olarak çekilir ve bildirim gönderilir." />}
          renderItem={({ item }) => (
            <View style={s.row} testID={`order-row-${item.order_id}`}>
              <MarketBadge id={item.marketplace} />
              <View style={{ flex: 1 }}>
                <Text style={s.orderId}>#{item.order_id}</Text>
                <Text style={s.meta} numberOfLines={1}>
                  {mpName(item.marketplace)} · {new Date(item.ordered_at).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} · {item.item_count} adet
                </Text>
                {item.items.length > 0 && <Text style={s.items} numberOfLines={1}>{item.items.join(", ")}</Text>}
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={[s.total, item.cancelled && s.strike]}>{formatTL(item.total)}</Text>
                {!item.cancelled && <Text style={s.net}>net {formatTL(item.net)}</Text>}
                {!!item.status && <Text style={[s.status, item.cancelled && { color: colors.error }]}>{item.status}</Text>}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

function Summary({ d }: { d: Resp }) {
  const s = useStyles();
  return (
    <View style={{ marginBottom: spacing.md }} testID="orders-summary">
      <View style={s.metrics}>
        <Metric label="Sipariş" value={String(d.count)} testID="orders-count" />
        <Metric label="Brüt ciro" value={formatTL(d.revenue)} testID="orders-revenue" accent />
        <Metric label="Net kazanç" value={formatTL(d.net)} testID="orders-net" />
      </View>
      <View style={s.metrics}>
        <Metric label="Komisyon" value={formatTL(d.commission)} testID="orders-commission" />
        <Metric label="Kargo" value={formatTL(d.cargo)} testID="orders-cargo" />
        <Metric label="İptal / iade" value={String(d.cancelled)} testID="orders-cancelled" />
      </View>
      {d.by_marketplace.length > 1 && (
        <View style={s.breakdown}>
          {d.by_marketplace.map((m) => (
            <View key={m.id} style={s.bRow} testID={`orders-breakdown-${m.id}`}>
              <MarketBadge id={m.id} size={24} />
              <Text style={[s.meta, { flex: 1 }]} numberOfLines={1}>{m.name} · {m.count}</Text>
              <Text style={s.bVal}>{formatTL(m.revenue)}</Text>
              <Text style={[s.bVal, s.accent]}>{formatTL(m.net)}</Text>
            </View>
          ))}
        </View>
      )}
      <Text style={s.meta}>Komisyon ve kargo, Ayarlar'daki oranlarla tahmini hesaplanır.</Text>
    </View>
  );
}

function Metric({ label, value, testID, accent }: { label: string; value: string; testID: string; accent?: boolean }) {
  const s = useStyles();
  return (
    <View style={s.metric}>
      <Text style={[s.metricVal, accent && s.accent]} numberOfLines={1} adjustsFontSizeToFit testID={testID}>{value}</Text>
      <Text style={s.metricLabel}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  title: { color: c.onSurface, fontFamily: fonts.displayBold, fontSize: 32 },
  metrics: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm },
  metric: { flex: 1, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: c.border },
  metricVal: { color: c.onSurface, fontFamily: fonts.displayBold, fontSize: 20 },
  accent: { color: c.brand },
  metricLabel: { color: c.muted, fontFamily: fonts.text, fontSize: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, marginBottom: spacing.sm, borderWidth: 1, borderColor: c.border },
  orderId: { color: c.onSurface, fontFamily: fonts.text, fontSize: 14, fontWeight: "600" },
  meta: { color: c.muted, fontFamily: fonts.text, fontSize: 12 },
  items: { color: c.onSurfaceTertiary, fontFamily: fonts.text, fontSize: 12, marginTop: 2 },
  total: { color: c.onSurface, fontFamily: fonts.displayBold, fontSize: 18 },
  strike: { textDecorationLine: "line-through", color: c.muted },
  net: { color: c.success, fontFamily: fonts.text, fontSize: 11 },
  breakdown: { marginTop: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: c.surfaceSecondary, borderWidth: 1, borderColor: c.border, gap: spacing.sm },
  bRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  bVal: { color: c.onSurface, fontFamily: fonts.displayBold, fontSize: 15, minWidth: 84, textAlign: "right" },
  status: { color: c.brand, fontFamily: fonts.text, fontSize: 11 },
}));
