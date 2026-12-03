import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AlertItem, api, formatTime, formatTL } from "@/src/api";
import { AlertRow } from "@/src/components/alert-row";
import { EmptyState, ErrorState, MarketBadge, SectionTitle } from "@/src/components/ui";
import { usesNativeTabs } from "@/src/navigation";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Dash = {
  total_products: number; low_stock: number; out_of_stock: number; price_changes_24h: number;
  orders_today: number; revenue_today: number; last_sync_at: string | null; recent_alerts: AlertItem[];
  marketplaces: { id: string; name: string; configured: boolean; products: number; low: number; out: number; orders_today: number; revenue_today: number; error: string | null }[];
};

export default function Dashboard() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api<Dash>("/dashboard"), refetchInterval: 60000 });
  const d = q.data;

  return (
    <View style={s.root}>
      <View style={[s.header, { paddingTop: insets.top + spacing.sm }]}>
        <View>
          <Text style={s.title}>Özet</Text>
          <Text style={s.sub} testID="last-sync-text">Son senkron: {formatTime(d?.last_sync_at)}</Text>
        </View>
        <Pressable testID="open-alerts-button" onPress={() => router.push("/alerts")} style={s.bell} hitSlop={8}>
          <Ionicons name="notifications-outline" size={22} color={colors.onSurface} />
          {!!d?.recent_alerts.length && <View style={s.dot} />}
        </Pressable>
      </View>
      {q.isLoading ? (
        <ActivityIndicator style={{ marginTop: spacing.xxxl }} color={colors.brand} />
      ) : q.isError ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />
      ) : d ? (
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.xl }}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} />}
        >
          <Animated.View entering={FadeInDown.duration(300)} style={s.kpiRow}>
            <Kpi label="Düşük stok" value={d.low_stock} tone="warning" testID="kpi-low-stock" />
            <Kpi label="Tükenen" value={d.out_of_stock} tone="error" testID="kpi-out-of-stock" />
            <Kpi label="Fiyat değişimi" value={d.price_changes_24h} tone="muted" testID="kpi-price-changes" />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(80).duration(300)} style={s.orderCard}>
            <View style={s.orderTop}>
              <Text style={s.cardLabel}>BUGÜNÜN SİPARİŞLERİ</Text>
              <Pressable testID="dashboard-orders-link" onPress={() => router.push("/orders")} hitSlop={8}>
                <Text style={s.link}>Tümü</Text>
              </Pressable>
            </View>
            <View style={s.orderNums}>
              <Text style={s.bigNum} testID="orders-today-count">{d.orders_today}</Text>
              <Text style={s.revenue} testID="revenue-today">{formatTL(d.revenue_today)}</Text>
            </View>
            <Text style={s.sub}>{d.total_products} ürün takipte</Text>
          </Animated.View>

          <SectionTitle>Pazaryerleri</SectionTitle>
          {d.marketplaces.map((m, i) => (
            <Animated.View key={m.id} entering={FadeInDown.delay(120 + i * 60).duration(300)} style={s.mpRow} testID={`mp-card-${m.id}`}>
              <MarketBadge id={m.id} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={s.mpName}>{m.name}</Text>
                <Text style={[s.sub, m.error ? { color: colors.error } : null]} numberOfLines={2}>
                  {!m.configured ? "API anahtarı bekleniyor" : m.error ?? `${m.products} ürün · ${m.orders_today} sipariş · ${formatTL(m.revenue_today)}`}
                </Text>
              </View>
              <View style={s.mpStats}>
                <View style={s.mpStatBox}>
                  <Text style={[s.mpStat, { color: colors.warning }]}>{m.low}</Text>
                  <Text style={s.mpStatLabel}>düşük</Text>
                </View>
                <View style={s.mpStatBox}>
                  <Text style={[s.mpStat, { color: colors.error }]}>{m.out}</Text>
                  <Text style={s.mpStatLabel}>bitti</Text>
                </View>
              </View>
            </Animated.View>
          ))}

          <SectionTitle>Son uyarılar</SectionTitle>
          {d.recent_alerts.length === 0 ? (
            <EmptyState testID="dashboard-alerts-empty" title="Henüz uyarı yok" subtitle="Stok ve sipariş değişimleri burada görünecek." />
          ) : (
            d.recent_alerts.map((a) => <AlertRow key={a.id} alert={a} />)
          )}
        </ScrollView>
      ) : null}
    </View>
  );
}

function Kpi({ label, value, tone, testID }: { label: string; value: number; tone: "warning" | "error" | "muted"; testID: string }) {
  const s = useStyles();
  const { colors } = useTheme();
  const c = tone === "warning" ? colors.warning : tone === "error" ? colors.error : colors.onSurface;
  return (
    <View style={s.kpi} testID={testID}>
      <Text style={[s.kpiNum, { color: c }]}>{value}</Text>
      <Text style={s.kpiLabel}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: c.border },
  title: { color: c.onSurface, fontFamily: fonts.displayBold, fontSize: 32 },
  sub: { color: c.muted, fontFamily: fonts.text, fontSize: 12 },
  bell: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.border },
  dot: { position: "absolute", top: 10, right: 11, width: 8, height: 8, borderRadius: 4, backgroundColor: c.brand },
  kpiRow: { flexDirection: "row", gap: spacing.sm },
  kpi: { flex: 1, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: c.border },
  kpiNum: { fontFamily: fonts.displayBold, fontSize: 40, lineHeight: 44 },
  kpiLabel: { color: c.muted, fontFamily: fonts.text, fontSize: 12 },
  orderCard: { marginTop: spacing.md, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: c.border, borderLeftWidth: 3, borderLeftColor: c.brand },
  orderTop: { flexDirection: "row", justifyContent: "space-between" },
  cardLabel: { color: c.muted, fontFamily: fonts.text, fontSize: 12, letterSpacing: 1 },
  link: { color: c.brand, fontFamily: fonts.text, fontSize: 13 },
  orderNums: { flexDirection: "row", alignItems: "baseline", gap: spacing.md, marginVertical: spacing.xs },
  bigNum: { color: c.onSurface, fontFamily: fonts.displayBold, fontSize: 56, lineHeight: 60 },
  revenue: { color: c.brand, fontFamily: fonts.display, fontSize: 26, flexShrink: 1 },
  mpRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: c.surfaceSecondary, padding: spacing.md, borderRadius: radius.lg, marginBottom: spacing.sm, borderWidth: 1, borderColor: c.border },
  mpName: { color: c.onSurface, fontFamily: fonts.text, fontSize: 15, fontWeight: "600" },
  mpStats: { flexDirection: "row", gap: spacing.md },
  mpStatBox: { alignItems: "center", minWidth: 32 },
  mpStat: { fontFamily: fonts.displayBold, fontSize: 22 },
  mpStatLabel: { color: c.muted, fontFamily: fonts.text, fontSize: 10 },
}));
