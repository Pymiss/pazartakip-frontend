import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Modal, Pressable, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { useToast } from "@/src/components/toast";
import { Button } from "@/src/components/ui";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

export type CredField = { key: string; label: string; secret: boolean; set: boolean; hint: string; source: "app" | "env" | null };
export type CredProvider = { id: string; name: string; configured: boolean; fields: CredField[] };

export function CredentialsSheet({ provider, onClose }: { provider: CredProvider | null; onClose: () => void }) {
  const s = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const toast = useToast();
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => setValues({}), [provider?.id]);

  const done = (msg: string) => {
    qc.invalidateQueries({ queryKey: ["credentials"] });
    qc.invalidateQueries({ queryKey: ["settings"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    toast(msg);
    onClose();
  };
  const save = useMutation({
    mutationFn: () => api(`/credentials/${provider!.id}`, { method: "PUT", body: { values } }),
    onSuccess: () => done("Bilgiler güvenle kaydedildi"),
    onError: (e: Error) => toast(e.message, "error"),
  });
  const remove = useMutation({
    mutationFn: () => api(`/credentials/${provider!.id}`, { method: "DELETE" }),
    onSuccess: () => done("Bağlantı bilgileri silindi"),
    onError: (e: Error) => toast(e.message, "error"),
  });

  const missing = provider?.fields.filter((f) => !f.set && !values[f.key]?.trim()).length ?? 0;
  const hasAppValues = provider?.fields.some((f) => f.source === "app");

  return (
    <Modal visible={!!provider} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        <Pressable style={[s.scrim, { backgroundColor: colors.scrim }]} onPress={onClose} testID="credentials-sheet-backdrop" />
        <View style={[s.sheet, { paddingBottom: insets.bottom + spacing.lg }]} testID="credentials-sheet">
          <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled">
            <View style={s.handle} />
            <Text style={s.title}>{provider?.name} bağlantısı</Text>
            <Text style={s.hint}>Bilgiler sunucuda şifreli saklanır, uygulamada tekrar gösterilmez. Boş bıraktığınız alanlar değişmez.</Text>
            {provider?.fields.map((f) => (
              <View key={f.key} style={{ marginTop: spacing.md }}>
                <Text style={s.label}>{f.label}</Text>
                <TextInput
                  testID={`cred-input-${f.key}`}
                  value={values[f.key] ?? ""}
                  onChangeText={(t) => setValues((v) => ({ ...v, [f.key]: t }))}
                  placeholder={f.set ? `Kayıtlı: ${f.hint}` : "Girin"}
                  placeholderTextColor={colors.muted}
                  secureTextEntry={f.secret}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={s.input}
                />
              </View>
            ))}
            <Button
              testID="cred-save-button"
              label={missing ? `Kaydet (${missing} alan eksik)` : "Kaydet"}
              icon="lock-closed"
              loading={save.isPending}
              disabled={!Object.values(values).some((v) => v.trim())}
              onPress={() => save.mutate()}
              style={{ marginTop: spacing.lg }}
            />
            {hasAppValues && (
              <Button testID="cred-remove-button" label="Bağlantıyı kaldır" icon="trash" variant="secondary" loading={remove.isPending} onPress={() => remove.mutate()} style={{ marginTop: spacing.sm }} />
            )}
          </KeyboardAwareScrollView>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((c) => ({
  scrim: { flex: 1 },
  sheet: { maxHeight: "85%", backgroundColor: c.surfaceSecondary, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, borderTopWidth: 1, borderColor: c.borderStrong },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: c.borderStrong, marginBottom: spacing.md },
  title: { color: c.onSurface, fontFamily: fonts.text, fontSize: 17, fontWeight: "600" },
  hint: { color: c.muted, fontFamily: fonts.text, fontSize: 12, lineHeight: 17, marginTop: spacing.xs },
  label: { color: c.onSurfaceTertiary, fontFamily: fonts.text, fontSize: 13, marginBottom: spacing.xs },
  input: { height: 46, borderRadius: radius.md, backgroundColor: c.surfaceTertiary, color: c.onSurface, paddingHorizontal: spacing.md, fontFamily: fonts.text, fontSize: 14 },
}));
