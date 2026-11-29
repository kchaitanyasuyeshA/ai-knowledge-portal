import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock3,
  Download,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react"

import { useAuth } from "../context/AuthContext"
import {
  downloadAdminCompanyPolicy,
  getAdminCompanyPolicies,
  publishCompanyPolicy,
  uploadCompanyPolicy,
} from "../api/companyPolicies"

import type {
  CompanyPolicy,
  PolicyPublicationStatus,
} from "../types/companyPolicy"

type StatusFilter = "all" | PolicyPublicationStatus

function formatDate(value: string | null): string {
  if (!value) return "�"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return "�"

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function formatFileSize(bytes: number | null): string {
  if (bytes === null || bytes === undefined) return "�"
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return "Something went wrong. Please try again."
}

function StatusBadge({
  status,
}: {
  status: PolicyPublicationStatus
}) {
  const statusConfig = {
    processing: {
      label: "Processing",
      className: "processing",
      icon: <Clock3 size={14} />,
    },
    ready: {
      label: "Ready to publish",
      className: "ready",
      icon: <CheckCircle2 size={14} />,
    },
    published: {
      label: "Published",
      className: "published",
      icon: <CheckCircle2 size={14} />,
    },
    failed: {
      label: "Failed",
      className: "failed",
      icon: <AlertCircle size={14} />,
    },
  }

  const config = statusConfig[status]

  return (
    <span className={`company-policy-status ${config.className}`}>
      {config.icon}
      {config.label}
    </span>
  )
}

export default function AdminCompanyPolicies() {
  const { logoutUser } = useAuth()
  const navigate = useNavigate()

  const [policies, setPolicies] = useState<CompanyPolicy[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("all")

  const [title, setTitle] = useState("")
  const [version, setVersion] = useState("")
  const [category, setCategory] = useState("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const [uploading, setUploading] = useState(false)
  const [actionPolicyId, setActionPolicyId] = useState<string | null>(null)

  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const loadPolicies = useCallback(async (showRefresh = false) => {
    if (showRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }

    setError("")

    try {
      const response = await getAdminCompanyPolicies()
      setPolicies(response.policies)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void loadPolicies()
  }, [loadPolicies])

  const filteredPolicies = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return policies.filter((policy) => {
      const matchesSearch =
        !normalizedSearch ||
        policy.title.toLowerCase().includes(normalizedSearch) ||
        policy.version.toLowerCase().includes(normalizedSearch) ||
        policy.file_name.toLowerCase().includes(normalizedSearch) ||
        (policy.policy_category || "")
          .toLowerCase()
          .includes(normalizedSearch)

      const matchesStatus =
        statusFilter === "all" ||
        policy.publication_status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [policies, search, statusFilter])

  const counts = useMemo(() => ({
    total: policies.length,
    published: policies.filter(
      (policy) => policy.publication_status === "published",
    ).length,
    ready: policies.filter(
      (policy) => policy.publication_status === "ready",
    ).length,
    failed: policies.filter(
      (policy) => policy.publication_status === "failed",
    ).length,
  }), [policies])

  const handleUpload = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    setError("")
    setSuccess("")

    if (!title.trim() || !version.trim()) {
      setError("Please enter the policy title and version.")
      return
    }

    if (!selectedFile) {
      setError("Please select a policy file to upload.")
      return
    }

    const allowedExtensions = [".pdf", ".docx", ".txt"]
    const fileName = selectedFile.name.toLowerCase()

    if (!allowedExtensions.some((extension) =>
      fileName.endsWith(extension)
    )) {
      setError("Only PDF, DOCX and TXT files are supported.")
      return
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("The maximum permitted file size is 10 MB.")
      return
    }

    const formData = new FormData()
    formData.append("title", title.trim())
    formData.append("version", version.trim())
    formData.append("file", selectedFile)

    if (category.trim()) {
      formData.append("policy_category", category.trim())
    }

    setUploading(true)

    try {
      const uploadedPolicy = await uploadCompanyPolicy(formData)

      setTitle("")
      setVersion("")
      setCategory("")
      setSelectedFile(null)

      const fileInput = document.getElementById(
        "company-policy-file",
      ) as HTMLInputElement | null

      if (fileInput) fileInput.value = ""

      if (uploadedPolicy.publication_status === "ready") {
        setSuccess(
          "Policy uploaded and processed successfully. It is ready to publish.",
        )
      } else if (uploadedPolicy.publication_status === "failed") {
        setError(
          "The policy file was uploaded, but processing failed. Check its status below.",
        )
      } else {
        setSuccess("Policy upload completed.")
      }

      await loadPolicies(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  const handlePublish = async (policyId: string) => {
    setError("")
    setSuccess("")
    setActionPolicyId(policyId)

    try {
      await publishCompanyPolicy(policyId)
      setSuccess(
        "Company policy published successfully. Employees can now access it.",
      )
      await loadPolicies(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setActionPolicyId(null)
    }
  }

  const handleDownload = async (policy: CompanyPolicy) => {
    setError("")
    setSuccess("")
    setActionPolicyId(policy.id)

    try {
      await downloadAdminCompanyPolicy(policy)
      setSuccess(`Download started for "${policy.file_name}".`)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setActionPolicyId(null)
    }
  }

  const handleLogout = () => {
    logoutUser()
    navigate("/login")
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-icon">
            <ShieldCheck size={23} />
          </div>
          <div>
            <h2>KnowledgeHub</h2>
            <span>Administration</span>
          </div>
        </div>

        <div className="admin-sidebar-label">WORKSPACE</div>

        <nav className="admin-nav">
          <Link to="/admin" className="admin-nav-link">
            <LayoutDashboard size={18} />
            <span>Overview</span>
          </Link>

          <Link to="/admin/documents" className="admin-nav-link">
            <FileText size={18} />
            <span>Manage Documents</span>
          </Link>

          <Link
            to="/admin/company-policies"
            className="admin-nav-link active"
          >
            <ShieldCheck size={18} />
            <span>Company Policies</span>
          </Link>

          <Link
            to="/admin/employee-documents"
            className="admin-nav-link"
          >
            <Users size={18} />
            <span>Employee Uploads</span>
          </Link>

          <Link to="/admin/tickets" className="admin-nav-link">
            <MessageSquare size={18} />
            <span>Employee Tickets</span>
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

        <div className="admin-sidebar-bottom">
          <button
            type="button"
            className="admin-logout-button"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <h1>Company Policies</h1>
            <p>
              Upload, process and publish official company policies
              for employees.
            </p>
          </div>

          <button
            type="button"
            className="admin-refresh-button"
            onClick={() => void loadPolicies(true)}
            disabled={refreshing}
          >
            <RefreshCw
              size={16}
              className={refreshing ? "company-policy-spinning" : ""}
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

        {success && (
          <div className="company-policy-success" role="status">
            <CheckCircle2 size={18} />
            <span>{success}</span>
          </div>
        )}

        <section className="company-policy-stats">
          <div className="company-policy-stat-card">
            <span>Total Policies</span>
            <strong>{counts.total}</strong>
          </div>

          <div className="company-policy-stat-card">
            <span>Published</span>
            <strong>{counts.published}</strong>
          </div>

          <div className="company-policy-stat-card">
            <span>Ready to Publish</span>
            <strong>{counts.ready}</strong>
          </div>

          <div className="company-policy-stat-card">
            <span>Processing Failed</span>
            <strong>{counts.failed}</strong>
          </div>
        </section>

        <section className="company-policy-upload-panel">
          <div className="company-policy-panel-heading">
            <div>
              <h2>Upload a Company Policy</h2>
              <p>
                Upload a PDF, DOCX or TXT file. The system will extract
                its content and prepare it for AI-assisted retrieval.
              </p>
            </div>
            <Upload size={22} />
          </div>

          <form onSubmit={handleUpload}>
            <div className="company-policy-form-grid">
              <label className="company-policy-field">
                <span>Policy Title *</span>
                <input
                  type="text"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Employee Leave Policy"
                  required
                  maxLength={255}
                />
              </label>

              <label className="company-policy-field">
                <span>Version *</span>
                <input
                  type="text"
                  value={version}
                  onChange={(event) => setVersion(event.target.value)}
                  placeholder="e.g. 1.0"
                  required
                  maxLength={50}
                />
              </label>

              <label className="company-policy-field">
                <span>Policy Category</span>
                <input
                  type="text"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  placeholder="e.g. Human Resources"
                  maxLength={100}
                />
              </label>

              <label className="company-policy-field">
                <span>Policy File *</span>
                <input
                  id="company-policy-file"
                  type="file"
                  accept=".pdf,.docx,.txt"
                  onChange={(event) =>
                    setSelectedFile(event.target.files?.[0] || null)
                  }
                  required
                />
                <small>PDF, DOCX or TXT � Maximum 10 MB</small>
              </label>
            </div>

            {selectedFile && (
              <div className="company-policy-selected-file">
                <FileText size={17} />
                <span>{selectedFile.name}</span>
                <span>{formatFileSize(selectedFile.size)}</span>
              </div>
            )}

            <div className="company-policy-form-actions">
              <button
                type="submit"
                className="company-policy-primary-button"
                disabled={uploading}
              >
                <Upload size={16} />
                {uploading ? "Uploading and processing..." : "Upload Policy"}
              </button>
            </div>
          </form>
        </section>

        <section className="company-policy-list-panel">
          <div className="company-policy-list-heading">
            <div>
              <h2>Uploaded Policies</h2>
              <p>
                Review processing results and publish policies when ready.
              </p>
            </div>
            <span>{filteredPolicies.length} policies</span>
          </div>

          <div className="company-policy-filters">
            <div className="company-policy-search">
              <Search size={17} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search policies..."
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilter)
              }
              aria-label="Filter policies by status"
            >
              <option value="all">All statuses</option>
              <option value="processing">Processing</option>
              <option value="ready">Ready to publish</option>
              <option value="published">Published</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          {loading ? (
            <div className="company-policy-empty">
              Loading company policies...
            </div>
          ) : filteredPolicies.length === 0 ? (
            <div className="company-policy-empty">
              <FileText size={30} />
              <strong>No company policies found</strong>
              <span>
                Upload a policy or change your search and filters.
              </span>
            </div>
          ) : (
            <div className="admin-table-scroll">
              <table className="admin-data-table">
                <thead>
                  <tr>
                    <th>Policy</th>
                    <th>Version</th>
                    <th>Category</th>
                    <th>File</th>
                    <th>Status</th>
                    <th>Uploaded</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredPolicies.map((policy) => (
                    <tr key={policy.id}>
                      <td>
                        <div className="admin-document-name">
                          <div className="admin-document-icon">
                            <FileText size={17} />
                          </div>
                          <div>
                            <strong>{policy.title}</strong>
                            <small>{policy.document_id}</small>
                          </div>
                        </div>
                      </td>

                      <td>{policy.version}</td>
                      <td>{policy.policy_category || "�"}</td>

                      <td>
                        <div className="company-policy-file-cell">
                          <span>{policy.file_name}</span>
                          <small>
                            {formatFileSize(policy.file_size_bytes)}
                          </small>
                        </div>
                      </td>

                      <td>
                        <StatusBadge status={policy.publication_status} />
                      </td>

                      <td>{formatDate(policy.created_at)}</td>

                      <td>
                        <div className="company-policy-row-actions">
                          {policy.publication_status === "ready" && (
                            <button
                              type="button"
                              className="company-policy-publish-button"
                              onClick={() => void handlePublish(policy.id)}
                              disabled={actionPolicyId === policy.id}
                            >
                              <CheckCircle2 size={15} />
                              Publish
                            </button>
                          )}

                          {policy.publication_status === "published" && (
                            <span className="company-policy-published-label">
                              Published
                            </span>
                          )}

                          <button
                            type="button"
                            className="company-policy-download-button"
                            title="Download original policy"
                            aria-label={`Download ${policy.title}`}
                            onClick={() => void handleDownload(policy)}
                            disabled={actionPolicyId === policy.id}
                          >
                            <Download size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
