import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Switch, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, formatTime } from "@/src/api";
import { CredentialsSheet, CredProvider } from "@/src/components/credentials-sheet";
import { useToast } from "@/src/components/toast";
import { Button, ErrorState, MarketBadge, SectionTitle } from "@/src/components/ui";
import { usesNativeTabs } from "@/src/navigation";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type S = {
  telegram_enabled: boolean; telegram_chat_id: string; whatsapp_enabled: boolean; whatsapp_to: string;
  default_threshold: number; daily_summary_hour: number; sync_interval_minutes: number;
  alert_low_stock: boolean; alert_out_of_stock: boolean; alert_price_change: boolean; alert_new_order: boolean; alert_daily_summary: boolean; auto_stock_sync: boolean;
  commission_rates: Record<string, number>; cargo_fees: Record<string, number>;
  last_sync_at: string | null; telegram_configured: boolean; whatsapp_configured: boolean;
  marketplaces: { id: string; name: string; configured: boolean; last_ok?: string; error?: string | null; count?: number }[];
};

const TOGGLES: { key: keyof S; label: string }[] = [
  { key: "alert_low_stock", label: "Düşük stok uyarısı" },
  { key: "alert_out_of_stock", label: "Stok bitti uyarısı" },
  { key: "alert_price_change", label: "Fiyat değişimi uyarısı" },
  { key: "alert_new_order", label: "Yeni sipariş bildirimi" },
  { key: "alert_daily_summary", label: "Günlük özet raporu" },
  { key: "auto_stock_sync", label: "Otomatik stok eşitleme (barkod)" },
];

export default function SettingsScreen() {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["settings"], queryFn: () => api<S>("/settings") });
  const [form, setForm] = useState<S | null>(null);
  const creds = useQuery({ queryKey: ["credentials"], queryFn: () => api<CredProvider[]>("/credentials") });
  const [credOpen, setCredOpen] = useState<string | null>(null);
  const credProvider = creds.data?.find((p) => p.id === credOpen) ?? null;
  const [nums, setNums] = useState({ th: "", hour: "", interval: "" });
  const [fees, setFees] = useState<Record<string, { rate: string; cargo: string }>>({});

  useEffect(() => {
    if (q.data) {
      setForm(q.data);
      setFees(Object.fromEntries(["trendyol", "hepsiburada", "n11"].map((m) => [m, {
        rate: String(q.data.commission_rates?.[m] ?? 0).replace(".", ","), cargo: String(q.data.cargo_fees?.[m] ?? 0).replace(".", ","),
      }])));
      setNums({ th: String(q.data.default_threshold), hour: String(q.data.daily_summary_hour), interval: String(q.data.sync_interval_minutes) });
    }
  }, [q.data]);

  const save = useMutation({
    mutationFn: () => {
      const f = form!;
      return api<S>("/settings", {
        method: "PUT",
        body: {
          telegram_enabled: f.telegram_enabled, telegram_chat_id: f.telegram_chat_id.trim(),
          whatsapp_enabled: f.whatsapp_enabled, whatsapp_to: f.whatsapp_to.trim(),
          default_threshold: Number(nums.th || 0), daily_summary_hour: Math.min(23, Number(nums.hour || 0)),
          sync_interval_minutes: Math.max(5, Number(nums.interval || 15)),
          alert_low_stock: f.alert_low_stock, alert_out_of_stock: f.alert_out_of_stock, alert_price_change: f.alert_price_change,
          alert_new_order: f.alert_new_order, alert_daily_summary: f.alert_daily_summary, auto_stock_sync: f.auto_stock_sync,
          commission_rates: Object.fromEntries(Object.entries(fees).map(([m, v]) => [m, Number(v.rate.replace(",", ".")) || 0])),
          cargo_fees: Object.fromEntries(Object.entries(fees).map(([m, v]) => [m, Number(v.cargo.replace(",", ".")) || 0])),
        },
      });
    },
    onSuccess: (d) => { qc.setQueryData(["settings"], d); qc.invalidateQueries({ queryKey: ["orders"] }); toast("Ayarlar kaydedildi"); },
    onError: (e: Error) => toast(e.message, "error"),
  });
  const test = useMutation({
    mutationFn: async (channel: "telegram" | "whatsapp") => { await save.mutateAsync(); return api("/notify/test", { method: "POST", body: { channel } }); },
    onSuccess: () => toast("Test mesajı gönderildi"),
    onError: (e: Error) => toast(e.message, "error"),
  });
  const summary = useMutation({
    mutationFn: () => api<Record<string, { ok: boolean; detail: string }>>("/summary/send", { method: "POST" }),
    onSuccess: (r) => {
      const vals = Object.values(r);
      if (!vals.length) toast("Aktif bildirim kanalı yok", "error");
      else if (vals.every((v) => v.ok)) toast("Günlük özet gönderildi");
      else toast(vals.find((v) => !v.ok)!.detail, "error");
    },
    onError: (e: Error) => toast(e.message, "error"),
  });
  const sync = useMutation({
    mutationFn: () => api<{ alerts: number }>("/sync", { method: "POST" }),
    onSuccess: (r) => { qc.invalidateQueries(); toast(`Senkronizasyon tamamlandı · ${r.alerts} uyarı`); },
    onError: (e: Error) => toast(e.message, "error"),
  });

  if (q.isLoading || (!form && !q.isError)) return <View style={s.root}><ActivityIndicator style={{ marginTop: 120 }} color={colors.brand} /></View>;
  if (q.isError || !form) return <View style={[s.root, { paddingTop: insets.top }]}><ErrorState message={(q.error as Error)?.message ?? ""} onRetry={() => q.refetch()} /></View>;

  const set = (k: keyof S, v: any) => setForm({ ...form, [k]: v });
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;

  return (
    <View style={s.root}>
      <View style={[s.header, { paddingTop: insets.top + spacing.sm }]}>
        <Text style={s.title}>Ayarlar</Text>
        <Text style={s.hint}>Son senkron: {formatTime(form.last_sync_at)}</Text>
      </View>
      <KeyboardAwareScrollView bottomOffset={80} contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xl }}>
        <SectionTitle>Pazaryeri bağlantıları</SectionTitle>
        {form.marketplaces.map((m) => (
          <Pressable key={m.id} style={s.card} testID={`settings-mp-${m.id}`} onPress={() => setCredOpen(m.id)}>
            <View style={s.rowCenter}>
              <MarketBadge id={m.id} />
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>{m.name}</Text>
                <Text style={[s.hint, m.error ? { color: colors.error } : null]} numberOfLines={2}>
                  {!m.configured ? "Dokunun ve API bilgilerini girin" : m.error ? m.error : m.last_ok ? `${m.count ?? 0} ürün · ${formatTime(m.last_ok)}` : "Bağlandı, senkron bekleniyor"}
                </Text>
              </View>
              <Text style={s.link}>{m.configured ? "Düzenle" : "Bağlan"}</Text>
              <View style={[s.status, { backgroundColor: !m.configured ? colors.borderStrong : m.error ? colors.error : colors.success }]} />
            </View>
          </Pressable>
        ))}

        <SectionTitle>Telegram bot</SectionTitle>
        <View style={s.card}>
          <ToggleRow label="Telegram bildirimleri" value={form.telegram_enabled} onChange={(v) => set("telegram_enabled", v)} testID="telegram-enabled-switch" />
          <Text style={s.hint}>
            {form.telegram_configured ? "Botunuza /start yazın; Chat ID otomatik kaydedilir. Komutlar: /ozet /kritik /siparisler /stok /senkron" : "Bot token eklenmedi. Aşağıdan girin."}
          </Text>
          <TextInput testID="telegram-chat-id-input" value={form.telegram_chat_id} onChangeText={(t) => set("telegram_chat_id", t)} placeholder="Chat ID (örn. 123456789)" placeholderTextColor={colors.muted} style={s.input} keyboardType="numbers-and-punctuation" />
          <Button testID="telegram-credentials-button" label={form.telegram_configured ? "Bot token'ı değiştir" : "Bot token'ı gir"} icon="key" variant="secondary" onPress={() => setCredOpen("telegram")} />
          <Button testID="telegram-test-button" label="Test mesajı gönder" icon="paper-plane" variant="secondary" loading={test.isPending && test.variables === "telegram"} onPress={() => test.mutate("telegram")} />
        </View>

        <SectionTitle>WhatsApp (Twilio)</SectionTitle>
        <View style={s.card}>
          <ToggleRow label="WhatsApp bildirimleri" value={form.whatsapp_enabled} onChange={(v) => set("whatsapp_enabled", v)} testID="whatsapp-enabled-switch" />
          <Text style={s.hint}>{form.whatsapp_configured ? "Uluslararası formatta numara girin. Sandbox kullanıyorsanız önce join kodunu gönderin." : "Twilio bilgileri eklenmedi. Aşağıdan girin."}</Text>
          <TextInput testID="whatsapp-number-input" value={form.whatsapp_to} onChangeText={(t) => set("whatsapp_to", t)} placeholder="+905xxxxxxxxx" placeholderTextColor={colors.muted} style={s.input} keyboardType="phone-pad" />
          <Button testID="whatsapp-credentials-button" label={form.whatsapp_configured ? "Twilio bilgilerini değiştir" : "Twilio bilgilerini gir"} icon="key" variant="secondary" onPress={() => setCredOpen("twilio")} />
          <Button testID="whatsapp-test-button" label="Test mesajı gönder" icon="logo-whatsapp" variant="secondary" loading={test.isPending && test.variables === "whatsapp"} onPress={() => test.mutate("whatsapp")} />
        </View>

        <SectionTitle>Uyarılar ve stok eşitleme</SectionTitle>
        <Text style={[s.hint, { marginBottom: spacing.sm }]}>Stok eşitleme açıkken bir pazaryerine gelen sipariş, aynı barkodlu ürünün diğer pazaryerlerindeki stoğundan otomatik düşülür.</Text>
        <View style={s.card}>
          {TOGGLES.map((t) => (
            <ToggleRow key={t.key} label={t.label} value={!!form[t.key]} onChange={(v) => set(t.key, v)} testID={`toggle-${t.key}`} />
          ))}
        </View>

        <SectionTitle>Eşik ve zamanlama</SectionTitle>
        <View style={s.card}>
          <NumRow label="Varsayılan düşük stok eşiği" value={nums.th} onChange={(v) => setNums({ ...nums, th: v })} testID="default-threshold-input" />
          <NumRow label="Günlük özet saati (0-23)" value={nums.hour} onChange={(v) => setNums({ ...nums, hour: v })} testID="summary-hour-input" />
          <NumRow label="Senkron aralığı (dakika, min 5)" value={nums.interval} onChange={(v) => setNums({ ...nums, interval: v })} testID="sync-interval-input" />
        </View>
        <SectionTitle>Komisyon ve kargo (sipariş hesabı)</SectionTitle>
        <View style={s.card}>
          <View style={s.toggle}>
            <Text style={[s.hint, { flex: 1 }]}>Pazaryeri</Text>
            <Text style={[s.hint, { width: 72, textAlign: "center" }]}>Komisyon %</Text>
            <Text style={[s.hint, { width: 88, textAlign: "center" }]}>Kargo ₺/sipariş</Text>
          </View>
          {form.marketplaces.map((m) => (
            <View key={m.id} style={s.toggle}>
              <Text style={[s.cardTitle, { flex: 1 }]}>{m.name}</Text>
              <TextInput testID={`commission-input-${m.id}`} value={fees[m.id]?.rate ?? ""} onChangeText={(t) => setFees({ ...fees, [m.id]: { ...fees[m.id], rate: t.replace(/[^0-9,.]/g, "") } })} keyboardType="decimal-pad" style={s.numInput} maxLength={5} />
              <TextInput testID={`cargo-input-${m.id}`} value={fees[m.id]?.cargo ?? ""} onChangeText={(t) => setFees({ ...fees, [m.id]: { ...fees[m.id], cargo: t.replace(/[^0-9,.]/g, "") } })} keyboardType="decimal-pad" style={[s.numInput, { width: 88 }]} maxLength={7} />
            </View>
          ))}
          <Text style={s.hint}>Net kazanç = ciro − komisyon − kargo. İptal/iade siparişler hesaba katılmaz.</Text>
        </View>
        <Button testID="save-settings-button" label="Ayarları kaydet" icon="save" loading={save.isPending && !test.isPending} onPress={() => save.mutate()} style={{ marginTop: spacing.lg }} />
        <Button testID="send-summary-button" label="Günlük özeti şimdi gönder" icon="document-text" variant="secondary" loading={summary.isPending} onPress={() => summary.mutate()} style={{ marginTop: spacing.sm }} />
      </KeyboardAwareScrollView>
      <View style={[s.sticky, { paddingBottom: bottomChrome + spacing.md }]}>
        <Button testID="manual-sync-button" label="Şimdi senkronize et" icon="sync" loading={sync.isPending} onPress={() => sync.mutate()} />
      </View>
      <CredentialsSheet provider={credProvider} onClose={() => setCredOpen(null)} />
    </View>
  );
}

function ToggleRow({ label, value, onChange, testID }: { label: string; value: boolean; onChange: (v: boolean) => void; testID: string }) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <View style={s.toggle}>
      <Text style={s.cardTitle}>{label}</Text>
      <Switch testID={testID} value={value} onValueChange={onChange} trackColor={{ true: colors.brandPrimary, false: colors.borderStrong }} thumbColor={colors.onSurface} />
    </View>
  );
}

function NumRow({ label, value, onChange, testID }: { label: string; value: string; onChange: (v: string) => void; testID: string }) {
  const s = useStyles();
  return (
    <View style={s.toggle}>
      <Text style={[s.cardTitle, { flex: 1 }]}>{label}</Text>
      <TextInput testID={testID} value={value} onChangeText={(t) => onChange(t.replace(/[^0-9]/g, ""))} keyboardType="number-pad" style={s.numInput} maxLength={4} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: c.border },
  title: { color: c.onSurface, fontFamily: fonts.displayBold, fontSize: 32 },
  hint: { color: c.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 17 },
  card: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: c.border, gap: spacing.sm, marginBottom: spacing.sm },
  rowCenter: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  cardTitle: { color: c.onSurface, fontFamily: fonts.text, fontSize: 14 },
  link: { color: c.brand, fontFamily: fonts.text, fontSize: 13 },
  status: { width: 10, height: 10, borderRadius: 5 },
  input: { height: 44, borderRadius: radius.md, backgroundColor: c.surfaceTertiary, color: c.onSurface, paddingHorizontal: spacing.md, fontFamily: fonts.text, fontSize: 14 },
  toggle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44, gap: spacing.md },
  numInput: { width: 72, height: 40, borderRadius: radius.md, backgroundColor: c.surfaceTertiary, color: c.onSurface, textAlign: "center", fontFamily: fonts.displayBold, fontSize: 18 },
  sticky: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.border },
}));
