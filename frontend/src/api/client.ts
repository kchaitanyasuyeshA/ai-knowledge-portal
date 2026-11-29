
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"

const REQUEST_TIMEOUT_MS = 120_000

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  onResponseStatus?: (status: number) => void,
): Promise<T> {
  const headers = new Headers(options.headers)

  // Let the browser set the multipart boundary for FormData.
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json")
  }

  const token = sessionStorage.getItem("access_token")

  if (token) {
    headers.set("Authorization", `Bearer ${token}`)
  }

  let response: Response
  const controller = new AbortController()

  const timeoutId = window.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS,
  )

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError(
        "The request timed out. Please try again.",
        0,
      )
    }

    throw new ApiError(
      "Unable to connect to the server. Please try again.",
      0,
    )
  } finally {
    window.clearTimeout(timeoutId)
  }

  onResponseStatus?.(response.status)

  if (!response.ok) {
    if (
      response.status === 401 &&
      window.location.pathname !== "/login" &&
      window.location.pathname !== "/register"
    ) {
      sessionStorage.removeItem("access_token")
      sessionStorage.removeItem("current_user")
      window.location.assign("/login")
    }

    let message = "Something went wrong. Please try again."

    try {
      const errorData: unknown = await response.json()

      if (
        typeof errorData === "object" &&
        errorData !== null &&
        "detail" in errorData
      ) {
        const detail = errorData.detail

        if (typeof detail === "string") {
          message = detail
        } else if (Array.isArray(detail)) {
          message = detail
            .map((item) =>
              typeof item === "object" &&
              item !== null &&
              "msg" in item
                ? String(item.msg)
                : "Invalid input",
            )
            .join(", ")
        }
      }
    } catch {
      // Keep the default error message.
    }

    throw new ApiError(message, response.status)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}
