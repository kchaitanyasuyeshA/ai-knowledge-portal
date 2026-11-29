import { apiRequest } from "./client"

import type {
  AdminDocument,
  AdminDocumentListResponse,
  DocumentUpdateRequest,
  AuditLog,
  AuditLogListResponse,
  AuditLogFilters,
  AdminUserResponse,
  AdminCreateRequest,
} from "../types/admin"

import type {
  AdminTicketListResponse,
  AdminTicketDetail,
  AdminTicketStatus,
  TicketStatusUpdateRequest,
} from "../types/adminTicket"

const ADMIN_ENDPOINT = "/api/v1/admin"

// ============================================================
// ADMIN DOCUMENTS
// ============================================================

export async function getAdminDocuments(): Promise<AdminDocumentListResponse> {
  return apiRequest<AdminDocumentListResponse>(
    `${ADMIN_ENDPOINT}/documents`,
  )
}

export async function getAdminDocument(
  documentId: string,
): Promise<AdminDocument> {
  return apiRequest<AdminDocument>(
    `${ADMIN_ENDPOINT}/documents/${encodeURIComponent(documentId)}`,
  )
}

export async function updateAdminDocument(
  documentId: string,
  updates: DocumentUpdateRequest,
): Promise<AdminDocument> {
  return apiRequest<AdminDocument>(
    `${ADMIN_ENDPOINT}/documents/${encodeURIComponent(documentId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(updates),
    },
  )
}

export async function deleteAdminDocument(
  documentId: string,
): Promise<{ message: string; document_id: string; title: string; file_name: string }> {
  return apiRequest<{
    message: string
    document_id: string
    title: string
    file_name: string
  }>(
    `${ADMIN_ENDPOINT}/documents/${encodeURIComponent(documentId)}`,
    {
      method: "DELETE",
    },
  )
}


// ============================================================
// ADMIN AUDIT LOGS
// ============================================================

export async function getAdminAuditLogs(
  filters: AuditLogFilters = {},
): Promise<AuditLogListResponse> {
  const params = new URLSearchParams()

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      params.set(key, String(value))
    }
  })

  const query = params.toString()

  return apiRequest<AuditLogListResponse>(
    `${ADMIN_ENDPOINT}/audit-logs${query ? `?${query}` : ""}`,
  )
}

export async function getAdminAuditLog(
  auditLogId: string,
): Promise<AuditLog> {
  return apiRequest<AuditLog>(
    `${ADMIN_ENDPOINT}/audit-logs/${encodeURIComponent(auditLogId)}`,
  )
}

// ============================================================
// ADMIN USER MANAGEMENT
// ============================================================

export async function createAdministrator(
  request: AdminCreateRequest,
): Promise<AdminUserResponse> {
  return apiRequest<AdminUserResponse>(
    `${ADMIN_ENDPOINT}/users`,
    {
      method: "POST",
      body: JSON.stringify(request),
    },
  )
}

// ============================================================
// ADMIN TICKETS
// ============================================================

export async function getAdminTickets(
  filters: {
    status?: AdminTicketStatus
    limit?: number
    offset?: number
  } = {},
): Promise<AdminTicketListResponse> {
  const params = new URLSearchParams()

  if (filters.status) {
    params.set("status", filters.status)
  }

  if (filters.limit !== undefined) {
    params.set("limit", String(filters.limit))
  }

  if (filters.offset !== undefined) {
    params.set("offset", String(filters.offset))
  }

  const query = params.toString()

  return apiRequest<AdminTicketListResponse>(
    `${ADMIN_ENDPOINT}/tickets${query ? `?${query}` : ""}`,
  )
}

export async function getAdminTicket(
  ticketId: string,
): Promise<AdminTicketDetail> {
  return apiRequest<AdminTicketDetail>(
    `${ADMIN_ENDPOINT}/tickets/${encodeURIComponent(ticketId)}`,
  )
}

export async function acknowledgeAdminTicket(
  ticketId: string,
): Promise<AdminTicketDetail> {
  return apiRequest<AdminTicketDetail>(
    `${ADMIN_ENDPOINT}/tickets/${encodeURIComponent(ticketId)}/acknowledge`,
    {
      method: "POST",
    },
  )
}

export async function updateAdminTicketStatus(
  ticketId: string,
  request: TicketStatusUpdateRequest,
): Promise<AdminTicketDetail> {
  return apiRequest<AdminTicketDetail>(
    `${ADMIN_ENDPOINT}/tickets/${encodeURIComponent(ticketId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(request),
    },
  )
}
