
export type DocumentAccessLevel = "employee" | "admin"

export interface AdminDocument {
  id: string
  document_id: string
  title: string
  version: string
  access_level: DocumentAccessLevel
  active: boolean
  file_name: string
  document_type: "knowledge" | "policy"
  created_at: string
}

export interface AdminDocumentListResponse {
  documents: AdminDocument[]
  total: number
}

export interface DocumentUpdateRequest {
  active?: boolean
  access_level?: DocumentAccessLevel
}

export interface AuditLog {
  id: string
  user_id: string | null
  action: string
  trace_id: string | null
  details: Record<string, unknown>
  created_at: string
}

export interface AuditLogListResponse {
  audit_logs: AuditLog[]
  total: number
  limit: number
  offset: number
}

export interface AuditLogFilters {
  user_id?: string
  action?: string
  trace_id?: string
  start_date?: string
  end_date?: string
  limit?: number
  offset?: number
}

export interface AdminCreateRequest {
  email: string
  password: string
}

export interface AdminUserResponse {
  id: string
  email: string
  role: "admin"
}
