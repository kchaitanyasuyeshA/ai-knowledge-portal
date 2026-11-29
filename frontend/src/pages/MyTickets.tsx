import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  Ticket,
  RefreshCw,
  AlertCircle,
} from "lucide-react"

import { getMyTickets } from "../api/tickets"
import type { TicketListItem } from "../types/ticket"
import { getTicketStatusInfo } from "../utils/ticketStatus"

function MyTickets() {
  const navigate = useNavigate()

  const [tickets, setTickets] = useState<TicketListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  async function loadTickets() {
    try {
      setLoading(true)
      setError("")

      const response = await getMyTickets()
      setTickets(response)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your tickets.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadTickets()
  }, [])

  return (
    <div className="ticket-page">
      <header className="ticket-header">
        <button
          className="ticket-back-button"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={18} />
          <span>Dashboard</span>
        </button>

        <button
          className="ticket-primary-button"
          onClick={() => navigate("/tickets/create")}
        >
          <Plus size={18} />
          Create Ticket
        </button>
      </header>

      <main className="my-tickets-container">
        <div className="my-tickets-heading">
          <div>
            <span className="ticket-eyebrow">SUPPORT CENTER</span>
            <h1>My Tickets</h1>
            <p>
              View and track the support requests you have submitted.
            </p>
          </div>

          <button
            className="ticket-refresh-button"
            onClick={() => void loadTickets()}
            disabled={loading}
            title="Refresh tickets"
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>

        {loading && (
          <div className="my-tickets-state">
            <div className="ticket-loading-spinner" />
            <p>Loading your tickets...</p>
          </div>
        )}

        {!loading && error && (
          <div className="my-tickets-error">
            <AlertCircle size={21} />
            <div>
              <strong>Unable to load tickets</strong>
              <p>{error}</p>
              <button onClick={() => void loadTickets()}>
                Try again
              </button>
            </div>
          </div>
        )}

        {!loading && !error && tickets.length === 0 && (
          <div className="my-tickets-empty">
            <div className="my-tickets-empty-icon">
              <Ticket size={30} />
            </div>
            <h2>No tickets yet</h2>
            <p>
              You haven't submitted any support requests. Create a ticket
              if you need assistance.
            </p>
            <button
              className="ticket-primary-button"
              onClick={() => navigate("/tickets/create")}
            >
              <Plus size={18} />
              Create your first ticket
            </button>
          </div>
        )}

        {!loading && !error && tickets.length > 0 && (
          <section className="my-tickets-list">
            <div className="my-tickets-list-heading">
              <div>
                <h2>Your support requests</h2>
                <span>{tickets.length} ticket(s)</span>
              </div>
            </div>

            {tickets.map((ticket) => {
              const statusInfo = getTicketStatusInfo(ticket.status)

              return (
                <article
                  key={ticket.ticket_id}
                  className="my-ticket-card"
                  onClick={() =>
                    navigate(`/tickets/${ticket.ticket_id}`)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      navigate(`/tickets/${ticket.ticket_id}`)
                    }
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <div className="my-ticket-icon">
                    <Ticket size={21} />
                  </div>

                  <div className="my-ticket-info">
                    <h3>{ticket.title}</h3>
                    <div className="my-ticket-meta">
                      <span>{ticket.category}</span>
                      <span className="my-ticket-dot">•</span>
                      <span>
                        ID: {ticket.ticket_id.slice(0, 8)}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`ticket-status ${statusInfo.className}`}
                  >
                    {statusInfo.label}
                  </span>

                  <ArrowRight
                    size={18}
                    className="my-ticket-arrow"
                  />
                </article>
              )
            })}
          </section>
        )}
      </main>
    </div>
  )
}

export default MyTickets
