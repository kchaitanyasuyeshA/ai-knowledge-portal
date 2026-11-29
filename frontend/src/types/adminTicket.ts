
export type AdminTicketStatus =
  | "open"
  | "acknowledged"
  | "under_consideration"
  | "in_progress"
  | "pending"
  | "resolved"
  | "closed"

export interface AdminTicketListItem {
  ticket_id: string
  owner_id: string
  employee_email: string
  title: string
  category: "access" | "software" | "general"
  status: AdminTicketStatus
  created_at: string
}

export interface AdminTicketListResponse {
  tickets: AdminTicketListItem[]
  total: number
  limit: number
  offset: number
}

export interface AdminTicketHistoryItem {
  id: string
  previous_status: string
  new_status: AdminTicketStatus
  message: string | null
  admin_email: string
  created_at: string
}

export interface AdminTicketDetail {
  ticket_id: string
  owner_id: string
  employee_email: string
  title: string
  description: string
  category: "access" | "software" | "general"
  status: AdminTicketStatus
  created_at: string
  updates: AdminTicketHistoryItem[]
}

export interface TicketStatusUpdateRequest {
  status: AdminTicketStatus
  message?: string
}
