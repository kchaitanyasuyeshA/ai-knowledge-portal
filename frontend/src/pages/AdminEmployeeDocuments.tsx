
import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  Activity,
  AlertCircle,
  Download,
  Eye,
  FileText,
  Filter,
  LoaderCircle,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react"

import {
  getAdminEmployeeDocuments,
  getAdminEmployeeDocument,
  getAdminEmployeeDocumentContent,
  downloadAdminEmployeeDocument,
} from "../api/adminEmployeeDocuments"

import { ApiError } from "../api/client"
import { useAuth } from "../context/AuthContext"

import type { AdminEmployeeDocument } from "../types/adminEmployeeDocument"

import "./AdminEmployeeDocuments.css"

function AdminEmployeeDocuments() {
  const { user, logoutUser } = useAuth()
  const navigate = useNavigate()

  const [documents, setDocuments] = useState<AdminEmployeeDocument[]>([])
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")

  const [selectedDocument, setSelectedDocument] =
    useState<AdminEmployeeDocument | null>(null)

  const [documentContent, setDocumentContent] = useState("")
  const [isDetailsLoading, setIsDetailsLoading] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [actionError, setActionError] = useState("")

  const loadDocuments = useCallback(async () => {
    setIsLoading(true)
    setError("")

    try {
      const response = await getAdminEmployeeDocuments(50, 0)
      setDocuments(response.documents)
      setTotal(response.total)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load employee uploads.",
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDocuments()
  }, [loadDocuments])

  const filteredDocuments = useMemo(() => {
    const query = search.trim().toLowerCase()

    return documents.filter((document) => {
      const matchesSearch =
        !query ||
        document.owner_email.toLowerCase().includes(query) ||
        document.original_filename.toLowerCase().includes(query)

      const matchesStatus =
        statusFilter === "all" ||
        document.status.toLowerCase() === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [documents, search, statusFilter])

  async function openDocument(document: AdminEmployeeDocument) {
    setSelectedDocument(document)
    setDocumentContent("")
    setActionError("")
    setIsDetailsLoading(true)

    try {
      const [details, content] = await Promise.all([
        getAdminEmployeeDocument(document.id),
        getAdminEmployeeDocumentContent(document.id),
      ])

      setSelectedDocument(details)
      setDocumentContent(content.content)
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Unable to load document details.",
      )
    } finally {
      setIsDetailsLoading(false)
    }
  }

  async function handleDownload(document: AdminEmployeeDocument) {
    setIsDownloading(true)
    setActionError("")

    try {
      await downloadAdminEmployeeDocument(document)
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to download the original document.",
      )
    } finally {
      setIsDownloading(false)
    }
  }

  function closeDetails() {
    if (isDetailsLoading || isDownloading) return

    setSelectedDocument(null)
    setDocumentContent("")
    setActionError("")
  }

  function handleLogout() {
    logoutUser()
    navigate("/login", { replace: true })
  }

  function formatDate(value: string) {
    return new Date(value).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  function formatFileSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }

  function statusClass(status: string) {
    const value = status.toLowerCase()

    if (value === "ready" || value === "completed") return "ready"
    if (value === "failed" || value === "error") return "failed"

    return "processing"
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
            <FileText size={18} />
            <span>Overview</span>
          </Link>

          <Link to="/admin/documents" className="admin-nav-link">
            <FileText size={18} />
            <span>Documents</span>
          </Link>

          <Link
            to="/admin/employee-documents"
            className="admin-nav-link active"
          >
            <Users size={18} />
            <span>Employee Uploads</span>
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
              Administration / Employee Uploads
            </div>

            <h1>Employee Uploaded Documents</h1>

            <p>
              View documents uploaded by employees and inspect their contents.
            </p>
          </div>

          <button
            type="button"
            className="admin-refresh-button"
            onClick={() => void loadDocuments()}
            disabled={isLoading}
          >
            <RefreshCw
              size={16}
              className={isLoading ? "admin-spin" : ""}
            />
            Refresh
          </button>
        </header>

        <section className="admin-document-summary">
          <div>
            <span className="admin-summary-label">Total uploads</span>
            <strong>{isLoading ? "—" : total}</strong>
          </div>

          <div>
            <span className="admin-summary-label">Ready</span>
            <strong className="admin-summary-green">
              {isLoading
                ? "—"
                : documents.filter(
                    (item) => statusClass(item.status) === "ready",
                  ).length}
            </strong>
          </div>

          <div>
            <span className="admin-summary-label">Processing</span>
            <strong>
              {isLoading
                ? "—"
                : documents.filter(
                    (item) => statusClass(item.status) === "processing",
                  ).length}
            </strong>
          </div>

          <div>
            <span className="admin-summary-label">Failed</span>
            <strong className="admin-summary-orange">
              {isLoading
                ? "—"
                : documents.filter(
                    (item) => statusClass(item.status) === "failed",
                  ).length}
            </strong>
          </div>
        </section>

        <section className="admin-table-panel">
          <div className="admin-table-heading">
            <div>
              <h2>Employee uploads</h2>
              <p>
                Review the uploader, document details, and processing status.
              </p>
            </div>

            <span className="admin-result-count">
              {filteredDocuments.length} shown / {total} total
            </span>
          </div>

          <div className="admin-document-filters">
            <div className="admin-search-wrap">
              <Search size={17} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search employee email or filename..."
              />
            </div>

            <label className="admin-filter-control">
              <Filter size={15} />
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter by processing status"
              >
                <option value="all">All statuses</option>
                <option value="ready">Ready</option>
                <option value="processing">Processing</option>
                <option value="failed">Failed</option>
              </select>
            </label>
          </div>

          {error && (
            <div className="admin-error-banner" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>

              <button
                type="button"
                onClick={() => void loadDocuments()}
              >
                Retry
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="admin-table-state">
              <LoaderCircle className="admin-spin" size={25} />
              <span>Loading employee uploads...</span>
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="admin-table-state">
              <FileText size={30} />
              <strong>No employee uploads found</strong>
              <span>
                {documents.length === 0
                  ? "Employees have not uploaded any documents yet."
                  : "Try changing your search or status filter."}
              </span>
            </div>
          ) : (
            <div className="admin-table-scroll">
              <table className="admin-data-table">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Uploaded by</th>
                    <th>File size</th>
                    <th>Status</th>
                    <th>Uploaded on</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredDocuments.map((document) => (
                    <tr key={document.id}>
                      <td>
                        <div className="admin-document-name">
                          <span className="admin-document-icon">
                            <FileText size={18} />
                          </span>

                          <div>
                            <strong>{document.original_filename}</strong>
                            <span>{document.content_type}</span>
                          </div>
                        </div>
                      </td>

                      <td>{document.owner_email}</td>
                      <td>{formatFileSize(document.file_size)}</td>

                      <td>
                        <span
                          className={`admin-status-badge ${statusClass(
                            document.status,
                          )}`}
                        >
                          <span />
                          {document.status}
                        </span>
                      </td>

                      <td>{formatDate(document.created_at)}</td>

                      <td>
                        <button
                          type="button"
                          className="admin-view-button"
                          onClick={() => void openDocument(document)}
                        >
                          <Eye size={15} />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </section>

      {selectedDocument && (
        <div
          className="admin-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDetails()
          }}
        >
          <section
            className="admin-document-modal admin-employee-document-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-document-title"
          >
            <header className="admin-modal-header">
              <div>
                <span className="admin-eyebrow-dark">EMPLOYEE UPLOAD</span>
                <h2 id="employee-document-title">Document details</h2>
              </div>

              <button
                type="button"
                className="admin-modal-close"
                onClick={closeDetails}
                disabled={isDetailsLoading || isDownloading}
                aria-label="Close dialog"
              >
                <X size={19} />
              </button>
            </header>

            {isDetailsLoading ? (
              <div className="admin-table-state">
                <LoaderCircle className="admin-spin" size={25} />
                <span>Loading document and content...</span>
              </div>
            ) : (
              <>
                <div className="admin-modal-document">
                  <span className="admin-document-icon large">
                    <FileText size={23} />
                  </span>

                  <div>
                    <strong>{selectedDocument.original_filename}</strong>
                    <span>{selectedDocument.content_type}</span>
                  </div>
                </div>

                <div className="admin-employee-owner">
                  <span>Uploaded by</span>
                  <strong>{selectedDocument.owner_email}</strong>
                </div>

                <div className="admin-document-metadata">
                  <div>
                    <span>File size</span>
                    <strong>
                      {formatFileSize(selectedDocument.file_size)}
                    </strong>
                  </div>

                  <div>
                    <span>Uploaded</span>
                    <strong>
                      {formatDate(selectedDocument.created_at)}
                    </strong>
                  </div>

                  <div>
                    <span>Status</span>
                    <strong>{selectedDocument.status}</strong>
                  </div>

                  <div>
                    <span>Processed</span>
                    <strong>
                      {selectedDocument.processed_at
                        ? formatDate(selectedDocument.processed_at)
                        : "Not yet processed"}
                    </strong>
                  </div>
                </div>

                {selectedDocument.error_message && (
                  <div className="admin-inline-message error">
                    <AlertCircle size={16} />
                    {selectedDocument.error_message}
                  </div>
                )}

                <div className="admin-modal-divider" />

                <section className="admin-employee-content-section">
                  <h3>AI-generated summary</h3>
                  <div className="admin-employee-content">
                    {selectedDocument.summary || "No summary is available."}
                  </div>
                </section>

                <section className="admin-employee-content-section">
                  <h3>Extracted document content</h3>
                  <div className="admin-employee-content admin-employee-raw-content">
                    {documentContent ||
                      "No extracted content is available."}
                  </div>
                </section>

                {actionError && (
                  <div className="admin-inline-message error" role="alert">
                    <AlertCircle size={16} />
                    {actionError}
                  </div>
                )}

                <footer className="admin-modal-actions">
                  <button
                    type="button"
                    className="admin-secondary-button"
                    onClick={closeDetails}
                    disabled={isDownloading}
                  >
                    Close
                  </button>

                  <button
                    type="button"
                    className="admin-save-button"
                    onClick={() => void handleDownload(selectedDocument)}
                    disabled={isDownloading}
                  >
                    {isDownloading ? (
                      <LoaderCircle size={16} className="admin-spin" />
                    ) : (
                      <Download size={16} />
                    )}
                    Download original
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

export default AdminEmployeeDocuments
