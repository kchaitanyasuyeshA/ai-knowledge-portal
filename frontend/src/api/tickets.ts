import { apiRequest } from "./client"

import type {
  TicketDraftRequest,
  TicketDraftResponse,
  TicketConfirmationResponse,
  TicketCancellationResponse,
  TicketListItem,
  TicketDetailResponse,
  TicketDraftDetailResponse,
} from "../types/ticket"

const TICKETS_ENDPOINT = "/api/v1/tickets"

/**
 * Creates a new ticket draft.
 * The same idempotency key should be reused when retrying
 * the same draft request.
 */
export async function createTicketDraft(
  request: TicketDraftRequest,
  idempotencyKey: string,
): Promise<TicketDraftResponse> {
  return apiRequest<TicketDraftResponse>(
    `${TICKETS_ENDPOINT}/draft`,
    {
      method: "POST",
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(request),
    },
  )
}

/**
 * Retrieves an existing ticket draft.
 */
export async function getTicketDraft(
  draftId: string,
): Promise<TicketDraftDetailResponse> {
  return apiRequest<TicketDraftDetailResponse>(
    `${TICKETS_ENDPOINT}/draft/${encodeURIComponent(draftId)}`,
  )
}

/**
 * Confirms a pending ticket draft.
 */
export async function confirmTicketDraft(
  draftId: string,
): Promise<TicketConfirmationResponse> {
  return apiRequest<TicketConfirmationResponse>(
    `${TICKETS_ENDPOINT}/draft/${encodeURIComponent(draftId)}/confirm`,
    {
      method: "POST",
    },
  )
}

/**
 * Cancels a pending ticket draft.
 */
export async function cancelTicketDraft(
  draftId: string,
): Promise<TicketCancellationResponse> {
  return apiRequest<TicketCancellationResponse>(
    `${TICKETS_ENDPOINT}/draft/${encodeURIComponent(draftId)}/cancel`,
    {
      method: "POST",
    },
  )
}

/**
 * Retrieves all tickets belonging to the logged-in employee.
 */
export async function getMyTickets(): Promise<TicketListItem[]> {
  return apiRequest<TicketListItem[]>(TICKETS_ENDPOINT)
}

/**
 * Retrieves an individual ticket.
 */
export async function getTicketDetails(
  ticketId: string,
): Promise<TicketDetailResponse> {
  return apiRequest<TicketDetailResponse>(
    `${TICKETS_ENDPOINT}/${encodeURIComponent(ticketId)}`,
  )
}
