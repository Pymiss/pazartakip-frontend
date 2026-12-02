import { Ionicons } from "@react-native-vector-icons/ionicons";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleProp, Text, View, ViewStyle } from "react-native";

import { MARKETPLACES } from "@/src/api";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

const EMPTY_IMG =
  "https://images.unsplash.com/photo-1699140034822-011cc2de9917?crop=entropy&cs=srgb&fm=jpg&q=60&w=400";

export function MarketBadge({ id, size = 28 }: { id: string; size?: number }) {
  const s = useStyles();
  const m = MARKETPLACES.find((x) => x.id === id);
  return (
    <View style={[s.badge, { width: size, height: size }]}>
      <Text style={[s.badgeText, { fontSize: size * 0.5 }]}>{m?.initial ?? "•"}</Text>
    </View>
  );
}

export function StockPill({ state, stock }: { state: string; stock: number }) {
  const s = useStyles();
  const { colors } = useTheme();
  const bg = state === "out" ? colors.error : state === "low" ? colors.warning : colors.surfaceTertiary;
  const fg = state === "out" ? colors.onError : state === "low" ? colors.onWarning : colors.onSurfaceTertiary;
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={[s.pillText, { color: fg }]}>{stock}</Text>
    </View>
  );
}

export function Button({
  label, onPress, loading, icon, variant = "primary", testID, style, disabled,
}: {
  label: string; onPress: () => void; loading?: boolean; icon?: any; variant?: "primary" | "secondary";
  testID: string; style?: StyleProp<ViewStyle>; disabled?: boolean;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  const primary = variant === "primary";
  const fg = primary ? colors.onBrand : colors.onSurface;
  return (
    <Pressable
      testID={testID}
      disabled={loading || disabled}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: primary ? colors.brand : colors.surfaceTertiary, opacity: pressed || disabled ? 0.7 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={[s.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function EmptyState({ title, subtitle, action, testID }: { title: string; subtitle?: string; action?: ReactNode; testID: string }) {
  const s = useStyles();
  return (
    <View style={s.empty} testID={testID}>
      <Image source={{ uri: EMPTY_IMG }} style={s.emptyImg} contentFit="cover" />
      <Text style={s.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={s.emptySub}>{subtitle}</Text> : null}
      {action}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const s = useStyles();
  return (
    <View style={s.empty} testID="error-state">
      <Text style={s.emptyTitle}>Bağlantı hatası</Text>
      <Text style={s.emptySub}>{message}</Text>
      <Button testID="retry-button" label="Tekrar dene" onPress={onRetry} variant="secondary" icon="refresh" />
    </View>
  );
}

export function FilterChips<T extends string>({
  options, value, onChange, testIDPrefix,
}: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; testIDPrefix: string }) {
  const s = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipRow} contentContainerStyle={s.chipContent}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <Pressable
            key={o.id}
            testID={`${testIDPrefix}-${o.id}`}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(o.id);
            }}
            style={[s.chip, active && s.chipActive]}
          >
            <Text style={[s.chipText, active && s.chipTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function SectionTitle({ children }: { children: string }) {
  const s = useStyles();
  return <Text style={s.section}>{children}</Text>;
}

const useStyles = makeStyles((c) => ({
  badge: { borderRadius: radius.md, backgroundColor: c.brandTertiary, alignItems: "center", justifyContent: "center" },
  badgeText: { color: c.onBrandTertiary, fontFamily: fonts.displayBold },
  pill: { minWidth: 44, paddingHorizontal: spacing.sm, height: 28, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  pillText: { fontFamily: fonts.displayBold, fontSize: 16 },
  btn: { height: 48, borderRadius: radius.md, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingHorizontal: spacing.lg },
  btnText: { fontFamily: fonts.text, fontSize: 15, fontWeight: "600" },
  empty: { alignItems: "center", padding: spacing.xl, gap: spacing.md },
  emptyImg: { width: 120, height: 120, borderRadius: radius.lg, opacity: 0.8 },
  emptyTitle: { color: c.onSurface, fontFamily: fonts.text, fontSize: 16, fontWeight: "600", textAlign: "center" },
  emptySub: { color: c.muted, fontFamily: fonts.text, fontSize: 13, textAlign: "center", lineHeight: 19 },
  chipRow: { height: 56, minHeight: 56, flexGrow: 0, flexShrink: 0 },
  chipContent: { gap: spacing.sm, paddingLeft: spacing.lg, paddingRight: spacing.xl, alignItems: "center" },
  chip: { height: 36, flexShrink: 0, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surfaceSecondary, justifyContent: "center" },
  chipActive: { backgroundColor: c.brandTertiary, borderColor: c.brand },
  chipText: { color: c.onSurfaceTertiary, fontFamily: fonts.text, fontSize: 13 },
  chipTextActive: { color: c.onBrandTertiary },
  section: { color: c.muted, fontFamily: fonts.text, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", marginBottom: spacing.sm, marginTop: spacing.xl },
}));
