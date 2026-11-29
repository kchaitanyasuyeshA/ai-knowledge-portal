import { apiRequest } from "./client"

import type {
  AdminDocument,
  AdminDocumentListResponse,
  AdminDocumentChatRequest,
  AdminDocumentChatResponse,
} from "../types/adminDocument"

const BASE_URL = "/api/v1/admin/knowledge-resources"

export async function uploadAdminDocument(
  file: File,
): Promise<AdminDocument> {
  const formData = new FormData()
  formData.append("file", file)

  return apiRequest<AdminDocument>(BASE_URL, {
    method: "POST",
    body: formData,
  })
}

export async function getAdminKnowledgeResources(): Promise<AdminDocumentListResponse> {
  return apiRequest<AdminDocumentListResponse>(BASE_URL)
}

export async function getAdminKnowledgeResource(
  documentId: string,
): Promise<AdminDocument> {
  return apiRequest<AdminDocument>(
    `${BASE_URL}/${encodeURIComponent(documentId)}`,
  )
}

export async function chatWithAdminDocument(
  documentId: string,
  request: AdminDocumentChatRequest,
): Promise<AdminDocumentChatResponse> {
  return apiRequest<AdminDocumentChatResponse>(
    `${BASE_URL}/${encodeURIComponent(documentId)}/chat`,
    {
      method: "POST",
      body: JSON.stringify(request),
    },
  )
}

export async function downloadAdminDocument(
  adminDocument: AdminDocument,
): Promise<void> {
  const token = sessionStorage.getItem("access_token")

  const response = await fetch(
    `${import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"}${BASE_URL}/${encodeURIComponent(adminDocument.id)}/download`,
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
  const link = document.createElement("a")

  link.href = objectUrl
  link.download = adminDocument.original_filename

  window.document.body.appendChild(link)
  link.click()
  link.remove()

  URL.revokeObjectURL(objectUrl)
}
