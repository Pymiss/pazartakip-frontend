import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AlertItem, api } from "@/src/api";
import { AlertRow } from "@/src/components/alert-row";
import { EmptyState, ErrorState } from "@/src/components/ui";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

export default function AlertsScreen() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const q = useQuery({ queryKey: ["alerts"], queryFn: () => api<AlertItem[]>("/alerts") });

  return (
    <View style={s.root}>
      <View style={[s.header, { paddingTop: insets.top + spacing.sm }]}>
        <Text style={s.title}>Uyarı Geçmişi</Text>
        <Pressable testID="close-alerts-button" onPress={() => router.back()} style={s.close} hitSlop={8}>
          <Ionicons name="close" size={22} color={colors.onSurface} />
        </Pressable>
      </View>
      {q.isLoading ? (
        <ActivityIndicator style={{ marginTop: spacing.xxxl }} color={colors.brand} />
      ) : q.isError ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />
      ) : (
        <FlatList
          testID="alerts-list"
          data={q.data}
          keyExtractor={(a) => a.id}
          renderItem={({ item }) => <AlertRow alert={item} full />}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.lg }}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch(); }} tintColor={colors.brand} />}
          ListEmptyComponent={<EmptyState testID="alerts-empty" title="Henüz uyarı yok" />}
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: c.border },
  title: { color: c.onSurface, fontFamily: fonts.displayBold, fontSize: 28 },
  close: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center" },
}));
