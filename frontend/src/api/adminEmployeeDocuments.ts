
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

  const apiBase = (
    import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
  ).replace(/\/+$/, "")

  const response = await fetch(
    `${apiBase}${BASE_URL}/${encodeURIComponent(document.id)}/download`,
    {
      method: "GET",
      headers: token
        ? { Authorization: `Bearer ${token}` }
        : {},
    },
  )

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("You are not authorized to download this document.")
    }

    if (response.status === 404) {
      throw new Error("The original document could not be found.")
    }

    throw new Error("Unable to download the document. Please try again.")
  }

  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)

  try {
    const link = window.document.createElement("a")

    link.href = objectUrl
    link.download = document.original_filename

    window.document.body.appendChild(link)
    link.click()
    link.remove()
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
  }
}
