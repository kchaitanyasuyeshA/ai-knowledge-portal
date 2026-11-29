
import { apiRequest } from "./client"

import type {
  AdminEmployeeDocument,
  AdminEmployeeDocumentListResponse,
  AdminEmployeeDocumentContent,
} from "../types/adminEmployeeDocument"

const BASE_URL = "/api/v1/admin/employee-documents"

export async function getAdminEmployeeDocuments(
  limit = 50,
  offset = 0,
): Promise<AdminEmployeeDocumentListResponse> {
  return apiRequest<AdminEmployeeDocumentListResponse>(
    `${BASE_URL}?limit=${limit}&offset=${offset}`,
  )
}

export async function getAdminEmployeeDocument(
  documentId: string,
): Promise<AdminEmployeeDocument> {
  return apiRequest<AdminEmployeeDocument>(
    `${BASE_URL}/${encodeURIComponent(documentId)}`,
  )
}

export async function getAdminEmployeeDocumentContent(
  documentId: string,
): Promise<AdminEmployeeDocumentContent> {
  return apiRequest<AdminEmployeeDocumentContent>(
    `${BASE_URL}/${encodeURIComponent(documentId)}/content`,
  )
}

export async function downloadAdminEmployeeDocument(
  document: AdminEmployeeDocument,
): Promise<void> {
  const token = sessionStorage.getItem("access_token")

  const apiBase =
    import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"

  const response = await fetch(
    `${apiBase}${BASE_URL}/${encodeURIComponent(document.id)}/download`,
    {
      headers: token
        ? { Authorization: `Bearer ${token}` }
        : {},
    },
  )

  if (!response.ok) {
    throw new Error(
      response.status === 404
        ? "The original document could not be found."
        : "Unable to download the document. Please try again.",
    )
  }

  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)
  const link = documentElement()

  link.href = objectUrl
  link.download = document.original_filename

  window.document.body.appendChild(link)
  link.click()
  link.remove()

  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

function documentElement(): HTMLAnchorElement {
  return window.document.createElement("a")
}
