import { useCallback, useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import {
  ArrowLeft,
  Ticket,
  Clock3,
  Tag,
  Hash,
  AlertCircle,
  RefreshCw,
} from "lucide-react"

import { getTicketDetails } from "../api/tickets"
import type { TicketDetailResponse } from "../types/ticket"
import { getTicketStatusInfo } from "../utils/ticketStatus"


const progressSteps = [
  { value: "open", label: "Open" },
  { value: "acknowledged", label: "Acknowledged" },
  { value: "under_consideration", label: "Under Consideration" },
  { value: "in_progress", label: "In Progress" },
  { value: "pending", label: "Pending" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
]


function normalizeStatus(status: string) {
  return status.trim().toLowerCase().replace(/[\s-]+/g, "_")
}


function TicketDetails() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()


  const [ticket, setTicket] = useState<TicketDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")


  const loadTicket = useCallback(async (silent = false) => {
    if (!id) {
      setError("Ticket ID is missing.")
      setLoading(false)
      return
    }

    try {
      if (!silent) setLoading(true)
      setError("")
      const response = await getTicketDetails(id)
      setTicket(response)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load ticket details.",
      )
    } finally {
      if (!silent) setLoading(false)
    }
  }, [id])


  useEffect(() => {
    void loadTicket()
    const intervalId = window.setInterval(() => {
      void loadTicket(true)
    }, 10000)
    return () => window.clearInterval(intervalId)
  }, [loadTicket])


  const statusInfo = ticket ? getTicketStatusInfo(ticket.status) : null
  const currentStatus = ticket ? normalizeStatus(ticket.status) : ""
  const currentStepIndex = progressSteps.findIndex(
    (step) => step.value === currentStatus,
  )
  const isTerminalStatus = currentStatus === "resolved" || currentStatus === "closed"


  return (
    <div className="ticket-page">
      <header className="ticket-header">
        <button
          className="ticket-back-button"
          onClick={() => navigate("/tickets")}
        >
          <ArrowLeft size={18} />
          <span>Back to My Tickets</span>
        </button>
      </header>


      <main className="ticket-details-container">
        <div className="ticket-details-heading">
          <span className="ticket-eyebrow">SUPPORT CENTER</span>
          <h1>Ticket Details</h1>
          <p>View the information associated with your support request.</p>
        </div>


        {loading && (
          <div className="my-tickets-state">
            <div className="ticket-loading-spinner" />
            <p>Loading ticket details...</p>
          </div>
        )}


        {!loading && error && (
          <div className="my-tickets-error">
            <AlertCircle size={21} />
            <div>
              <strong>Unable to load ticket</strong>
              <p>{error}</p>
              <button onClick={() => void loadTicket()}>Try again</button>
            </div>
          </div>
        )}


        {!loading && !error && ticket && statusInfo && (
          <section className="ticket-details-card">
            <div className="ticket-details-card-header">
              <div className="ticket-details-icon">
                <Ticket size={25} />
              </div>
              <div className="ticket-details-title">
                <span>SUPPORT REQUEST</span>
                <h2>{ticket.title}</h2>
              </div>
              <span className={`ticket-status ${statusInfo.className}`}>
                {statusInfo.label}
              </span>
            </div>


            <div className="ticket-details-divider" />

            <div className="ticket-details-metadata">
              <div className="ticket-detail-item">
                <Hash size={18} />
                <div>
                  <span>Ticket ID</span>
                  <strong>{ticket.ticket_id}</strong>
                </div>
              </div>
              <div className="ticket-detail-item">
                <Tag size={18} />
                <div>
                  <span>Category</span>
                  <strong className="ticket-category-value">{ticket.category}</strong>
                </div>
              </div>
              <div className="ticket-detail-item">
                <Clock3 size={18} />
                <div>
                  <span>Current Status</span>
                  <strong>{statusInfo.label}</strong>
                </div>
              </div>
            </div>


            <div className="ticket-details-divider" />

            <div className="ticket-progress-section">
              <div className="ticket-progress-heading">
                <div>
                  <h3>Request Progress</h3>
                  <p>Current status updates automatically when support changes it.</p>
                </div>
              </div>


              <div className="ticket-progress-track ticket-progress-track-all">
                {progressSteps.map((step, index) => {
                  const isCurrent = index === currentStepIndex
                  const isCompleted =
                    currentStepIndex >= 0 &&
                    (index < currentStepIndex || isTerminalStatus)

                  return (
                    <div
                      key={step.value}
                      className={`ticket-progress-step ${
                        isCompleted ? "completed" : ""
                      } ${isCurrent ? "current" : ""}`}
                    >
                      <span className="ticket-progress-marker">
                        {isCompleted ? "✓" : index + 1}
                      </span>
                      <span className="ticket-progress-label">{step.label}</span>
                    </div>
                  )
                })}
              </div>
            </div>


            <div className="ticket-details-divider" />
            <div className="ticket-description-section">
              <h3>Request Description</h3>
              <p>{ticket.description}</p>
            </div>


            <div className="ticket-details-footer">
              <div>
                <strong>Need more assistance?</strong>
                <p>You can create another support request if you need help with a different issue.</p>
              </div>
              <button
                className="ticket-primary-button"
                onClick={() => navigate("/tickets/create")}
              >
                <Ticket size={17} />
                Create Ticket
              </button>
            </div>
          </section>
        )}


        {!loading && (
          <button
            className="ticket-refresh-button ticket-details-refresh"
            onClick={() => void loadTicket()}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh details
          </button>
        )}
      </main>
    </div>
  )
}


export default TicketDetails
