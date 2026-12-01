export type PolicyPublicationStatus =
  | "processing"
  | "ready"
  | "published"
  | "failed"

export interface CompanyPolicy {
  id: string
  document_id: string
  title: string
  version: string
  file_name: string
  policy_category: string | null
  publication_status: PolicyPublicationStatus
  access_level: "employee" | "admin"
  active: boolean
  file_size_bytes: number | null
  mime_type: string | null
  uploaded_by: string | null
  published_at: string | null
  processed_at: string | null
  created_at: string
}

export interface CompanyPolicyListResponse {
  policies: CompanyPolicy[]
  total: number
}

export interface CompanyPolicyUpdateRequest {
  active?: boolean
  access_level?: "employee" | "admin"
}

export interface EmployeeCompanyPolicy {
  id: string
  title: string
  version: string
  file_name: string
  policy_category: string | null
  published_at: string
}

export interface EmployeeCompanyPolicyListResponse {
  policies: EmployeeCompanyPolicy[]
  total: number
}
