import { useState } from "react"
import {
  Check,
  LoaderCircle,
  Moon,
  Palette,
  Sun,
  X,
} from "lucide-react"

import {
  useTheme,
  type ThemePalette,
  type ThemePaletteMode,
} from "../context/ThemeContext"

import { generateColormindPalette } from "../api/theme"
import { createColormindThemePalette } from "../utils/theme/colormindPaletteService"
import {
  checkThemeContrast,
  type ThemeContrastReport,
} from "../utils/theme/contrastService"

interface ThemeStudioProps {
  onClose: () => void
}

export default function ThemeStudio({ onClose }: ThemeStudioProps) {
  const { applyCustomPalette, customPalette } = useTheme()

  const [selectedPalette, setSelectedPalette] =
    useState<ThemePalette | null>(customPalette)

  const [mode, setMode] = useState<ThemePaletteMode>(
    customPalette?.mode ?? "light",
  )

  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState("")
  const [contrastReport, setContrastReport] =
    useState<ThemeContrastReport | null>(null)

  function changeMode(nextMode: ThemePaletteMode) {
    if (mode === nextMode) return

    setMode(nextMode)
    setSelectedPalette(null)
    setContrastReport(null)
    setError("")
  }

  async function generatePalette() {
    setLoading(true)
    setError("")
    setSelectedPalette(null)
    setContrastReport(null)

    try {
      const response = await generateColormindPalette("ui")
      const palette = createColormindThemePalette(response.colors, mode)
      setSelectedPalette(palette)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate the palette.",
      )
    } finally {
      setLoading(false)
    }
  }

  async function previewPalette() {
    if (!selectedPalette) return

    setChecking(true)
    setError("")
    setContrastReport(null)

    try {
      const report = await checkThemeContrast(selectedPalette)
      setContrastReport(report)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to check colour contrast.",
      )
    } finally {
      setChecking(false)
    }
  }

  function applyPalette() {
    if (!selectedPalette || !contrastReport?.isAccessible) return

    applyCustomPalette(selectedPalette)
    onClose()
  }

  const canApply = Boolean(
    selectedPalette && contrastReport?.isAccessible && !checking,
  )

  return (
    <div
      className="theme-studio-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="theme-studio"
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-studio-title"
      >
        <header className="theme-studio-header">
          <div className="theme-studio-heading">
            <span className="theme-studio-heading-icon">
              <Palette size={20} />
            </span>

            <div>
              <h2 id="theme-studio-title">Theme Studio</h2>
              <p>Personalize your KnowledgeHub workspace</p>
            </div>
          </div>

          <button
            type="button"
            className="theme-studio-close"
            onClick={onClose}
            aria-label="Close Theme Studio"
          >
            <X size={19} />
          </button>
        </header>

        <div className="theme-studio-body">
          <section className="theme-studio-section">
            <div className="theme-studio-section-heading">
              <div>
                <h3>Choose your appearance</h3>
                <p>Select a mode before generating your colour palette.</p>
              </div>

              <div className="theme-studio-mode">
                <button
                  type="button"
                  className={mode === "light" ? "active" : ""}
                  onClick={() => changeMode("light")}
                  aria-pressed={mode === "light"}
                >
                  <Sun size={15} />
                  Light
                </button>

                <button
                  type="button"
                  className={mode === "dark" ? "active" : ""}
                  onClick={() => changeMode("dark")}
                  aria-pressed={mode === "dark"}
                >
                  <Moon size={15} />
                  Dark
                </button>
              </div>
            </div>
          </section>

          <section className="theme-studio-section">
            <div>
              <h3>Generate a colour palette</h3>
              <p>
                Generate a fresh five-colour palette using Colormind.
                You can generate another palette if you want a different
                combination.
              </p>
            </div>

            <div className="theme-studio-generator">
              <div className="theme-studio-generator-controls">
                <button
                  type="button"
                  onClick={generatePalette}
                  disabled={loading || checking}
                >
                  {loading ? (
                    <LoaderCircle size={16} className="theme-studio-spin" />
                  ) : (
                    <Palette size={16} />
                  )}
                  {loading ? "Generating..." : "Generate with Colormind"}
                </button>
              </div>
            </div>
          </section>

          {selectedPalette && (
            <section className="theme-studio-section">
              <div>
                <h3>Live preview</h3>
                <p>Preview your generated workspace colours before applying.</p>
              </div>

              <div
                className="theme-studio-preview"
                style={{
                  background: selectedPalette.colors.background,
                  color: selectedPalette.colors.text,
                  borderColor: selectedPalette.colors.border,
                }}
              >
                <div
                  className="theme-preview-sidebar"
                  style={{
                    background: selectedPalette.colors.sidebarBg,
                    color: selectedPalette.colors.sidebarText,
                  }}
                >
                  <span
                    className="theme-preview-brand"
                    style={{ color: selectedPalette.colors.sidebarText }}
                  >
                    KnowledgeHub
                  </span>

                  <span
                    className="theme-preview-nav active"
                    style={{
                      background: selectedPalette.colors.primary,
                      color: "#FFFFFF",
                    }}
                  >
                    Dashboard
                  </span>

                  <span style={{ color: selectedPalette.colors.sidebarText }}>
                    Knowledge Assistant
                  </span>

                  <span style={{ color: selectedPalette.colors.sidebarText }}>
                    My Resources
                  </span>
                </div>

                <div className="theme-preview-content">
                  <span className="theme-preview-eyebrow">
                    WORKSPACE OVERVIEW
                  </span>

                  <strong>Welcome back!</strong>

                  <div
                    className="theme-preview-card"
                    style={{
                      background: selectedPalette.colors.surface,
                      borderColor: selectedPalette.colors.border,
                    }}
                  >
                    <span>Knowledge activity</span>
                    <strong style={{ color: selectedPalette.colors.primary }}>
                      24 documents
                    </strong>

                    <span
                      className="theme-preview-accent"
                      style={{
                        background: selectedPalette.colors.accent,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="theme-studio-preview-actions">
                <button
                  type="button"
                  className="theme-studio-secondary-button"
                  onClick={previewPalette}
                  disabled={checking || loading}
                >
                  {checking ? (
                    <LoaderCircle
                      size={15}
                      className="theme-studio-spin"
                    />
                  ) : null}
                  {checking ? "Checking..." : "Check contrast"}
                </button>
              </div>

              {contrastReport && (
                <div className="theme-contrast-results">
                  <div className="theme-contrast-summary">
                    <strong>Contrast results</strong>
                    <span
                      className={
                        contrastReport.isAccessible
                          ? "pass"
                          : "warning"
                      }
                    >
                      {contrastReport.isAccessible
                        ? "All checks passed"
                        : "Some checks need attention"}
                    </span>
                  </div>

                  {contrastReport.checks.map((check) => (
                    <div
                      className="theme-contrast-row"
                      key={check.label}
                    >
                      <span>{check.label}</span>
                      <strong>{check.ratio.toFixed(2)}:1</strong>
                      <span className={check.passesAA ? "pass" : "warning"}>
                        {check.passesAA ? "AA pass" : "AA fail"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {error && (
            <p className="theme-studio-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <footer className="theme-studio-footer">
          <span>
            {!selectedPalette
              ? "Generate a palette to continue"
              : !contrastReport
                ? `Generated: ${selectedPalette.name} — check contrast before applying`
                : contrastReport.isAccessible
                  ? `Ready to apply: ${selectedPalette.name}`
                  : "This palette did not pass contrast checks. Generate another palette."}
          </span>

          <div>
            <button
              type="button"
              className="theme-studio-cancel"
              onClick={onClose}
            >
              Cancel
            </button>

            <button
              type="button"
              className="theme-studio-apply"
              onClick={applyPalette}
              disabled={!canApply}
            >
              <Check size={16} />
              Apply theme
            </button>
          </div>
        </footer>
      </section>
    </div>
  )
}
