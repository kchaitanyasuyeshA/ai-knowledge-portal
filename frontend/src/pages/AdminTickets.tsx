
import { useCallback, useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react"

import {
  acknowledgeAdminTicket,
  getAdminTicket,
  getAdminTickets,
  updateAdminTicketStatus,
} from "../api/admin"
import { ApiError } from "../api/client"
import { useAuth } from "../context/AuthContext"
import type {
  AdminTicketDetail,
  AdminTicketListItem,
  AdminTicketStatus,
} from "../types/adminTicket"

const STATUS_OPTIONS: { value: AdminTicketStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "acknowledged", label: "Acknowledged" },
  { value: "under_consideration", label: "Under Consideration" },
  { value: "in_progress", label: "In Progress" },
  { value: "pending", label: "Pending" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
]

function formatStatus(status: string) {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

function formatDate(value: string) {
  if (!value) return "—"

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

function AdminTickets() {
  const { user, logoutUser } = useAuth()
  const navigate = useNavigate()

  const [tickets, setTickets] = useState<AdminTicketListItem[]>([])
  const [total, setTotal] = useState(0)
  const [filter, setFilter] = useState<"all" | AdminTicketStatus>("all")
  const [selectedTicket, setSelectedTicket] =
    useState<AdminTicketDetail | null>(null)

  const [selectedStatus, setSelectedStatus] =
    useState<AdminTicketStatus>("under_consideration")
  const [message, setMessage] = useState("")

  const [isLoading, setIsLoading] = useState(true)
  const [isDetailLoading, setIsDetailLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState("")
  const [actionMessage, setActionMessage] = useState("")

  const loadTickets = useCallback(async () => {
    setIsLoading(true)
    setError("")

    try {
      const response = await getAdminTickets({
        limit: 100,
        offset: 0,
        ...(filter === "all" ? {} : { status: filter }),
      })

      setTickets(response.tickets)
      setTotal(response.total)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load employee tickets.",
      )
    } finally {
      setIsLoading(false)
    }
  }, [filter])

  useEffect(() => {
    void loadTickets()
  }, [loadTickets])

  const openTicket = async (ticketId: string) => {
    setIsDetailLoading(true)
    setError("")
    setActionMessage("")

    try {
      const detail = await getAdminTicket(ticketId)
      setSelectedTicket(detail)
      setSelectedStatus(detail.status)
      setMessage("")
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load ticket details.",
      )
    } finally {
      setIsDetailLoading(false)
    }
  }

  const refreshSelectedTicket = async (ticketId: string) => {
    const detail = await getAdminTicket(ticketId)
    setSelectedTicket(detail)
    setSelectedStatus(detail.status)
    await loadTickets()
  }

  const handleAcknowledge = async () => {
    if (!selectedTicket) return

    setIsSaving(true)
    setError("")
    setActionMessage("")

    try {
      await acknowledgeAdminTicket(selectedTicket.ticket_id)
      await refreshSelectedTicket(selectedTicket.ticket_id)
      setActionMessage("Ticket acknowledged successfully.")
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to acknowledge this ticket.",
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleStatusUpdate = async () => {
    if (!selectedTicket) return

    setIsSaving(true)
    setError("")
    setActionMessage("")

    try {
      await updateAdminTicketStatus(selectedTicket.ticket_id, {
        status: selectedStatus,
        message: message.trim() || undefined,
      })

      await refreshSelectedTicket(selectedTicket.ticket_id)
      setMessage("")
      setActionMessage("Ticket status updated successfully.")
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to update ticket status.",
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleLogout = () => {
    logoutUser()
    navigate("/login", { replace: true })
  }

  return (
    <main className="admin-layout">
      <aside className="admin-sidebar">
        <Link to="/admin" className="admin-brand">
          <span className="admin-brand-icon">
            <ShieldCheck size={22} />
          </span>
          <span>Knowledge Portal</span>
        </Link>

        <div className="admin-sidebar-label">ADMINISTRATION</div>

        <nav className="admin-nav">
          <Link to="/admin" className="admin-nav-link">
            <LayoutDashboard size={18} />
            <span>Overview</span>
          </Link>

          <Link to="/admin/documents" className="admin-nav-link">
            <FileText size={18} />
            <span>Documents</span>
          </Link>

          <Link to="/admin/employee-documents" className="admin-nav-link">
            <Users size={18} />
            <span>Employee Uploads</span>
          </Link>

          <Link to="/admin/tickets" className="admin-nav-link active">
            <MessageSquare size={18} />
            <span>Employee Tickets</span>
          </Link>

          <Link to="/admin/users" className="admin-nav-link">
            <Users size={18} />
            <span>Manage Administrators</span>
          </Link>

          <Link to="/admin/audit-logs" className="admin-nav-link">
            <Activity size={18} />
            <span>Audit Logs</span>
          </Link>
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-user-card">
            <div className="admin-avatar">
              <ShieldCheck size={18} />
            </div>
            <div className="admin-user-info">
              <strong>Administrator</strong>
              <span>{user?.email}</span>
            </div>
          </div>

          <button
            type="button"
            className="admin-logout-button"
            onClick={handleLogout}
          >
            <LogOut size={17} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <section className="admin-main">
        <header className="admin-topbar">
          <div>
            <div className="admin-breadcrumb">
              Administration / Employee Tickets
            </div>
            <h1>Employee Tickets</h1>
            <p>Review employee requests and manage their status updates.</p>
          </div>

          <button
            type="button"
            className="admin-refresh-button"
            onClick={() => void loadTickets()}
            disabled={isLoading}
          >
            <RefreshCw
              size={16}
              className={isLoading ? "admin-spin" : ""}
            />
            Refresh
          </button>
        </header>

        {error && (
          <div className="admin-error-banner" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {actionMessage && (
          <div className="admin-ticket-success" role="status">
            <CheckCircle2 size={18} />
            <span>{actionMessage}</span>
          </div>
        )}

        <section className="admin-ticket-summary">
          <div>
            <span>Total tickets</span>
            <strong>{isLoading ? "—" : total}</strong>
          </div>
          <div>
            <span>Tickets displayed</span>
            <strong>{isLoading ? "—" : tickets.length}</strong>
          </div>
        </section>

        <div className="admin-ticket-workspace">
          <section className="admin-ticket-list-panel">
            <div className="admin-ticket-panel-heading">
              <div>
                <h2>Raised Tickets</h2>
                <p>Tickets submitted by employees</p>
              </div>
              <select
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value as "all" | AdminTicketStatus)
                }
                aria-label="Filter tickets by status"
              >
                <option value="all">All statuses</option>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {isLoading ? (
              <div className="admin-ticket-empty">
                <RefreshCw className="admin-spin" size={22} />
                <p>Loading tickets...</p>
              </div>
            ) : tickets.length === 0 ? (
              <div className="admin-ticket-empty">
                <MessageSquare size={28} />
                <h3>No tickets found</h3>
                <p>Employee-raised tickets will appear here.</p>
              </div>
            ) : (
              <div className="admin-ticket-list">
                {tickets.map((ticket) => (
                  <button
                    type="button"
                    key={ticket.ticket_id}
                    className={`admin-ticket-list-item ${
                      selectedTicket?.ticket_id === ticket.ticket_id
                        ? "selected"
                        : ""
                    }`}
                    onClick={() => void openTicket(ticket.ticket_id)}
                  >
                    <div className="admin-ticket-list-top">
                      <strong>{ticket.title}</strong>
                      <span className={`admin-ticket-status status-${ticket.status}`}>
                        {formatStatus(ticket.status)}
                      </span>
                    </div>
                    <span className="admin-ticket-employee">
                      {ticket.employee_email}
                    </span>
                    <span className="admin-ticket-meta">
                      {ticket.category} · {formatDate(ticket.created_at)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="admin-ticket-detail-panel">
            {isDetailLoading ? (
              <div className="admin-ticket-empty">
                <RefreshCw className="admin-spin" size={22} />
                <p>Loading ticket details...</p>
              </div>
            ) : !selectedTicket ? (
              <div className="admin-ticket-empty">
                <MessageSquare size={30} />
                <h3>Select a ticket</h3>
                <p>Choose a ticket from the list to view its details.</p>
              </div>
            ) : (
              <>
                <div className="admin-ticket-detail-heading">
                  <div>
                    <span className="admin-eyebrow">TICKET DETAILS</span>
                    <h2>{selectedTicket.title}</h2>
                    <span className={`admin-ticket-status status-${selectedTicket.status}`}>
                      {formatStatus(selectedTicket.status)}
                    </span>
                  </div>
                  <span className="admin-ticket-id">
                    {selectedTicket.ticket_id}
                  </span>
                </div>

                <div className="admin-ticket-information">
                  <div>
                    <span>Employee</span>
                    <strong>{selectedTicket.employee_email}</strong>
                  </div>
                  <div>
                    <span>Category</span>
                    <strong>{selectedTicket.category}</strong>
                  </div>
                  <div>
                    <span>Submitted</span>
                    <strong>{formatDate(selectedTicket.created_at)}</strong>
                  </div>
                </div>

                <div className="admin-ticket-description">
                  <h3>Description</h3>
                  <p>{selectedTicket.description}</p>
                </div>

                <div className="admin-ticket-actions">
                  <h3>Manage ticket</h3>

                  {selectedTicket.status === "open" && (
                    <button
                      type="button"
                      className="admin-ticket-primary-button"
                      onClick={() => void handleAcknowledge()}
                      disabled={isSaving}
                    >
                      <CheckCircle2 size={17} />
                      {isSaving ? "Processing..." : "Acknowledge Ticket"}
                    </button>
                  )}

                  <label htmlFor="admin-ticket-status">
                    Update status
                  </label>
                  <select
                    id="admin-ticket-status"
                    value={selectedStatus}
                    onChange={(event) =>
                      setSelectedStatus(
                        event.target.value as AdminTicketStatus,
                      )
                    }
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>

                  <label htmlFor="admin-ticket-message">
                    Message to employee (optional)
                  </label>
                  <textarea
                    id="admin-ticket-message"
                    rows={3}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder="Add an update or explain the status change..."
                  />

                  <button
                    type="button"
                    className="admin-ticket-primary-button"
                    onClick={() => void handleStatusUpdate()}
                    disabled={
                      isSaving || selectedStatus === selectedTicket.status
                    }
                  >
                    {isSaving ? "Saving..." : "Save Status Update"}
                  </button>
                </div>

                <div className="admin-ticket-history">
                  <h3>
                    <Clock size={18} />
                    Status History
                  </h3>

                  {selectedTicket.updates.length === 0 ? (
                    <p className="admin-ticket-history-empty">
                      No status updates have been recorded yet.
                    </p>
                  ) : (
                    <div className="admin-ticket-timeline">
                      {selectedTicket.updates.map((update) => (
                        <article
                          className="admin-ticket-history-item"
                          key={update.id}
                        >
                          <div className="admin-ticket-history-marker" />
                          <div>
                            <strong>
                              {formatStatus(update.previous_status)} →{" "}
                              {formatStatus(update.new_status)}
                            </strong>
                            <span>
                              By {update.admin_email} ·{" "}
                              {formatDate(update.created_at)}
                            </span>
                            {update.message && <p>{update.message}</p>}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </section>
    </main>
  )
}

export default AdminTickets
