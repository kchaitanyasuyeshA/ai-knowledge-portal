import type { ThemePalette, ThemePaletteMode } from "../../context/ThemeContext"
import type { ColormindColor } from "../../api/theme"

type RGB = [number, number, number]

function hexToRgb(hex: string): RGB {
  const value = hex.replace("#", "")

  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ]
}

function rgbToHex([red, green, blue]: RGB): string {
  return (
    "#" +
    [red, green, blue]
      .map((value) =>
        Math.round(value).toString(16).padStart(2, "0"),
      )
      .join("")
  )
}

function mixColors(colorA: string, colorB: string, amount: number): string {
  const a = hexToRgb(colorA)
  const b = hexToRgb(colorB)

  return rgbToHex([
    a[0] + (b[0] - a[0]) * amount,
    a[1] + (b[1] - a[1]) * amount,
    a[2] + (b[2] - a[2]) * amount,
  ])
}

function linearize(value: number): number {
  const channel = value / 255

  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4
}

function luminance(hex: string): number {
  const [red, green, blue] = hexToRgb(hex)

  return (
    0.2126 * linearize(red) +
    0.7152 * linearize(green) +
    0.0722 * linearize(blue)
  )
}

function contrastRatio(colorA: string, colorB: string): number {
  const first = luminance(colorA)
  const second = luminance(colorB)
  const lighter = Math.max(first, second)
  const darker = Math.min(first, second)

  return (lighter + 0.05) / (darker + 0.05)
}

function ensureContrast(
  foreground: string,
  background: string,
  minimumRatio: number,
): string {
  if (contrastRatio(foreground, background) >= minimumRatio) {
    return foreground
  }

  const target = contrastRatio("#000000", background) >
    contrastRatio("#ffffff", background)
    ? "#000000"
    : "#ffffff"

  let low = 0
  let high = 1

  for (let index = 0; index < 24; index += 1) {
    const middle = (low + high) / 2
    const candidate = mixColors(foreground, target, middle)

    if (contrastRatio(candidate, background) >= minimumRatio) {
      high = middle
    } else {
      low = middle
    }
  }

  return mixColors(foreground, target, high)
}

export function createColormindThemePalette(
  generatedColors: ColormindColor[],
  mode: ThemePaletteMode,
): ThemePalette {
  if (
    generatedColors.length !== 5 ||
    generatedColors.some(
      (color) =>
        !/^#[0-9a-fA-F]{6}$/.test(color.hex) ||
        color.rgb.length !== 3 ||
        color.rgb.some(
          (channel) =>
            !Number.isInteger(channel) ||
            channel < 0 ||
            channel > 255,
        ),
    )
  ) {
    throw new Error("Colormind must return exactly five valid colours.")
  }

  const [primaryColor, accentColor, surfaceTint, borderTint, backgroundTint] =
    generatedColors.map((color) => color.hex)

  const isDark = mode === "dark"

  const background = isDark
    ? mixColors("#0b1020", backgroundTint, 0.12)
    : mixColors("#ffffff", backgroundTint, 0.055)

  const surface = isDark
    ? mixColors("#111827", surfaceTint, 0.12)
    : "#ffffff"

  const surfaceElevated = isDark
    ? mixColors(surface, "#273449", 0.65)
    : "#ffffff"

  const surfaceMuted = isDark
    ? mixColors(surface, surfaceTint, 0.18)
    : mixColors("#f8fafc", surfaceTint, 0.12)

  const text = isDark ? "#f1f5f9" : "#172033"
  const textSecondary = isDark ? "#cbd5e1" : "#475569"

  const primary = ensureContrast(
    primaryColor,
    surface,
    3,
  )

  const accent = ensureContrast(
    accentColor,
    surface,
    3,
  )

  const primaryDark = isDark
    ? mixColors(primary, "#000000", 0.25)
    : mixColors(primary, "#000000", 0.18)

  const sidebarBg = isDark ? "#172033" : "#f8faff"
  const sidebarText = isDark ? "#f1f5ff" : "#334155"

  const primaryRgb = hexToRgb(primary)

  const palette: ThemePalette = {
    id: `colormind-${generatedColors.map((color) => color.hex.slice(1)).join("-")}-${mode}`,
    name: "Colormind palette",
    mode,
    source: "colormind",
    colors: {
      primary,
      primaryDark,
      accent,
      text,
      muted: isDark ? "#94a3b8" : "#64748b",
      border: isDark
        ? mixColors("#334155", borderTint, 0.2)
        : mixColors("#e2e8f0", borderTint, 0.2),
      surface,
      background,
      danger: "#dc2626",
      surfaceElevated,
      surfaceMuted,
      textSecondary,
      sidebarBg,
      sidebarText,
      shadowSoft: isDark
        ? "0 8px 24px rgba(0, 0, 0, 0.25)"
        : "0 8px 24px rgba(15, 23, 42, 0.08)",
      focusRing: `rgba(${primaryRgb[0]}, ${primaryRgb[1]}, ${primaryRgb[2]}, 0.35)`,
    },
  }

  return palette
}
