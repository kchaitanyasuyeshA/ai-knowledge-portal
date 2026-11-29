import { apiRequest } from "./client"
import type { ChatRequest, ChatResponse } from "../types/chat"

export async function sendChatMessage(
  request: ChatRequest,
): Promise<ChatResponse> {
  return apiRequest<ChatResponse>("/api/v1/chat", {
    method: "POST",
    body: JSON.stringify({
      question: request.question,
      top_k: request.top_k ?? 5,
      history: request.history ?? [],
    }),
  })
}
