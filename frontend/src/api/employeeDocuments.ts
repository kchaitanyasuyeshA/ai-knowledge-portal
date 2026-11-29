import { apiRequest } from "./client"
import type {
  EmployeeDocument,
  EmployeeDocumentListResponse,
  EmployeeDocumentChatRequest,
  EmployeeDocumentChatResponse,
} from "../types/employeeDocument"

const BASE_URL = "/api/v1/employee/documents"

export async function uploadEmployeeDocument(
  file: File,
): Promise<EmployeeDocument> {
  const formData = new FormData()
  formData.append("file", file)

  return apiRequest<EmployeeDocument>(BASE_URL, {
    method: "POST",
    body: formData,
  })
}

export async function getEmployeeDocuments(): Promise<EmployeeDocumentListResponse> {
  return apiRequest<EmployeeDocumentListResponse>(BASE_URL)
}

export async function getEmployeeDocument(
  documentId: string,
): Promise<EmployeeDocument> {
  return apiRequest<EmployeeDocument>(
    `${BASE_URL}/${encodeURIComponent(documentId)}`,
  )
}

export async function chatWithEmployeeDocument(
  documentId: string,
  request: EmployeeDocumentChatRequest,
): Promise<EmployeeDocumentChatResponse> {
  return apiRequest<EmployeeDocumentChatResponse>(
    `${BASE_URL}/${encodeURIComponent(documentId)}/chat`,
    {
      method: "POST",
      body: JSON.stringify(request),
    },
  )
}

export async function downloadEmployeeDocument(
  employeeDocument: EmployeeDocument,
): Promise<void> {
  const token = sessionStorage.getItem("access_token")

  const response = await fetch(
    `${import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"}${BASE_URL}/${encodeURIComponent(employeeDocument.id)}/download`,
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
  link.download = employeeDocument.original_filename
  window.document.body.appendChild(link)
  link.click()
  link.remove()

  URL.revokeObjectURL(objectUrl)
}
