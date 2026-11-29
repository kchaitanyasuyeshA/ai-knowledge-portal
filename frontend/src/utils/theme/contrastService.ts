import type { ThemePalette } from "../../context/ThemeContext"

export interface ContrastCheck {
  label: string
  foreground: string
  background: string
  ratio: number
  passesAA: boolean
  passesAAA: boolean
  passesUI: boolean
}

export interface ThemeContrastReport {
  checks: ContrastCheck[]
  allTextPassAA: boolean
  allUIPassAA: boolean
  isAccessible: boolean
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = hex.replace("#", "")

  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    throw new Error(`Invalid HEX colour: ${hex}`)
  }

  return [
    parseInt(normalized.slice(0, 2), 16),
    parseInt(normalized.slice(2, 4), 16),
    parseInt(normalized.slice(4, 6), 16),
  ]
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

function calculateContrastRatio(
  foreground: string,
  background: string,
): number {
  const foregroundLuminance = luminance(foreground)
  const backgroundLuminance = luminance(background)

  const lighter = Math.max(
    foregroundLuminance,
    backgroundLuminance,
  )

  const darker = Math.min(
    foregroundLuminance,
    backgroundLuminance,
  )

  return (lighter + 0.05) / (darker + 0.05)
}

function checkContrast(
  label: string,
  foreground: string,
  background: string,
): ContrastCheck {
  const ratio = calculateContrastRatio(foreground, background)

  return {
    label,
    foreground,
    background,
    ratio,
    passesAA: ratio >= 4.5,
    passesAAA: ratio >= 7,
    passesUI: ratio >= 3,
  }
}

export async function checkThemeContrast(
  palette: ThemePalette,
): Promise<ThemeContrastReport> {
  const colors = palette.colors

  const checks = [
    checkContrast(
      "Workspace text",
      colors.text,
      colors.background,
    ),
    checkContrast(
      "Card text",
      colors.text,
      colors.surface,
    ),
    checkContrast(
      "Sidebar text",
      colors.sidebarText,
      colors.sidebarBg,
    ),
    checkContrast(
      "Primary colour",
      colors.primary,
      colors.surface,
    ),
  ]

  const textChecks = checks.filter(
    (check) => check.label !== "Primary colour",
  )

  const allTextPassAA = textChecks.every(
    (check) => check.passesAA,
  )

  const allUIPassAA = checks.every(
    (check) => check.passesUI,
  )

  return {
    checks,
    allTextPassAA,
    allUIPassAA,
    isAccessible: checks.every((check) => check.passesAA),
  }
}
