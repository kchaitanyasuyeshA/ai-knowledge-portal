export interface ChatRequest {
  question: string
  top_k?: number
  history?: ChatMessage[]
}

export interface ChatMessage {
  role: "user" | "assistant"
  content: string
}

export interface ChatSource {
  document_id: string
  version: string
}

export interface ChatResponse {
  answer: string
  sources: ChatSource[]
}
