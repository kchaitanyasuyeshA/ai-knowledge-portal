export type TicketCategory = "access" | "software" | "general"

export interface TicketDraftRequest {
  title: string
  description: string
  category: TicketCategory
}

export interface TicketDraftResponse {
  draft_id: string
  title: string
  description: string
  category: TicketCategory
  status: string
  message: string
}

export interface TicketConfirmationResponse {
  ticket_id: string
  title: string
  category: TicketCategory
  status: string
  message: string
}

export interface TicketCancellationResponse {
  draft_id: string
  status: string
  message: string
}

export interface TicketListItem {
  ticket_id: string
  title: string
  category: TicketCategory
  status: string
}

export interface TicketDetailResponse {
  ticket_id: string
  title: string
  description: string
  category: TicketCategory
  status: string
}

export interface TicketDraftDetailResponse {
  draft_id: string
  title: string
  description: string
  category: TicketCategory
  status: string
}
