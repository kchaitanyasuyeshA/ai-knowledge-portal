import { apiRequest } from "./client"

export type ColormindModel = "default" | "ui"

export interface ColormindColor {
  rgb: [number, number, number]
  hex: string
}

export interface ThemeGenerateResponse {
  model: ColormindModel
  colors: ColormindColor[]
}

const THEME_GENERATE_ENDPOINT = "/api/v1/theme/generate"

export async function generateColormindPalette(
  model: ColormindModel = "ui",
): Promise<ThemeGenerateResponse> {
  return apiRequest<ThemeGenerateResponse>(
    THEME_GENERATE_ENDPOINT,
    {
      method: "POST",
      body: JSON.stringify({ model }),
    },
  )
}
