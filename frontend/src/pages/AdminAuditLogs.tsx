import { useCallback, useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  Activity,
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react"

import { getAdminAuditLog, getAdminAuditLogs } from "../api/admin"
import { ApiError } from "../api/client"
import { useAuth } from "../context/AuthContext"
import type { AuditLog, AuditLogFilters } from "../types/admin"

const PAGE_SIZE = 50

function formatDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleString()
}

function toIsoDateTime(value: string): string | undefined {
  if (!value) {
    return undefined
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    throw new Error("Please enter a valid date and time.")
  }

  return date.toISOString()
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback
}

function AdminAuditLogs() {
  const { user, logoutUser } = useAuth()
  const navigate = useNavigate()

  const [logs, setLogs] = useState<AuditLog[]>([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)

  const [userId, setUserId] = useState("")
  const [action, setAction] = useState("")
  const [traceId, setTraceId] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")

  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null)
  const [isDetailsLoading, setIsDetailsLoading] = useState(false)
  const [detailsError, setDetailsError] = useState("")

  const loadAuditLogs = useCallback(
    async (nextOffset = 0, filters?: AuditLogFilters) => {
      setIsLoading(true)
      setError("")

      try {
        const response = await getAdminAuditLogs({
          ...(filters ?? {}),
          limit: PAGE_SIZE,
          offset: nextOffset,
        })

        setLogs(response.audit_logs)
        setTotal(response.total)
        setOffset(response.offset)
      } catch (err) {
        setError(
          getErrorMessage(
            err,
            "Unable to load audit logs. Please try again.",
          ),
        )
      } finally {
        setIsLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    void loadAuditLogs(0)
  }, [loadAuditLogs])

  function buildFilters(): AuditLogFilters {
    const start = toIsoDateTime(startDate)
    const end = toIsoDateTime(endDate)

    if (start && end && new Date(start) > new Date(end)) {
      throw new Error("Start date must be earlier than or equal to end date.")
    }

    return {
      user_id: userId.trim() || undefined,
      action: action.trim() || undefined,
      trace_id: traceId.trim() || undefined,
      start_date: start,
      end_date: end,
    }
  }

  function handleApplyFilters() {
    try {
      const filters = buildFilters()
      void loadAuditLogs(0, filters)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Please check the filter values.",
      )
    }
  }

  function handleClearFilters() {
    setUserId("")
    setAction("")
    setTraceId("")
    setStartDate("")
    setEndDate("")
    void loadAuditLogs(0, {})
  }

  function handlePageChange(nextOffset: number) {
    try {
      void loadAuditLogs(nextOffset, buildFilters())
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Please check the filter values.",
      )
    }
  }

  async function openLogDetails(log: AuditLog) {
    setSelectedLog(log)
    setIsDetailsLoading(true)
    setDetailsError("")

    try {
      const details = await getAdminAuditLog(log.id)
      setSelectedLog(details)
    } catch (err) {
      setDetailsError(
        getErrorMessage(
          err,
          "Unable to load the full audit log details.",
        ),
      )
    } finally {
      setIsDetailsLoading(false)
    }
  }

  function closeDetails() {
    if (!isDetailsLoading) {
      setSelectedLog(null)
      setDetailsError("")
    }
  }

  function handleLogout() {
    logoutUser()
    navigate("/login", { replace: true })
  }

  const currentPage = Math.floor(offset / PAGE_SIZE) + 1
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const firstRecord = total === 0 ? 0 : offset + 1
  const lastRecord = Math.min(offset + logs.length, total)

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

          <Link to="/admin/users" className="admin-nav-link">
            <Users size={18} />
            <span>Manage Administrators</span>
          </Link>

          <Link to="/admin/audit-logs" className="admin-nav-link active">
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
              Administration / Audit Logs
            </div>
            <h1>Audit Logs</h1>
            <p>Review recorded activity and inspect individual events.</p>
          </div>

          <button
            type="button"
            className="admin-refresh-button"
            onClick={() => {
              try {
                void loadAuditLogs(offset, buildFilters())
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : "Please check the filter values.",
                )
              }
            }}
            disabled={isLoading}
          >
            <RefreshCw
              size={16}
              className={isLoading ? "admin-spin" : ""}
            />
            Refresh
          </button>
        </header>

        <section className="admin-welcome-panel admin-audit-welcome">
          <div>
            <span className="admin-eyebrow">ACTIVITY MONITORING</span>
            <h2>Portal activity history</h2>
            <p>
              Inspect recorded actions, identify users, and use trace IDs
              to follow related events.
            </p>
          </div>
          <div className="admin-welcome-icon">
            <Activity size={42} />
          </div>
        </section>

        <section className="admin-audit-summary">
          <div className="admin-audit-summary-icon">
            <Activity size={21} />
          </div>
          <div>
            <span>Total matching records</span>
            <strong>{isLoading ? "—" : total}</strong>
          </div>
          <div className="admin-audit-summary-note">
            <Clock size={15} />
            <span>Results reflect the current filters</span>
          </div>
        </section>

        <section className="admin-content-card admin-audit-card">
          <div className="admin-section-heading">
            <div>
              <h2>Filter activity</h2>
              <p>Use one or more fields to narrow down the audit records.</p>
            </div>
          </div>

          <div className="admin-audit-filter-grid">
            <label className="admin-audit-filter-field">
              <span>User ID</span>
              <input
                type="text"
                value={userId}
                onChange={(event) => setUserId(event.target.value)}
                placeholder="Enter user UUID"
              />
            </label>

            <label className="admin-audit-filter-field">
              <span>Action</span>
              <input
                type="text"
                value={action}
                onChange={(event) => setAction(event.target.value)}
                placeholder="Enter action name"
              />
            </label>

            <label className="admin-audit-filter-field">
              <span>Trace ID</span>
              <input
                type="text"
                value={traceId}
                onChange={(event) => setTraceId(event.target.value)}
                placeholder="Enter trace ID"
              />
            </label>

            <label className="admin-audit-filter-field">
              <span>Start date and time</span>
              <div className="admin-audit-date-input">
                <CalendarDays size={16} />
                <input
                  type="datetime-local"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                />
              </div>
            </label>

            <label className="admin-audit-filter-field">
              <span>End date and time</span>
              <div className="admin-audit-date-input">
                <CalendarDays size={16} />
                <input
                  type="datetime-local"
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                />
              </div>
            </label>
          </div>

          <div className="admin-audit-filter-actions">
            <button
              type="button"
              className="admin-secondary-button"
              onClick={handleClearFilters}
              disabled={isLoading}
            >
              Clear filters
            </button>
            <button
              type="button"
              className="admin-save-button"
              onClick={handleApplyFilters}
              disabled={isLoading}
            >
              <Search size={16} />
              Apply filters
            </button>
          </div>

          {error && (
            <div className="admin-error-banner" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
              <button type="button" onClick={handleApplyFilters}>
                Retry
              </button>
            </div>
          )}
        </section>

        <section className="admin-content-card admin-audit-results">
          <div className="admin-section-heading">
            <div>
              <h2>Recorded events</h2>
              <p>
                Showing {firstRecord}–{lastRecord} of {total} records
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="admin-table-state">
              <LoaderCircle className="admin-spin" size={25} />
              <span>Loading audit logs...</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="admin-table-state">
              <Activity size={30} />
              <strong>No audit logs found</strong>
              <span>
                There are no records matching the selected filters.
              </span>
            </div>
          ) : (
            <>
              <div className="admin-table-scroll">
                <table className="admin-data-table admin-audit-table">
                  <thead>
                    <tr>
                      <th>Date and time</th>
                      <th>Action</th>
                      <th>User ID</th>
                      <th>Trace ID</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <tr key={log.id}>
                        <td>
                          <span className="admin-audit-date">
                            {formatDate(log.created_at)}
                          </span>
                        </td>
                        <td>
                          <span className="admin-audit-action">
                            {log.action}
                          </span>
                        </td>
                        <td>
                          <span className="admin-audit-mono">
                            {log.user_id ?? "System"}
                          </span>
                        </td>
                        <td>
                          <span className="admin-audit-mono">
                            {log.trace_id ?? "—"}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="admin-view-button"
                            onClick={() => void openLogDetails(log)}
                          >
                            <Eye size={15} />
                            View details
                            <ChevronRight size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="admin-audit-pagination">
                <span>
                  Page {currentPage} of {totalPages}
                </span>
                <div>
                  <button
                    type="button"
                    className="admin-secondary-button"
                    onClick={() =>
                      handlePageChange(Math.max(0, offset - PAGE_SIZE))
                    }
                    disabled={isLoading || offset === 0}
                  >
                    <ChevronLeft size={16} />
                    Previous
                  </button>
                  <button
                    type="button"
                    className="admin-secondary-button"
                    onClick={() => handlePageChange(offset + PAGE_SIZE)}
                    disabled={isLoading || offset + PAGE_SIZE >= total}
                  >
                    Next
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </section>

      {selectedLog && (
        <div
          className="admin-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDetails()
            }
          }}
        >
          <section
            className="admin-document-modal admin-audit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-modal-title"
          >
            <header className="admin-modal-header">
              <div>
                <span className="admin-eyebrow-dark">EVENT INFORMATION</span>
                <h2 id="audit-modal-title">Audit log details</h2>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                onClick={closeDetails}
                disabled={isDetailsLoading}
                aria-label="Close dialog"
              >
                <X size={19} />
              </button>
            </header>

            {isDetailsLoading ? (
              <div className="admin-table-state">
                <LoaderCircle className="admin-spin" size={25} />
                <span>Loading audit log details...</span>
              </div>
            ) : (
              <>
                {detailsError && (
                  <div className="admin-inline-message error" role="alert">
                    <AlertCircle size={16} />
                    {detailsError}
                  </div>
                )}

                <div className="admin-audit-detail-grid">
                  <div>
                    <span>Action</span>
                    <strong>{selectedLog.action}</strong>
                  </div>
                  <div>
                    <span>Created at</span>
                    <strong>{formatDate(selectedLog.created_at)}</strong>
                  </div>
                  <div>
                    <span>User ID</span>
                    <strong>{selectedLog.user_id ?? "System"}</strong>
                  </div>
                  <div>
                    <span>Trace ID</span>
                    <strong>{selectedLog.trace_id ?? "—"}</strong>
                  </div>
                  <div className="full">
                    <span>Audit log ID</span>
                    <strong>{selectedLog.id}</strong>
                  </div>
                </div>

                <div className="admin-audit-json-heading">
                  <strong>Event details</strong>
                  <span>Structured JSON data</span>
                </div>
                <pre className="admin-audit-json">
                  {JSON.stringify(selectedLog.details, null, 2)}
                </pre>

                <footer className="admin-modal-actions">
                  <button
                    type="button"
                    className="admin-secondary-button"
                    onClick={closeDetails}
                  >
                    Close
                  </button>
                </footer>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  )
}

export default AdminAuditLogs
