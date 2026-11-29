import type {
  ThemePalette,
  ThemePaletteColors,
  ThemePaletteMode,
} from "../../context/ThemeContext"

interface PaletteFamily {
  id: string
  name: string
  primary: string
  primaryDark: string
  accent: string
  rgb: string
}

const paletteFamilies: PaletteFamily[] = [
  {
    id: "aurora",
    name: "Aurora",
    primary: "#6D5CE8",
    primaryDark: "#5544C7",
    accent: "#26B8A5",
    rgb: "109, 92, 232",
  },
  {
    id: "ocean",
    name: "Ocean",
    primary: "#268BCB",
    primaryDark: "#176DA8",
    accent: "#36B9B0",
    rgb: "38, 139, 203",
  },
  {
    id: "forest",
    name: "Forest",
    primary: "#27966B",
    primaryDark: "#18744F",
    accent: "#A3C96B",
    rgb: "39, 150, 107",
  },
  {
    id: "sunset",
    name: "Sunset",
    primary: "#E07855",
    primaryDark: "#C45B3D",
    accent: "#E7AD55",
    rgb: "224, 120, 85",
  },
  {
    id: "minimal",
    name: "Minimal",
    primary: "#596579",
    primaryDark: "#414D60",
    accent: "#8996A8",
    rgb: "89, 101, 121",
  },
]

function createPalette(
  family: PaletteFamily,
  mode: ThemePaletteMode,
): ThemePalette {
  const isDark = mode === "dark"

  const colors: ThemePaletteColors = {
    primary: isDark ? "#A5A0FF" : family.primary,
    primaryDark: isDark ? "#8982F0" : family.primaryDark,
    accent: family.accent,

    text: isDark ? "#E8ECF5" : "#202939",
    muted: isDark ? "#9AA7BC" : "#718096",
    border: isDark ? "#344056" : "#E3E8F0",

    surface: isDark ? "#1D273A" : "#FFFFFF",
    background: isDark ? "#111827" : "#F5F7FB",
    surfaceElevated: isDark ? "#26334A" : "#FFFFFF",
    surfaceMuted: isDark ? "#222F44" : "#EEF1F7",

    textSecondary: isDark ? "#B8C3D6" : "#64748B",
    danger: isDark ? "#FF858D" : "#C03945",

    sidebarBg: isDark ? "#0B1220" : "#172033",
    sidebarText: "#DCE3F2",

    shadowSoft: isDark
      ? "0 8px 24px rgba(0, 0, 0, 0.22)"
      : "0 8px 24px rgba(25, 35, 60, 0.06)",

    focusRing: `rgba(${family.rgb}, 0.24)`,
  }

  return {
    id: `${family.id}-${mode}`,
    name: `${family.name} ${mode === "dark" ? "Dark" : "Light"}`,
    mode,
    source: "curated",
    colors,
  }
}

export const CURATED_PALETTES: ThemePalette[] =
  paletteFamilies.flatMap((family) => [
    createPalette(family, "light"),
    createPalette(family, "dark"),
  ])

export function getCuratedPalette(
  id: string,
): ThemePalette | undefined {
  return CURATED_PALETTES.find((palette) => palette.id === id)
}
