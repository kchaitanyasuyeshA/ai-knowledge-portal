export interface AdminDocument {
  id: string
  original_filename: string
  content_type: string
  file_size: number
  status: string
  summary: string | null
  created_at: string
  processed_at: string | null
}

export interface AdminDocumentListResponse {
  documents: AdminDocument[]
  total: number
}

export interface AdminDocumentChatRequest {
  question: string
}

export interface AdminDocumentChatResponse {
  answer: string
  document_id: string
}
