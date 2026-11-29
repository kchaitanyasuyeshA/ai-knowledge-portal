export interface EmployeeDocument {
  id: string
  original_filename: string
  content_type: string
  file_size: number
  status: string
  summary: string | null
  created_at: string
  processed_at: string | null
}

export interface EmployeeDocumentListResponse {
  documents: EmployeeDocument[]
  total: number
}

export interface EmployeeDocumentChatRequest {
  question: string
}

export interface EmployeeDocumentChatResponse {
  answer: string
  document_id: string
}
