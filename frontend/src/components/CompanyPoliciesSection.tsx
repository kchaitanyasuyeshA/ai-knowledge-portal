
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Download,
  FileText,
  Trash2,
  Search,
  Settings2,
  Upload,
  X,
} from "lucide-react"

import {
  downloadAdminCompanyPolicy,
  deleteAdminCompanyPolicy,
  getAdminCompanyPolicies,
  publishCompanyPolicy,
  updateAdminCompanyPolicy,
  uploadCompanyPolicy,
} from "../api/companyPolicies"

import type {
  CompanyPolicy,
  CompanyPolicyUpdateRequest,
  PolicyPublicationStatus,
} from "../types/companyPolicy"

import type { FormEvent } from "react"

function formatDate(value: string | null) {
  if (!value) return "—"

  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function formatSize(bytes: number | null) {
  if (bytes === null) return "—"
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function PolicyStatus({ status }: { status: PolicyPublicationStatus }) {
  const config = {
    processing: { label: "Processing", icon: <Clock3 size={14} /> },
    ready: { label: "Ready to publish", icon: <CheckCircle2 size={14} /> },
    published: { label: "Published", icon: <CheckCircle2 size={14} /> },
    failed: { label: "Failed", icon: <AlertCircle size={14} /> },
  }

  return (
    <span className={`company-policy-status ${status}`}>
      {config[status].icon}
      {config[status].label}
    </span>
  )
}

export default function CompanyPoliciesSection() {
  const [policies, setPolicies] = useState<CompanyPolicy[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [actionId, setActionId] = useState<string | null>(null)

  const [title, setTitle] = useState("")
  const [version, setVersion] = useState("")
  const [category, setCategory] = useState("")
  const [file, setFile] = useState<File | null>(null)

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [selectedPolicy, setSelectedPolicy] =
    useState<CompanyPolicy | null>(null)
  const [editActive, setEditActive] = useState(true)
  const [editAccess, setEditAccess] =
    useState<"employee" | "admin">("employee")
  const [savingChanges, setSavingChanges] = useState(false)
  const [saveError, setSaveError] = useState("")

  const loadPolicies = useCallback(async () => {
    setError("")

    try {
      const response = await getAdminCompanyPolicies()
      setPolicies(response.policies)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load company policies.",
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPolicies()
  }, [loadPolicies])

  const filteredPolicies = useMemo(() => {
    const query = search.trim().toLowerCase()

    return policies.filter((policy) => {
      const matchesSearch =
        !query ||
        policy.title.toLowerCase().includes(query) ||
        policy.file_name.toLowerCase().includes(query) ||
        policy.version.toLowerCase().includes(query) ||
        (policy.policy_category || "").toLowerCase().includes(query)

      const matchesStatus =
        statusFilter === "all" ||
        policy.publication_status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [policies, search, statusFilter])

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setSuccess("")

    if (!file) {
      setError("Please select a policy file.")
      return
    }

    const formData = new FormData()
    formData.append("title", title.trim())
    formData.append("version", version.trim())
    formData.append("file", file)

    if (category.trim()) {
      formData.append("policy_category", category.trim())
    }

    setUploading(true)

    try {
      const result = await uploadCompanyPolicy(formData)

      setTitle("")
      setVersion("")
      setCategory("")
      setFile(null)

      const input = document.getElementById(
        "embedded-policy-file",
      ) as HTMLInputElement | null

      if (input) input.value = ""

      if (result.publication_status === "ready") {
        setSuccess("Policy processed successfully and is ready to publish.")
      } else if (result.publication_status === "failed") {
        setError("The file was uploaded, but policy processing failed.")
      } else {
        setSuccess("Policy uploaded.")
      }

      await loadPolicies()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Policy upload failed.")
    } finally {
      setUploading(false)
    }
  }

  async function handlePublish(policy: CompanyPolicy) {
    setError("")
    setSuccess("")
    setActionId(policy.id)

    try {
      await publishCompanyPolicy(policy.id)
      setSuccess(`"${policy.title}" has been published successfully.`)
      await loadPolicies()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to publish policy.")
    } finally {
      setActionId(null)
    }
  }

  async function handleDownload(policy: CompanyPolicy) {
    setError("")
    setSuccess("")
    setActionId(policy.id)

    try {
      await downloadAdminCompanyPolicy(policy)
      setSuccess("Policy download started.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to download policy.")
    } finally {
      setActionId(null)
    }
  }

  async function handleDelete(policy: CompanyPolicy) {
    const confirmed = window.confirm(
      `Delete "${policy.title}"? This removes the policy, its indexed content, and its stored file. This cannot be undone.`,
    )
    if (!confirmed) return

    setError("")
    setSuccess("")
    setActionId(policy.id)

    try {
      await deleteAdminCompanyPolicy(policy.id)
      setPolicies((current) => current.filter((item) => item.id !== policy.id))
      setSuccess(`"${policy.title}" was deleted successfully.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete policy.")
    } finally {
      setActionId(null)
    }
  }

  function handleOpenManage(policy: CompanyPolicy) {
    setSelectedPolicy(policy)
    setEditActive(policy.active)
    setEditAccess(policy.access_level)
    setSaveError("")
    setError("")
    setSuccess("")
  }

  function handleCloseManage() {
    if (savingChanges) return

    setSelectedPolicy(null)
    setSaveError("")
  }

  async function handleSavePolicyChanges() {
    if (!selectedPolicy) return

    setSaveError("")
    setError("")
    setSuccess("")

    const updates: CompanyPolicyUpdateRequest = {}

    if (editActive !== selectedPolicy.active) {
      updates.active = editActive
    }

    if (editAccess !== selectedPolicy.access_level) {
      updates.access_level = editAccess
    }

    if (Object.keys(updates).length === 0) {
      setSaveError("No changes to save.")
      return
    }

    setSavingChanges(true)

    try {
      const updatedPolicy = await updateAdminCompanyPolicy(
        selectedPolicy.id,
        updates,
      )

      setPolicies((currentPolicies) =>
        currentPolicies.map((policy) =>
          policy.id === updatedPolicy.id ? updatedPolicy : policy,
        ),
      )

      setSelectedPolicy(null)
      setSuccess(
        `"${updatedPolicy.title}" settings updated successfully.`,
      )
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Unable to update policy settings.",
      )
    } finally {
      setSavingChanges(false)
    }
  }

  const publishedCount = policies.filter(
    (item) => item.publication_status === "published",
  ).length

  const readyCount = policies.filter(
    (item) => item.publication_status === "ready",
  ).length

  const failedCount = policies.filter(
    (item) => item.publication_status === "failed",
  ).length

  return (
    <div className="company-policy-section">
      <div className="company-policy-stats">
        <div className="company-policy-stat-card">
          <span>Total Policies</span>
          <strong>{loading ? "—" : policies.length}</strong>
        </div>
        <div className="company-policy-stat-card">
          <span>Published</span>
          <strong>{loading ? "—" : publishedCount}</strong>
        </div>
        <div className="company-policy-stat-card">
          <span>Ready to Publish</span>
          <strong>{loading ? "—" : readyCount}</strong>
        </div>
        <div className="company-policy-stat-card">
          <span>Processing Failed</span>
          <strong>{loading ? "—" : failedCount}</strong>
        </div>
      </div>

      <section className="company-policy-upload-panel">
        <div className="company-policy-panel-heading">
          <div>
            <h2>Upload a Company Policy</h2>
            <p>
              Upload an official policy. The system extracts its content
              and prepares it for employee access and AI retrieval.
            </p>
          </div>
          <Upload size={22} />
        </div>

        <form onSubmit={handleUpload}>
          <div className="company-policy-form-grid">
            <label className="company-policy-field">
              <span>Policy Title *</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Employee Leave Policy"
                maxLength={255}
                required
              />
            </label>

            <label className="company-policy-field">
              <span>Version *</span>
              <input
                value={version}
                onChange={(event) => setVersion(event.target.value)}
                placeholder="e.g. 1.0"
                maxLength={50}
                required
              />
            </label>

            <label className="company-policy-field">
              <span>Policy Category</span>
              <input
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                placeholder="e.g. Human Resources"
                maxLength={100}
              />
            </label>

            <label className="company-policy-field">
              <span>Policy File *</span>
              <input
                id="embedded-policy-file"
                type="file"
                onChange={(event) => setFile(event.target.files?.[0] || null)}
                required
              />
              <small>
                Any file type is accepted. Text extraction depends on the file format.
              </small>
            </label>
          </div>

          {file && (
            <div className="company-policy-selected-file">
              <FileText size={17} />
              <span>{file.name}</span>
              <span>{formatSize(file.size)}</span>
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

      <section className="company-policy-list-panel">
        <div className="company-policy-list-heading">
          <div>
            <h2>Company Policies</h2>
            <p>Review, publish and download official company policies.</p>
          </div>
          <span>{filteredPolicies.length} results</span>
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
            onChange={(event) => setStatusFilter(event.target.value)}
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
          <div className="company-policy-empty">Loading policies...</div>
        ) : filteredPolicies.length === 0 ? (
          <div className="company-policy-empty">
            <FileText size={30} />
            <strong>No company policies found</strong>
            <span>Upload a policy or adjust your search and filters.</span>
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
                        <span className="admin-document-icon">
                          <FileText size={18} />
                        </span>
                        <div>
                          <strong>{policy.title}</strong>
                          <span>{policy.document_id}</span>
                        </div>
                      </div>
                    </td>
                    <td>{policy.version}</td>
                    <td>{policy.policy_category || "—"}</td>
                    <td>
                      <div className="company-policy-file-cell">
                        <span>{policy.file_name}</span>
                        <small>{formatSize(policy.file_size_bytes)}</small>
                      </div>
                    </td>
                    <td>
                      <PolicyStatus status={policy.publication_status} />
                    </td>
                    <td>{formatDate(policy.created_at)}</td>
                    <td>
                      <div className="company-policy-row-actions">
                        <button
                          type="button"
                          className="company-policy-manage-button"
                          disabled={actionId === policy.id || savingChanges}
                          title="Manage policy settings"
                          onClick={() => handleOpenManage(policy)}
                        >
                          <Settings2 size={15} />
                          Manage
                        </button>

                        {policy.publication_status === "ready" && (
                          <button
                            type="button"
                            className="company-policy-publish-button"
                            disabled={actionId === policy.id}
                            onClick={() => void handlePublish(policy)}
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
                          disabled={actionId === policy.id}
                          title="Download original policy"
                          aria-label={`Download ${policy.title}`}
                          onClick={() => void handleDownload(policy)}
                        >
                          <Download size={16} />
                        </button>
                        <button
                          type="button"
                          className="company-policy-download-button"
                          disabled={actionId === policy.id}
                          title="Delete company policy"
                          aria-label={`Delete ${policy.title}`}
                          onClick={() => void handleDelete(policy)}
                        >
                          <Trash2 size={16} />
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

      {selectedPolicy && (
        <div
          className="company-policy-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseManage()
            }
          }}
        >
          <section
            className="company-policy-manage-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="company-policy-manage-title"
          >
            <div className="company-policy-modal-header">
              <div>
                <h2 id="company-policy-manage-title">Manage Company Policy</h2>
                <p>Update access permissions and policy availability.</p>
              </div>
              <button
                type="button"
                className="company-policy-modal-close"
                onClick={handleCloseManage}
                disabled={savingChanges}
                aria-label="Close manage policy window"
              >
                <X size={20} />
              </button>
            </div>

            <div className="company-policy-modal-details">
              <strong>{selectedPolicy.title}</strong>
              <span>
                {selectedPolicy.document_id} · Version {selectedPolicy.version}
              </span>
              <span>{selectedPolicy.file_name}</span>
            </div>

            <div className="company-policy-manage-field">
              <label htmlFor="company-policy-access">
                Access Permission
              </label>
              <select
                id="company-policy-access"
                value={editAccess}
                onChange={(event) =>
                  setEditAccess(event.target.value as "employee" | "admin")
                }
                disabled={savingChanges}
              >
                <option value="employee">Employee access</option>
                <option value="admin">Admin only</option>
              </select>
              <small>
                Employee access makes the published policy available to employees.
                Admin only restricts it to administrators.
              </small>
            </div>

            <div className="company-policy-manage-field">
              <label htmlFor="company-policy-active">
                Policy Status
              </label>
              <select
                id="company-policy-active"
                value={editActive ? "active" : "inactive"}
                onChange={(event) =>
                  setEditActive(event.target.value === "active")
                }
                disabled={savingChanges}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
              <small>
                Inactive policies are excluded from employee policy access and retrieval.
              </small>
            </div>

            {saveError && (
              <div className="admin-error-banner" role="alert">
                <AlertCircle size={17} />
                <span>{saveError}</span>
              </div>
            )}

            <div className="company-policy-modal-actions">
              <button
                type="button"
                className="company-policy-cancel-button"
                onClick={handleCloseManage}
                disabled={savingChanges}
              >
                Cancel
              </button>
              <button
                type="button"
                className="company-policy-primary-button"
                onClick={() => void handleSavePolicyChanges()}
                disabled={savingChanges}
              >
                {savingChanges ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
