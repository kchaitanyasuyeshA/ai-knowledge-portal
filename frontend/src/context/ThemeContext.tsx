import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"

export type Theme = "light" | "midnight" | "forest" | "warm"

export type ThemePaletteMode = "light" | "dark"

export interface ThemePaletteColors {
  primary: string
  primaryDark: string
  accent: string
  text: string
  muted: string
  border: string
  surface: string
  background: string
  danger: string
  surfaceElevated: string
  surfaceMuted: string
  textSecondary: string
  sidebarBg: string
  sidebarText: string
  shadowSoft: string
  focusRing: string
}

export interface ThemePalette {
  id: string
  name: string
  mode: ThemePaletteMode
  source: "curated" | "getcolors" | "colormind"
  colors: ThemePaletteColors
}

interface ThemeContextType {
  theme: Theme
  setTheme: (theme: Theme) => void
  customPalette: ThemePalette | null
  applyCustomPalette: (palette: ThemePalette) => void
  clearCustomPalette: () => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

const VALID_THEMES: Theme[] = [
  "light",
  "midnight",
  "forest",
  "warm",
]

const CUSTOM_THEME_STORAGE_KEY = "knowledgehub-theme-studio"

const CSS_VARIABLES: Record<keyof ThemePaletteColors, string> = {
  primary: "--primary",
  primaryDark: "--primary-dark",
  accent: "--accent",
  text: "--text",
  muted: "--muted",
  border: "--border",
  surface: "--surface",
  background: "--background",
  danger: "--danger",
  surfaceElevated: "--surface-elevated",
  surfaceMuted: "--surface-muted",
  textSecondary: "--text-secondary",
  sidebarBg: "--sidebar-bg",
  sidebarText: "--sidebar-text",
  shadowSoft: "--shadow-soft",
  focusRing: "--focus-ring",
}

const HEX_COLOR_KEYS: (keyof ThemePaletteColors)[] = [
  "primary",
  "primaryDark",
  "accent",
  "text",
  "muted",
  "border",
  "surface",
  "background",
  "danger",
  "surfaceElevated",
  "surfaceMuted",
  "textSecondary",
  "sidebarBg",
  "sidebarText",
]

function getInitialTheme(): Theme {
  try {
    const storedTheme = localStorage.getItem("knowledgehub-theme")

    if (storedTheme && VALID_THEMES.includes(storedTheme as Theme)) {
      return storedTheme as Theme
    }
  } catch {
    // Use the default theme if browser storage is unavailable.
  }

  return "light"
}

function isThemePalette(value: unknown): value is ThemePalette {
  if (!value || typeof value !== "object") {
    return false
  }

  const palette = value as Partial<ThemePalette>
  const colors = palette.colors

  if (
    typeof palette.id !== "string" ||
    typeof palette.name !== "string" ||
    (palette.mode !== "light" && palette.mode !== "dark") ||
    (palette.source !== "curated" && palette.source !== "getcolors" && palette.source !== "colormind") ||
    !colors ||
    typeof colors !== "object"
  ) {
    return false
  }

  const colorValues = colors as Partial<ThemePaletteColors>

  const validHexColors = HEX_COLOR_KEYS.every((key) =>
    /^#[0-9a-fA-F]{6}$/.test(colorValues[key] ?? ""),
  )

  const validEffects =
    typeof colorValues.shadowSoft === "string" &&
    colorValues.shadowSoft.length <= 100 &&
    /^[\w\s.,%()#-]+$/.test(colorValues.shadowSoft) &&
    typeof colorValues.focusRing === "string" &&
    /^rgba?\([\d\s.,%]+\)$/.test(colorValues.focusRing)

  return validHexColors && validEffects
}

function getInitialCustomPalette(): ThemePalette | null {
  try {
    const storedPalette = localStorage.getItem(CUSTOM_THEME_STORAGE_KEY)

    if (!storedPalette) {
      return null
    }

    const parsed: unknown = JSON.parse(storedPalette)

    return isThemePalette(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(getInitialTheme)
  const [customPalette, setCustomPalette] =
    useState<ThemePalette | null>(getInitialCustomPalette)

  const setTheme = useCallback((nextTheme: Theme) => {
    setThemeState(nextTheme)
    setCustomPalette(null)
  }, [])

  const applyCustomPalette = useCallback((palette: ThemePalette) => {
    if (!isThemePalette(palette)) {
      console.error("Invalid KnowledgeHub theme palette.")
      return
    }

    setThemeState(palette.mode === "dark" ? "midnight" : "light")
    setCustomPalette(palette)
  }, [])

  const clearCustomPalette = useCallback(() => {
    setCustomPalette(null)
  }, [])

  useEffect(() => {
    const root = document.documentElement

    const activeTheme = customPalette
      ? customPalette.mode === "dark"
        ? "midnight"
        : "light"
      : theme

    root.setAttribute("data-theme", activeTheme)

    Object.values(CSS_VARIABLES).forEach((variable) => {
      root.style.removeProperty(variable)
    })

    if (customPalette) {
      Object.entries(CSS_VARIABLES).forEach(([key, variable]) => {
        const value =
          customPalette.colors[key as keyof ThemePaletteColors]

        root.style.setProperty(variable, value)
      })
    }

    try {
      localStorage.setItem("knowledgehub-theme", theme)

      if (customPalette) {
        localStorage.setItem(
          CUSTOM_THEME_STORAGE_KEY,
          JSON.stringify(customPalette),
        )
      } else {
        localStorage.removeItem(CUSTOM_THEME_STORAGE_KEY)
      }
    } catch {
      // The theme still works for the current session.
    }
  }, [theme, customPalette])

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        customPalette,
        applyCustomPalette,
        clearCustomPalette,
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext)

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider")
  }

  return context
}
