export interface TicketStatusInfo {
  label: string
  className: string
  progressStep: number
}

export function getTicketStatusInfo(status: string): TicketStatusInfo {
  switch (status.toLowerCase()) {
    case "open":
      return {
        label: "Ticket Raised",
        className: "ticket-status-open",
        progressStep: 0,
      }

    case "pending":
      return {
        label: "Awaiting Support",
        className: "ticket-status-pending",
        progressStep: 0,
      }

    case "in_progress":
      return {
        label: "Under Consideration",
        className: "ticket-status-pending",
        progressStep: 1,
      }

    case "resolved":
      return {
        label: "Resolved",
        className: "ticket-status-resolved",
        progressStep: 2,
      }

    case "closed":
      return {
        label: "Closed",
        className: "ticket-status-resolved",
        progressStep: 2,
      }

    default:
      return {
        label: status.replace(/_/g, " "),
        className: "ticket-status-default",
        progressStep: 0,
      }
  }
}
