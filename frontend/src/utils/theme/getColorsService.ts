import type {
  ThemePalette,
  ThemePaletteColors,
  ThemePaletteMode,
} from "../../context/ThemeContext"

interface GetColorsResponse {
  mode: string
  baseColor: string
  colors: Array<{
    hex: string
    name?: string
    oklch?: string
  }>
}

const API_BASE_URL = "https://getcolors.so/api/v1"

function isValidHex(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value)
}

function hexToRgb(hex: string): string {
  const normalized = hex.replace("#", "")

  const red = parseInt(normalized.slice(0, 2), 16)
  const green = parseInt(normalized.slice(2, 4), 16)
  const blue = parseInt(normalized.slice(4, 6), 16)

  return `${red}, ${green}, ${blue}`
}

function createThemeColors(
  baseColor: string,
  swatches: string[],
  mode: ThemePaletteMode,
): ThemePaletteColors {
  const isDark = mode === "dark"

  const accent = swatches[0] ?? baseColor
  const secondary = swatches[1] ?? baseColor
  const darkAccent = swatches[2] ?? secondary

  const primary = isDark ? darkAccent : baseColor
  const primaryDark = isDark ? secondary : secondary

  return {
    primary,
    primaryDark,
    accent,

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

    focusRing: `rgba(${hexToRgb(primary)}, 0.24)`,
  }
}

export async function generateGetColorsPalette(
  seed: string,
  mode: ThemePaletteMode,
): Promise<ThemePalette> {
  const normalizedSeed = seed.trim().replace("#", "")

  if (!/^[0-9a-fA-F]{6}$/.test(normalizedSeed)) {
    throw new Error("Enter a valid six-digit HEX colour.")
  }

  const params = new URLSearchParams({
    seed: normalizedSeed,
    mode: "analogous",
    count: "5",
  })

  const response = await fetch(
    `${API_BASE_URL}/palette?${params.toString()}`,
  )

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error(
        "Palette generation limit reached. Please try again shortly.",
      )
    }

    throw new Error(
      `Palette generation failed. Server returned ${response.status}.`,
    )
  }

  const data: GetColorsResponse = await response.json()

  if (
    !isValidHex(data.baseColor) ||
    !Array.isArray(data.colors) ||
    data.colors.length < 3
  ) {
    throw new Error("The palette service returned an invalid response.")
  }

  const swatches = data.colors.map((color) => color.hex)

  if (!swatches.every(isValidHex)) {
    throw new Error("The palette service returned invalid colour values.")
  }

  const baseColor = data.baseColor.toUpperCase()
  const validSwatches = swatches.map((color) => color.toUpperCase())

  const colors = createThemeColors(
    baseColor,
    validSwatches,
    mode,
  )

  return {
    id: `getcolors-${normalizedSeed.toLowerCase()}-${mode}`,
    name: `Generated ${baseColor} ${mode === "dark" ? "Dark" : "Light"}`,
    mode,
    source: "getcolors",
    colors,
  }
}
