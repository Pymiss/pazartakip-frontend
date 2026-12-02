// Design tokens for PazarTakip: dark-first utility theme (design_guidelines.json).
import { useMemo } from "react";
import { Appearance, StyleSheet } from "react-native";

export type ColorScheme = "light" | "dark";

const dark = {
  surface: "#121214",
  onSurface: "#F3F4F6",
  surfaceSecondary: "#1C1C1F",
  onSurfaceSecondary: "#E5E7EB",
  surfaceTertiary: "#27272A",
  onSurfaceTertiary: "#D1D5DB",
  surfaceInverse: "#FAFAFA",
  onSurfaceInverse: "#121214",
  muted: "#9CA3AF",

  brand: "#F59E0B",
  onBrand: "#121214",
  brandPrimary: "#D97706",
  onBrandPrimary: "#FFFFFF",
  brandSecondary: "#B45309",
  onBrandSecondary: "#FFFFFF",
  brandTertiary: "#451A03",
  onBrandTertiary: "#FDE68A",

  success: "#10B981",
  onSuccess: "#022C22",
  warning: "#F59E0B",
  onWarning: "#451A03",
  error: "#EF4444",
  onError: "#450A0A",
  info: "#6B7280",
  onInfo: "#F9FAFB",

  border: "#27272A",
  borderStrong: "#3F3F46",
  divider: "#27272A",
  scrim: "rgba(0,0,0,0.6)",
};

export type ThemeColors = typeof dark;

export const colors = dark;
export const defaultScheme = "dark" satisfies ColorScheme;
export const themes: { light: ThemeColors; dark?: ThemeColors } = { light: dark, dark };

export const fonts = {
  display: "BarlowCondensed-Medium",
  displayBold: "BarlowCondensed-SemiBold",
  text: "DMSans",
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const radius = { sm: 4, md: 8, lg: 12, pill: 999 };

export function setColorScheme(scheme: ColorScheme | null) {
  Appearance.setColorScheme?.(scheme ?? "unspecified");
}
setColorScheme?.("dark");

export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  return { scheme: "dark", colors: dark };
}

export function makeStyles<T extends StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>>(
  factory: (colors: ThemeColors) => T & StyleSheet.NamedStyles<any>,
): () => T {
  return function useStyles(): T {
    const { colors: c } = useTheme();
    return useMemo(() => StyleSheet.create(factory(c)), [c]);
  };
}
