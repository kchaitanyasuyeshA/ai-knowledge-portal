import { useCallback, useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  Activity,
  AlertCircle,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react"

import {
  getAdminEmployeeQuestion,
  getAdminEmployeeQuestions,
  respondToEmployeeQuestion,
  updateEmployeeQuestionStatus,
} from "../api/employeeQuestions"
import { ApiError } from "../api/client"
import { useAuth } from "../context/AuthContext"
import type {
  AdminEmployeeQuestionDetail,
  AdminEmployeeQuestionListItem,
} from "../types/employeeQuestion"

const STATUS_OPTIONS: {
  value: "submitted" | "under_review" | "closed"
  label: string
}[] = [
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under Review" },
  { value: "closed", label: "Closed" },
]

function formatStatus(status: string) {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

function AdminEmployeeQuestions() {
  const {logoutUser } = useAuth()
  const navigate = useNavigate()

  const [questions, setQuestions] = useState<
    AdminEmployeeQuestionListItem[]
  >([])
  const [total, setTotal] = useState(0)
  const [selectedQuestion, setSelectedQuestion] =
    useState<AdminEmployeeQuestionDetail | null>(null)
  const [selectedStatus, setSelectedStatus] =
    useState<"submitted" | "under_review" | "closed">("submitted")
  const [response, setResponse] = useState("")

  const [isLoading, setIsLoading] = useState(true)
  const [isDetailLoading, setIsDetailLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState("")
  const [actionMessage, setActionMessage] = useState("")
  const [lastHttpStatus, setLastHttpStatus] = useState<number | null>(null)
  const [lastChecked, setLastChecked] = useState<string | null>(null)
  const [diagnosticError, setDiagnosticError] = useState("")
  const [isChecking, setIsChecking] = useState(false)
  const loadQuestions = useCallback(async () => {
    setError("")
    setIsChecking(true)

    try {
      const result = await getAdminEmployeeQuestions(
        {
          limit: 100,
          offset: 0,
        },
        (status) => setLastHttpStatus(status),
      )

      setQuestions(result.questions)
      setTotal(result.total)
      setDiagnosticError("")
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to load employee questions."

      if (err instanceof ApiError && err.status === 0) {
        setLastHttpStatus(0)
      } else if (!(err instanceof ApiError)) {
        setLastHttpStatus(0)
      }

      setDiagnosticError(message)
      setError(message)
    } finally {
      setLastChecked(new Date().toISOString())
      setIsChecking(false)
      setIsLoading(false)
    }
  }, [])

  const openQuestion = useCallback(async (questionId: string) => {
    setIsDetailLoading(true)
    setError("")
    setActionMessage("")

    try {
      const result = await getAdminEmployeeQuestion(questionId)

      setSelectedQuestion(result)
      setSelectedStatus(
        result.status === "submitted" ||
          result.status === "under_review" ||
          result.status === "closed"
          ? result.status
          : "submitted",
      )
      setResponse(result.admin_response ?? "")
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load the selected question.",
      )
    } finally {
      setIsDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadQuestions()

    const intervalId = window.setInterval(() => {
      void loadQuestions()
    }, 10000)

    return () => window.clearInterval(intervalId)
  }, [loadQuestions])

  async function handleSendResponse() {
    if (!selectedQuestion || response.trim().length < 2) {
      setError("Please enter a response before submitting.")
      return
    }

    setIsSaving(true)
    setError("")
    setActionMessage("")

    try {
      const updated = await respondToEmployeeQuestion(
        selectedQuestion.question_id,
        { response: response.trim() },
      )

      setSelectedQuestion(updated)
      setSelectedStatus("submitted")
      setActionMessage("Your response has been sent to the employee.")
      await loadQuestions()
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to send the response.",
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleStatusUpdate() {
    if (!selectedQuestion) return

    setIsSaving(true)
    setError("")
    setActionMessage("")

    try {
      const updated = await updateEmployeeQuestionStatus(
        selectedQuestion.question_id,
        { status: selectedStatus },
      )

      setSelectedQuestion(updated)
      setActionMessage("Question status updated successfully.")
      await loadQuestions()
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to update the question status.",
      )
    } finally {
      setIsSaving(false)
    }
  }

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
          <Link to="/admin" className="admin-nav-link">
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

          <Link to="/admin/tickets" className="admin-nav-link">
            <MessageSquare size={18} />
            <span>Employee Tickets</span>
          </Link>

          <Link
            to="/admin/employee-questions"
            className="admin-nav-link active"
          >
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
            <p className="admin-eyebrow">EMPLOYEE COMMUNICATION</p>
            <h1>Employee Questions</h1>
            <p>Review employee questions, feedback, and suggestions.</p>
          </div>

          <button
            type="button"
            className="admin-refresh-button"
            onClick={() => void loadQuestions()}
            disabled={isLoading}
          >
            <RefreshCw size={16} />
            <span>{isLoading ? "Refreshing..." : "Refresh"}</span>
          </button>
        </header>

        {error && (
          <div className="admin-error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {actionMessage && (
          <div className="admin-success" role="status">
            {actionMessage}
          </div>
        )}

        <section className="admin-questions-diagnostic" aria-label="Employee Questions API diagnostics">
          <div className="admin-questions-diagnostic-header">
            <div>
              <h2>API Connection Diagnostics</h2>
              <p>Live status of the employee submissions endpoint.</p>
            </div>
            <span
              className={`admin-questions-diagnostic-status ${
                isChecking
                  ? "is-checking"
                  : lastHttpStatus !== null &&
                      lastHttpStatus >= 200 &&
                      lastHttpStatus < 300
                    ? "is-connected"
                    : "is-failed"
              }`}
            >
              <span className="admin-questions-diagnostic-dot" />
              {isChecking
                ? "Checking..."
                : lastHttpStatus === null
                  ? "Not checked"
                  : lastHttpStatus >= 200 && lastHttpStatus < 300
                    ? "Connected"
                    : lastHttpStatus === 0
                      ? "No response"
                      : "Request failed"}
            </span>
          </div>

          <div className="admin-questions-diagnostic-grid">
            <div className="admin-questions-diagnostic-item">
              <span>HTTP response</span>
              <strong>
                {lastHttpStatus === null
                  ? "—"
                  : lastHttpStatus === 0
                    ? "No HTTP response"
                    : `${lastHttpStatus} ${
                        lastHttpStatus >= 200 && lastHttpStatus < 300
                          ? "OK"
                          : "Error"
                      }`}
              </strong>
            </div>

            <div className="admin-questions-diagnostic-item">
              <span>Backend total</span>
              <strong>{total}</strong>
            </div>

            <div className="admin-questions-diagnostic-item">
              <span>Frontend loaded</span>
              <strong>{questions.length}</strong>
            </div>

            <div className="admin-questions-diagnostic-item">
              <span>Last checked</span>
              <strong>
                {lastChecked
                  ? new Date(lastChecked).toLocaleTimeString("en-IN")
                  : "Waiting for first check"}
              </strong>
            </div>
          </div>

          <div
            className={`admin-questions-diagnostic-message ${
              diagnosticError ? "has-error" : ""
            }`}
            role="status"
          >
            {diagnosticError
              ? `Diagnostic error: ${diagnosticError}`
              : isChecking
                ? "Contacting the employee questions API..."
                : lastHttpStatus !== null &&
                    lastHttpStatus >= 200 &&
                    lastHttpStatus < 300
                  ? "The API responded successfully. A total of zero means no submissions are currently stored; it does not indicate a connection failure."
                  : lastHttpStatus === 0
                    ? "The frontend could not receive an HTTP response. Check whether the backend is running and reachable."
                    : "Waiting for the first API response."}
          </div>
        </section>

        <div className="admin-questions-summary">
          <strong>{total}</strong>
          <span>Total employee submissions</span>
        </div>

        <div className="admin-questions-workspace">
          <section className="admin-questions-list">
            <div className="admin-questions-panel-heading">
              <div>
                <h2>Submissions</h2>
                <p>Select a submission to review it.</p>
              </div>
              <span>{questions.length}</span>
            </div>

            {isLoading ? (
              <div className="admin-questions-empty">
                Loading employee questions...
              </div>
            ) : questions.length === 0 ? (
              <div className="admin-questions-empty">
                No employee questions have been submitted yet.
              </div>
            ) : (
              <div className="admin-questions-items">
                {questions.map((question) => (
                  <button
                    type="button"
                    key={question.question_id}
                    className={`admin-question-item ${
                      selectedQuestion?.question_id === question.question_id
                        ? "selected"
                        : ""
                    }`}
                    onClick={() => void openQuestion(question.question_id)}
                  >
                    <span className="admin-question-item-top">
                      <strong>{question.subject}</strong>
                      <span className={`question-status ${question.status}`}>
                        {formatStatus(question.status)}
                      </span>
                    </span>

                    <span className="admin-question-email">
                      {question.employee_email}
                    </span>

                    <span className="admin-question-item-bottom">
                      <span>{formatStatus(question.category)}</span>
                      <span>{formatDate(question.created_at)}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="admin-questions-detail">
            {!selectedQuestion ? (
              <div className="admin-questions-empty detail-empty">
                <MessageSquare size={32} />
                <h2>Review a submission</h2>
                <p>
                  Select an employee submission from the list to view its
                  details and send a response.
                </p>
              </div>
            ) : isDetailLoading ? (
              <div className="admin-questions-empty">
                Loading submission details...
              </div>
            ) : (
              <>
                <div className="admin-questions-panel-heading">
                  <div>
                    <p className="admin-eyebrow">SUBMISSION DETAILS</p>
                    <h2>{selectedQuestion.subject}</h2>
                  </div>
                  <span className={`question-status ${selectedQuestion.status}`}>
                    {formatStatus(selectedQuestion.status)}
                  </span>
                </div>

                <div className="admin-question-detail-content">
                  <div className="admin-question-meta">
                    <div>
                      <span>Employee</span>
                      <strong>{selectedQuestion.employee_email}</strong>
                    </div>
                    <div>
                      <span>Category</span>
                      <strong>{formatStatus(selectedQuestion.category)}</strong>
                    </div>
                    <div>
                      <span>Submitted</span>
                      <strong>{formatDate(selectedQuestion.created_at)}</strong>
                    </div>
                  </div>

                  <div className="admin-question-message">
                    <h3>Employee Message</h3>
                    <p>{selectedQuestion.message}</p>
                  </div>

                  {selectedQuestion.admin_response && (
                    <div className="admin-question-existing-response">
                      <h3>Previous Admin Response</h3>
                      <p>{selectedQuestion.admin_response}</p>
                      {selectedQuestion.responded_at && (
                        <span>
                          Responded on {formatDate(selectedQuestion.responded_at)}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="admin-question-form">
                    <label htmlFor="employee-question-response">
                      Your Response
                    </label>
                    <textarea
                      id="employee-question-response"
                      value={response}
                      onChange={(event) => setResponse(event.target.value)}
                      placeholder="Write your response to the employee..."
                      rows={5}
                      maxLength={5000}
                    />

                    <button
                      type="button"
                      className="admin-question-primary-button"
                      onClick={() => void handleSendResponse()}
                      disabled={isSaving || response.trim().length < 2}
                    >
                      <Send size={16} />
                      {isSaving ? "Sending..." : "Send Response"}
                    </button>
                  </div>

                  <div className="admin-question-status-form">
                    <div>
                      <label htmlFor="employee-question-status">
                        Update Status
                      </label>
                      <select
                        id="employee-question-status"
                        value={selectedStatus}
                        onChange={(event) =>
                          setSelectedStatus(
                            event.target.value as
                              | "submitted"
                              | "under_review"
                              | "closed",
                          )
                        }
                      >
                        {STATUS_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      className="admin-question-secondary-button"
                      onClick={() => void handleStatusUpdate()}
                      disabled={isSaving}
                    >
                      {isSaving ? "Saving..." : "Update Status"}
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </section>
    </main>
  )
}

export default AdminEmployeeQuestions