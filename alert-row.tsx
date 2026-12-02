import { Ionicons } from "@react-native-vector-icons/ionicons";
import { Text, View } from "react-native";

import { AlertItem, formatTime, mpName } from "@/src/api";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

const ICONS: Record<string, { icon: string; tone: "error" | "warning" | "success" | "brand" | "muted" }> = {
  out_of_stock: { icon: "close-circle", tone: "error" },
  low_stock: { icon: "alert-circle", tone: "warning" },
  price_change: { icon: "pricetag", tone: "brand" },
  new_order: { icon: "cart", tone: "success" },
  daily_summary: { icon: "document-text", tone: "muted" },
};

export function AlertRow({ alert, full }: { alert: AlertItem; full?: boolean }) {
  const s = useStyles();
  const { colors } = useTheme();
  const meta = ICONS[alert.type] ?? { icon: "notifications", tone: "muted" };
  const color = meta.tone === "brand" ? colors.brand : meta.tone === "muted" ? colors.muted : colors[meta.tone];
  return (
    <View style={s.row} testID={`alert-row-${alert.id}`}>
      <Ionicons name={meta.icon as any} size={20} color={color} />
      <View style={{ flex: 1 }}>
        <View style={s.top}>
          <Text style={s.title}>{alert.title}</Text>
          <Text style={s.time}>{formatTime(alert.created_at)}</Text>
        </View>
        <Text style={s.msg} numberOfLines={full ? undefined : 2}>
          {alert.marketplace ? `${mpName(alert.marketplace)} · ` : ""}
          {alert.message}
        </Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  row: { flexDirection: "row", gap: spacing.md, padding: spacing.md, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, marginBottom: spacing.sm, borderWidth: 1, borderColor: c.border },
  top: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  title: { color: c.onSurface, fontFamily: fonts.text, fontSize: 14, fontWeight: "600" },
  time: { color: c.muted, fontFamily: fonts.text, fontSize: 11 },
  msg: { color: c.onSurfaceTertiary, fontFamily: fonts.text, fontSize: 13, marginTop: 2, lineHeight: 18 },
}));
