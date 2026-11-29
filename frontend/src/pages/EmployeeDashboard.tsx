
import { useCallback, useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  BrainCircuit,
  LayoutDashboard,
  Bot,
  Ticket,
  LogOut,
  Bell,
  Sparkles,
  ArrowUpRight,
  Clock3,
  Plus,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  MessageSquare,
  CheckCheck,
  FileText,
} from "lucide-react"

import { useAuth } from "../context/AuthContext"
import ThemeSelector from "../components/ThemeSelector"
import { getMyTickets } from "../api/tickets"
import {
  getMyNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "../api/notifications"

import type { TicketListItem } from "../types/ticket"
import type { NotificationItem } from "../types/notification"

import { getTicketStatusInfo } from "../utils/ticketStatus"

function EmployeeDashboard() {
  const { user, logoutUser } = useAuth()
  const navigate = useNavigate()

  // Ticket state
  const [tickets, setTickets] = useState<TicketListItem[]>([])
  const [loadingTickets, setLoadingTickets] = useState(true)
  const [ticketError, setTicketError] = useState("")

  // Notification state
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [showNotifications, setShowNotifications] = useState(false)
  const [loadingNotifications, setLoadingNotifications] = useState(false)
  const [notificationError, setNotificationError] = useState("")
  const [updatingNotifications, setUpdatingNotifications] = useState(false)

  // Load employee tickets
  const loadRecentTickets = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoadingTickets(true)

      setTicketError("")

      const response = await getMyTickets()
      setTickets(response)
    } catch (err) {
      setTicketError(
        err instanceof Error
          ? err.message
          : "Unable to load your recent requests.",
      )
    } finally {
      if (!silent) setLoadingTickets(false)
    }
  }, [])

  // Load employee notifications
  const loadNotifications = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoadingNotifications(true)

      const response = await getMyNotifications(30, 0)

      setNotifications(response.notifications)
      setUnreadCount(response.unread_count)
      setNotificationError("")
    } catch (err) {
      setNotificationError(
        err instanceof Error
          ? err.message
          : "Unable to load notifications.",
      )
    } finally {
      if (!silent) setLoadingNotifications(false)
    }
  }, [])

  // Initial ticket load and ticket polling
  useEffect(() => {
    void loadRecentTickets()

    const intervalId = window.setInterval(() => {
      void loadRecentTickets(true)
    }, 10000)

    return () => window.clearInterval(intervalId)
  }, [loadRecentTickets])

  // Initial notification load and notification polling
  useEffect(() => {
    void loadNotifications()

    const intervalId = window.setInterval(() => {
      void loadNotifications(true)
    }, 30000)

    return () => window.clearInterval(intervalId)
  }, [loadNotifications])

  // Mark one notification as read and navigate to its destination
  async function handleNotificationClick(
    notification: NotificationItem,
  ) {
    try {
      if (!notification.is_read) {
        const response = await markNotificationAsRead(notification.id)

        setNotifications((previous) =>
          previous.map((item) =>
            item.id === notification.id
              ? { ...item, is_read: true }
              : item,
          ),
        )

        setUnreadCount(response.unread_count)
      }

      setShowNotifications(false)

      if (
        notification.reference_type === "ticket" &&
        notification.reference_id
      ) {
        navigate(`/tickets/${notification.reference_id}`)
        return
      }

      if (notification.reference_type === "question") {
        navigate("/employee-questions")
        return
      }

      if (notification.reference_type === "policy") {
        navigate("/assistant")
        return
      }

      navigate("/dashboard")
    } catch (err) {
      setNotificationError(
        err instanceof Error
          ? err.message
          : "Unable to update notification.",
      )
    }
  }

  // Mark all notifications as read
  async function handleMarkAllNotificationsRead() {
    try {
      setUpdatingNotifications(true)

      const response = await markAllNotificationsAsRead()

      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          is_read: true,
        })),
      )

      setUnreadCount(response.unread_count)
      setNotificationError("")
    } catch (err) {
      setNotificationError(
        err instanceof Error
          ? err.message
          : "Unable to mark notifications as read.",
      )
    } finally {
      setUpdatingNotifications(false)
    }
  }

  // Notification category icons
  function getNotificationIcon(type: string) {
    switch (type) {
      case "ticket":
        return <Ticket size={18} />

      case "question":
        return <MessageSquare size={18} />

      case "policy":
        return <FileText size={18} />

      default:
        return <Bell size={18} />
    }
  }

  // Format notification timestamps
  function formatNotificationTime(dateString: string) {
    const date = new Date(dateString)

    if (Number.isNaN(date.getTime())) {
      return "Recently"
    }

    const difference = Math.max(
      0,
      Date.now() - date.getTime(),
    )

    const minutes = Math.floor(difference / 60000)

    if (minutes < 1) return "Just now"
    if (minutes < 60) return `${minutes}m ago`

    const hours = Math.floor(minutes / 60)

    if (hours < 24) return `${hours}h ago`

    const days = Math.floor(hours / 24)

    if (days < 7) return `${days}d ago`

    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year:
        date.getFullYear() !== new Date().getFullYear()
          ? "numeric"
          : undefined,
    })
  }

  function handleLogout() {
    logoutUser()
    navigate("/login")
  }

  const firstName =
    user?.email.split("@")[0].split(/[._-]/)[0] || "Employee"

  return (
    <div className="employee-layout">
      <aside className="employee-sidebar">
        <div className="sidebar-brand">
          <span className="sidebar-brand-icon">
            <BrainCircuit size={24} />
          </span>
          <span>KnowledgeHub</span>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          <button
            type="button"
            className="sidebar-nav-item active sidebar-tooltip"
            data-tooltip="Dashboard"
            aria-label="Dashboard"
            onClick={() => navigate("/dashboard")}
          >
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            className="sidebar-nav-item sidebar-tooltip"
            data-tooltip="AI Assistant"
            aria-label="AI Assistant"
            onClick={() => navigate("/assistant")}
          >
            <Bot size={19} />
            <span>AI Assistant</span>
            <ArrowUpRight size={15} className="nav-arrow" />
          </button>

          <button
            type="button"
            className="sidebar-nav-item sidebar-tooltip"
            data-tooltip="Knowledge Resources"
            aria-label="Knowledge Resources"
            onClick={() => navigate("/knowledge-resources")}
          >
            <FileText size={19} />
            <span>Knowledge Resources</span>
            <ArrowUpRight size={15} className="nav-arrow" />
          </button>

          <button
            type="button"
            className="sidebar-nav-item sidebar-tooltip"
            data-tooltip="My Tickets"
            aria-label="My Tickets"
            onClick={() => navigate("/tickets")}
          >
            <Ticket size={19} />
            <span>My Tickets</span>
            <ArrowUpRight size={15} className="nav-arrow" />
          </button>

          <button
            type="button"
            className="sidebar-nav-item sidebar-tooltip"
            data-tooltip="Create Ticket"
            aria-label="Create Ticket"
            onClick={() => navigate("/tickets/create")}
          >
            <Plus size={19} />
            <span>Create Ticket</span>
            <ArrowUpRight size={15} className="nav-arrow" />
          </button>

          <button
            type="button"
            className="sidebar-nav-item sidebar-tooltip"
            data-tooltip="Questions & Feedback"
            aria-label="Questions and Feedback"
            onClick={() => navigate("/employee-questions")}
          >
            <MessageSquare size={19} />
            <span>Questions & Feedback</span>
            <ArrowUpRight size={15} className="nav-arrow" />
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-section-label">ACCOUNT</div>

          <ThemeSelector />

          <div className="sidebar-user">
            <div className="user-avatar">
              {firstName.charAt(0).toUpperCase()}
            </div>

            <div className="sidebar-user-info">
              <strong>{firstName}</strong>
              <span>Employee</span>
            </div>

            </div>

            <button
              type="button"
              className="employee-sidebar-logout-button"
              onClick={handleLogout}
              aria-label="Log out of KnowledgeHub"
            >
              <LogOut size={18} />
              <span>Log out</span>
            </button>
        </div>
      </aside>

      <main className="employee-main">
        <header className="employee-topbar">
          <div>
            <span className="breadcrumb">Workspace / Dashboard</span>
          </div>

          <div className="topbar-actions">
            <span className="topbar-role">Employee workspace</span>

            {/* Notification bell and dropdown */}
            <div className="notification-wrapper">
              <button
                type="button"
                className="notification-button"
                aria-label={`Notifications${
                  unreadCount > 0 ? `, ${unreadCount} unread` : ""
                }`}
                aria-expanded={showNotifications}
                aria-haspopup="dialog"
                onClick={() => {
                  const nextOpen = !showNotifications

                  setShowNotifications(nextOpen)

                  if (nextOpen) {
                    void loadNotifications()
                  }
                }}
              >
                <Bell size={19} />

                {unreadCount > 0 && (
                  <span className="notification-badge">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div
                  className="notification-dropdown"
                  role="dialog"
                  aria-label="Notifications"
                >
                  <div className="notification-dropdown-header">
                    <div>
                      <h3>Notifications</h3>
                      <p>
                        {unreadCount > 0
                          ? `${unreadCount} unread notification${
                              unreadCount === 1 ? "" : "s"
                            }`
                          : "You're all caught up"}
                      </p>
                    </div>

                    <button
                      type="button"
                      className="notification-close-button"
                      onClick={() => setShowNotifications(false)}
                      aria-label="Close notifications"
                    >
                      ×
                    </button>
                  </div>

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      className="notification-mark-all"
                      onClick={() =>
                        void handleMarkAllNotificationsRead()
                      }
                      disabled={updatingNotifications}
                    >
                      <CheckCheck size={15} />
                      {updatingNotifications
                        ? "Updating..."
                        : "Mark all as read"}
                    </button>
                  )}

                  {notificationError && (
                    <div className="notification-error">
                      <AlertCircle size={16} />
                      <span>{notificationError}</span>

                      <button
                        type="button"
                        onClick={() => void loadNotifications()}
                      >
                        Retry
                      </button>
                    </div>
                  )}

                  {loadingNotifications &&
                    notifications.length === 0 && (
                      <div className="notification-empty">
                        <div className="ticket-loading-spinner" />
                        <p>Loading notifications...</p>
                      </div>
                    )}

                  {!loadingNotifications &&
                    !notificationError &&
                    notifications.length === 0 && (
                      <div className="notification-empty">
                        <span className="notification-empty-icon">
                          <Bell size={25} />
                        </span>

                        <strong>No notifications yet</strong>

                        <p>
                          Updates about your tickets, questions, and
                          company policies will appear here.
                        </p>
                      </div>
                    )}

                  {notifications.length > 0 && (
                    <div className="notification-list">
                      {notifications.map((notification) => (
                        <button
                          type="button"
                          key={notification.id}
                          className={`notification-item ${
                            notification.is_read ? "read" : "unread"
                          }`}
                          onClick={() =>
                            void handleNotificationClick(notification)
                          }
                        >
                          <span
                            className={`notification-item-icon ${notification.notification_type}`}
                          >
                            {getNotificationIcon(
                              notification.notification_type,
                            )}
                          </span>

                          <span className="notification-item-content">
                            <span className="notification-item-title">
                              {notification.title}
                            </span>

                            <span className="notification-item-message">
                              {notification.message}
                            </span>

                            <span className="notification-item-time">
                              {formatNotificationTime(
                                notification.created_at,
                              )}
                            </span>
                          </span>

                          {!notification.is_read && (
                            <span className="notification-unread-dot" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="notification-dropdown-footer">
                    <button
                      type="button"
                      onClick={() => void loadNotifications()}
                    >
                      <RefreshCw size={14} />
                      Refresh notifications
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="dashboard-content">
          <section className="dashboard-welcome">
            <div>
              <div className="welcome-eyebrow">
                <Sparkles size={15} />
                YOUR WORKSPACE
              </div>

              <h1>Good day, {firstName}!</h1>

              <p>
                Welcome to KnowledgeHub. Find information, get AI-powered
                answers, and manage your support requests in one place.
              </p>

              <span className="welcome-email">{user?.email}</span>
            </div>

            <div className="welcome-art">
              <BrainCircuit size={82} strokeWidth={1.2} />
              <span className="art-orbit orbit-one" />
              <span className="art-orbit orbit-two" />
            </div>
          </section>

          <section className="dashboard-section">
            <div className="section-heading">
              <div>
                <h2>Your workspace</h2>
                <p>Choose what you would like to work on.</p>
              </div>
            </div>

            <div className="workspace-grid">
              <article
                className="workspace-card assistant-card"
                onClick={() => navigate("/assistant")}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    navigate("/assistant")
                  }
                }}
              >
                <div className="workspace-card-top">
                  <span className="workspace-icon assistant-icon">
                    <Bot size={23} />
                  </span>

                  <span className="feature-label">AI POWERED</span>
                </div>

                <h3>AI Assistant</h3>

                <p>
                  Ask questions about company policies, procedures, and
                  internal documentation using the company knowledge base.
                </p>

                <div className="workspace-card-footer">
                  <span>Start a conversation</span>
                  <ArrowUpRight size={18} />
                </div>
              </article>

              <article
                className="workspace-card knowledge-resources-card"
                onClick={() => navigate("/knowledge-resources")}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    navigate("/knowledge-resources")
                  }
                }}
              >
                <div className="workspace-card-top">
                  <span className="workspace-icon employee-resources-icon">
                    <FileText size={23} />
                  </span>

                  <span className="feature-label">YOUR DOCUMENTS</span>
                </div>

                <h3>Knowledge Resources</h3>

                <p>
                  Upload your own documents, generate summaries, and
                  chat with your files in your private AI workspace.
                </p>

                <div className="workspace-card-footer">
                  <span>Manage your documents</span>
                  <ArrowUpRight size={18} />
                </div>
              </article>

              <article
                className="workspace-card tickets-card"
                onClick={() => navigate("/tickets")}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    navigate("/tickets")
                  }
                }}
              >
                <div className="workspace-card-top">
                  <span className="workspace-icon tickets-icon">
                    <Ticket size={23} />
                  </span>

                  <span className="feature-label">SUPPORT</span>
                </div>

                <h3>Support Tickets</h3>

                <p>
                  Raise a support request, review its details, and track
                  the status of your submitted tickets.
                </p>

                <div className="workspace-card-footer">
                  <span>View your support requests</span>
                  <ArrowUpRight size={18} />
                </div>
              </article>
            </div>
          </section>

          <section className="dashboard-lower-grid">
            <div className="dashboard-panel">
              <div className="panel-heading">
                <div>
                  <h2>Recent requests</h2>
                  <p>Your latest support activity will appear here.</p>
                </div>

                <button
                  className="ticket-refresh-button"
                  onClick={() => void loadRecentTickets()}
                  disabled={loadingTickets}
                  title="Refresh recent requests"
                  aria-label="Refresh recent requests"
                >
                  <RefreshCw size={17} />
                </button>
              </div>

              {loadingTickets && (
                <div className="my-tickets-state">
                  <div className="ticket-loading-spinner" />
                  <p>Loading recent requests...</p>
                </div>
              )}

              {!loadingTickets && ticketError && (
                <div className="my-tickets-error">
                  <AlertCircle size={21} />

                  <div>
                    <strong>Unable to load requests</strong>
                    <p>{ticketError}</p>

                    <button onClick={() => void loadRecentTickets()}>
                      Try again
                    </button>
                  </div>
                </div>
              )}

              {!loadingTickets &&
                !ticketError &&
                tickets.length === 0 && (
                  <div className="empty-state">
                    <span className="empty-state-icon">
                      <Clock3 size={25} />
                    </span>

                    <strong>No requests to display</strong>

                    <p>
                      Once you create a support ticket, its status and
                      details will appear here.
                    </p>
                  </div>
                )}

              {!loadingTickets &&
                !ticketError &&
                tickets.length > 0 && (
                  <div className="recent-ticket-list">
                    {tickets.slice(0, 3).map((ticket) => {
                      const statusInfo = getTicketStatusInfo(ticket.status)

                      return (
                        <article
                          key={ticket.ticket_id}
                          className="my-ticket-card"
                          onClick={() =>
                            navigate(`/tickets/${ticket.ticket_id}`)
                          }
                          onKeyDown={(event) => {
                            if (
                              event.key === "Enter" ||
                              event.key === " "
                            ) {
                              event.preventDefault()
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

                    <button
                      className="ticket-refresh-button"
                      onClick={() => navigate("/tickets")}
                    >
                      View all requests
                      <ArrowRight size={16} />
                    </button>
                  </div>
                )}
            </div>

            <div className="dashboard-panel help-panel">
              <div className="panel-heading">
                <div>
                  <h2>Need assistance?</h2>
                  <p>We're here to help you.</p>
                </div>

                <Sparkles size={20} />
              </div>

              <div className="help-panel-content">
                <p>
                  Have a question or need help? Choose the option that
                  best suits your needs.
                </p>

                <button
                  type="button"
                  className="help-action-button"
                  onClick={() => navigate("/assistant")}
                >
                  <span className="help-action-icon">
                    <Bot size={19} />
                  </span>

                  <span>
                    <strong>Ask AI Assistant</strong>
                    <small>Get instant answers to your questions.</small>
                  </span>

                  <ArrowUpRight size={18} />
                </button>

                <button
                  type="button"
                  className="help-action-button"
                  onClick={() => navigate("/employee-questions")}
                >
                  <span className="help-action-icon">
                    <MessageSquare size={19} />
                  </span>

                  <span>
                    <strong>Questions & Feedback</strong>
                    <small>
                      Send questions or feedback to the admin team.
                    </small>
                  </span>

                  <ArrowUpRight size={18} />
                </button>
              </div>
            </div>
          </section>

          <footer className="dashboard-footer">
            KnowledgeHub · Employee workspace
          </footer>
        </div>
      </main>
    </div>
  )
}

export default EmployeeDashboard
