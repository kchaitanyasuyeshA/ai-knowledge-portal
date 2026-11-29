import { useState } from "react"
import { Palette, SlidersHorizontal } from "lucide-react"

import {
  useTheme,
  type Theme,
} from "../context/ThemeContext"

import ThemeStudio from "./ThemeStudio"

const themeOptions: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "midnight", label: "Dark" },
]

export default function ThemeSelector() {
  const {
    theme,
    setTheme,
    customPalette,
  } = useTheme()

  const [studioOpen, setStudioOpen] = useState(false)

  return (
    <>
      <div className="theme-selector">
        <label
          className="theme-selector-label"
          htmlFor="knowledgehub-theme-select"
        >
          <Palette size={18} />
          <span>Appearance</span>
        </label>

        <select
          id="knowledgehub-theme-select"
          value={theme === "light" ? "light" : "midnight"}
          onChange={(event) => setTheme(event.target.value as Theme)}
          aria-label="Choose appearance theme"
        >
          {themeOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        {customPalette && (
          <span
            className="theme-selector-custom-name"
            title={`Active custom palette: ${customPalette.name}`}
          >
            {customPalette.name}
          </span>
        )}

        <button
          type="button"
          className="theme-selector-customize"
          onClick={() => setStudioOpen(true)}
          aria-label="Open Theme Studio"
          title="Customize your workspace appearance"
        >
          <SlidersHorizontal size={15} />
          <span>Customize</span>
        </button>
      </div>

      {studioOpen && (
        <ThemeStudio onClose={() => setStudioOpen(false)} />
      )}
    </>
  )
}
