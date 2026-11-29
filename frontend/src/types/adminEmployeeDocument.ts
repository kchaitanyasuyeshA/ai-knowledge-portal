
export interface AdminEmployeeDocument {
  id: string
  owner_user_id: string
  owner_email: string
  original_filename: string
  content_type: string
  file_size: number
  status: string
  summary: string | null
  error_message: string | null
  created_at: string
  processed_at: string | null
}

export interface AdminEmployeeDocumentListResponse {
  documents: AdminEmployeeDocument[]
  total: number
  limit: number
  offset: number
}

export interface AdminEmployeeDocumentContent {
  document_id: string
  original_filename: string
  content: string
}
