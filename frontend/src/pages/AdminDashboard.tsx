import { useCallback, useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Users,
  AlertCircle,
} from "lucide-react"

import { getAdminDocuments } from "../api/admin"
import { ApiError } from "../api/client"
import { useAuth } from "../context/AuthContext"
import ThemeSelector from "../components/ThemeSelector"
import type { AdminDocument } from "../types/admin"

function AdminDashboard() {
  const { logoutUser, user } = useAuth()

  const adminDisplayName = (() => {
    const profile = user as unknown as {
      full_name?: string
      name?: string
      email?: string
    } | null | undefined

    const rawName =
      profile?.full_name?.trim() ||
      profile?.name?.trim() ||
      profile?.email?.split("@")[0]?.trim()

    if (!rawName) return "Admin"

    return rawName
      .replace(/[._-]+/g, " ")
      .replace(/\s+/g, " ")
      .replace(/\b\w/g, (character) => character.toUpperCase())
  })()
  const navigate = useNavigate()

  const [documents, setDocuments] = useState<AdminDocument[]>([])
  const [totalDocuments, setTotalDocuments] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")

  const loadDashboard = useCallback(async () => {
    setIsLoading(true)
    setError("")

    try {
      const response = await getAdminDocuments()
      setDocuments(response.documents)
      setTotalDocuments(response.total)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load the admin dashboard. Please try again.",
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  const activeDocuments = documents.filter(
    (document) => document.active,
  ).length

  const inactiveDocuments = documents.filter(
    (document) => !document.active,
  ).length

  const employeeDocuments = documents.filter(
    (document) => document.access_level === "employee",
  ).length

  const adminDocuments = documents.filter(
    (document) => document.access_level === "admin",
  ).length

  function handleLogout() {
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
          <Link to="/admin" className="admin-nav-link active">
            <LayoutDashboard size={18} />
            <span>Overview</span>
          </Link>

          <Link to="/admin/documents" className="admin-nav-link">
            <FileText size={18} />
            <span>Manage Documents</span>
          </Link>

          <Link to="/admin/employee-documents" className="admin-nav-link">
            <Users size={18} />
            <span>Employee Uploads</span>
          </Link>
          <Link to="/admin/knowledge-resources" className="admin-nav-link">
            <FileText size={18} />
            <span>My Knowledge Resources</span>
          </Link>

          <Link to="/admin/tickets" className="admin-nav-link">
            <MessageSquare size={18} />
            <span>Employee Tickets</span>
          </Link>

          <Link to="/admin/employee-questions" className="admin-nav-link">
            <MessageSquare size={18} />
            <span>Employee Questions</span>
          </Link>

          <Link to="/admin/users" className="admin-nav-link">
            <Users size={18} />
            <span>Manage Users</span>
          </Link>

          <Link to="/admin/audit-logs" className="admin-nav-link">
            <Activity size={18} />
            <span>Audit Logs</span>
          </Link>
        </nav>

        <div className="admin-theme-area">
          <ThemeSelector />
        </div>
        <button
          type="button"
          className="admin-logout-button"
          onClick={handleLogout}
        >
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </aside>

      <section className="admin-main">
        <header className="admin-header">
          <div>
            <p className="admin-eyebrow">ADMINISTRATION</p>
            <h1>Admin Dashboard</h1>
            <p>Manage knowledge resources, employees, and support tickets.</p>
          </div>

          <button
            type="button"
            className="admin-refresh-button"
            onClick={() => void loadDashboard()}
            disabled={isLoading}
          >
            <RefreshCw size={16} />
            <span>{isLoading ? "Refreshing..." : "Refresh"}</span>
          </button>
        </header>

        {/* ADMIN COMMAND CENTRE WELCOME BOARD */}
        <section className="admin-command-welcome" aria-label="Administrator welcome">
          <div className="admin-command-welcome-content">
            <div className="admin-command-kicker">
              <span className="admin-command-kicker-icon">
                <ShieldCheck size={15} />
              </span>
              ADMIN COMMAND CENTRE
              <span className="admin-command-live-indicator">
                <span />
                WORKSPACE
              </span>
            </div>

            <h2>
              Welcome back, {adminDisplayName}.
              <span> Your command centre.</span>
            </h2>

            <p className="admin-command-description">
              Manage documents, policies and employee uploads. Support employees through tickets and questions, and track administrative activity with audit logs.
            </p>

            <div className="admin-command-quick-links" aria-label="Portal capabilities">
              <span><i className="knowledge-dot" />Knowledge</span>
              <span><i className="people-dot" />People</span>
              <span><i className="support-dot" />Support</span>
              <span><i className="insights-dot" />Insights</span>
            </div>

            <div className="admin-command-bottom-line">
              <span>ONE WORKSPACE. COMPLETE OVERSIGHT.</span>
              <span className="admin-command-bottom-mark">
                <ShieldCheck size={14} />
                KNOWLEDGEHUB
              </span>
            </div>
          </div>

          <div className="admin-command-visual" aria-hidden="true">
            <div className="admin-command-visual-grid" />

            <div className="admin-command-visual-label">
              <span>PORTAL ECOSYSTEM</span>
              <span className="admin-command-visual-label-dot" />
            </div>

            <div className="admin-command-orbit orbit-outer">
              <span className="admin-command-orbit-node node-top" />
              <span className="admin-command-orbit-node node-bottom" />
            </div>

            <div className="admin-command-orbit orbit-middle">
              <span className="admin-command-orbit-node node-left" />
              <span className="admin-command-orbit-node node-right" />
            </div>

            <div className="admin-command-core">
              <div className="admin-command-core-glow" />
              <div className="admin-command-core-icon">
                <ShieldCheck size={42} strokeWidth={1.5} />
              </div>
              <span>CONTROL</span>
            </div>

            <div className="admin-command-float-card float-documents">
              <span className="admin-command-float-icon">
                <FileText size={17} />
              </span>
              <span>
                <strong>Knowledge</strong>
                <small>Resources</small>
              </span>
              <span className="admin-command-float-dot" />
            </div>

            <div className="admin-command-float-card float-people">
              <span className="admin-command-float-icon">
                <Users size={17} />
              </span>
              <span>
                <strong>People</strong>
                <small>Management</small>
              </span>
              <span className="admin-command-float-dot" />
            </div>

            <div className="admin-command-float-card float-support">
              <span className="admin-command-float-icon">
                <MessageSquare size={17} />
              </span>
              <span>
                <strong>Support</strong>
                <small>Operations</small>
              </span>
              <span className="admin-command-float-dot" />
            </div>

            <div className="admin-command-spark spark-one" />
            <div className="admin-command-spark spark-two" />
            <div className="admin-command-spark spark-three" />
          </div>
        </section>
        {error && (
          <div className="admin-error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
            <button type="button" onClick={() => void loadDashboard()}>
              Try again
            </button>
          </div>
        )}

        <section className="admin-section">
          <div className="admin-section-heading">
            <div>
              <h2>Document Overview</h2>
              <p>Current status of documents available in the portal.</p>
            </div>
          </div>

          <div className="admin-stats-grid">
            <article className="admin-stat-card">
              <span className="admin-stat-icon blue">
                <FileText size={21} />
              </span>
              <div>
                <p>Total Documents</p>
                <strong>{isLoading ? "—" : totalDocuments}</strong>
              </div>
            </article>

            <article className="admin-stat-card">
              <span className="admin-stat-icon green">
                <CheckCircle2 size={21} />
              </span>
              <div>
                <p>Active Documents</p>
                <strong>{isLoading ? "—" : activeDocuments}</strong>
              </div>
            </article>

            <article className="admin-stat-card">
              <span className="admin-stat-icon amber">
                <Clock size={21} />
              </span>
              <div>
                <p>Inactive Documents</p>
                <strong>{isLoading ? "—" : inactiveDocuments}</strong>
              </div>
            </article>

            <article className="admin-stat-card">
              <span className="admin-stat-icon purple">
                <Users size={21} />
              </span>
              <div>
                <p>Employee Documents</p>
                <strong>{isLoading ? "—" : employeeDocuments}</strong>
              </div>
            </article>

            <article className="admin-stat-card">
              <span className="admin-stat-icon teal">
                <ShieldCheck size={21} />
              </span>
              <div>
                <p>Admin Documents</p>
                <strong>{isLoading ? "—" : adminDocuments}</strong>
              </div>
            </article>
          </div>
        </section>

        <section className="admin-section">
          <div className="admin-section-heading">
            <div>
              <h2>Administration Tools</h2>
              <p>Open a section to manage the portal.</p>
            </div>
          </div>

          <div className="admin-tools-grid">
            <Link to="/admin/documents" className="admin-tool-card">
              <span className="admin-tool-icon blue">
                <FileText size={23} />
              </span>
              <div className="admin-tool-content">
                <h3>Manage Documents</h3>
                <p>
                  Add, review, update, and manage the knowledge documents
                  available in the portal.
                </p>
                <span className="admin-tool-link">
                  View documents <ArrowRight size={16} />
                </span>
              </div>
            </Link>

            <Link
              to="/admin/employee-documents"
              className="admin-tool-card"
            >
              <span className="admin-tool-icon purple">
                <Users size={23} />
              </span>
              <div className="admin-tool-content">
                <h3>Employee Uploads</h3>
                <p>
                  View and review documents uploaded by employees.
                </p>
                <span className="admin-tool-link">
                  View uploads <ArrowRight size={16} />
                </span>
              </div>
            </Link>

            <Link
              to="/admin/knowledge-resources"
              className="admin-tool-card"
            >
              <span className="admin-tool-icon teal">
                <FileText size={23} />
              </span>
              <div className="admin-tool-content">
                <h3>My Knowledge Resources</h3>
                <p>
                  Upload private documents, manage your own resources, and
                  ask questions about your selected documents.
                </p>
                <span className="admin-tool-link">
                  Open my resources <ArrowRight size={16} />
                </span>
              </div>
            </Link>

            <Link to="/admin/tickets" className="admin-tool-card">
              <span className="admin-tool-icon blue">
                <MessageSquare size={23} />
              </span>
              <div className="admin-tool-content">
                <h3>Manage Employee Tickets</h3>
                <p>
                  View employee-raised tickets, acknowledge requests, update
                  ticket statuses, and communicate progress with employees.
                </p>
                <span className="admin-tool-link">
                  Manage tickets <ArrowRight size={16} />
                </span>
              </div>
            </Link>

            <Link to="/admin/employee-questions" className="admin-tool-card">
              <span className="admin-tool-icon purple">
                <MessageSquare size={23} />
              </span>
              <div className="admin-tool-content">
                <h3>Employee Questions</h3>
                <p>
                  Review employee questions, feedback, and suggestions, and
                  send responses directly to employees.
                </p>
                <span className="admin-tool-link">
                  View questions <ArrowRight size={16} />
                </span>
              </div>
            </Link>

            <Link to="/admin/users" className="admin-tool-card">
              <span className="admin-tool-icon green">
                <Users size={23} />
              </span>
              <div className="admin-tool-content">
                <h3>Manage Users</h3>
                <p>View and manage registered portal users.</p>
                <span className="admin-tool-link">
                  View users <ArrowRight size={16} />
                </span>
              </div>
            </Link>

            <Link to="/admin/audit-logs" className="admin-tool-card">
              <span className="admin-tool-icon amber">
                <Activity size={23} />
              </span>
              <div className="admin-tool-content">
                <h3>Audit Logs</h3>
                <p>Review recorded administrative and portal activities.</p>
                <span className="admin-tool-link">
                  View audit logs <ArrowRight size={16} />
                </span>
              </div>
            </Link>
          </div>
        </section>
      </section>
    </main>
  )
}

export default AdminDashboard
