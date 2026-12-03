
import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  Activity,
  AlertCircle,
  Check,
  ChevronRight,
  Eye,
  FileText,
  Filter,
  LoaderCircle,
  LogOut,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Users,
  X,
  Trash2,
} from "lucide-react"

import {
  getAdminDocuments,
  getAdminDocument,
  updateAdminDocument,
  deleteAdminDocument,
} from "../api/admin"
import {
  deleteAdminCompanyPolicy,
  getAdminCompanyPolicy,
  updateAdminCompanyPolicy,
} from "../api/companyPolicies"

import { ApiError } from "../api/client"
import { useAuth } from "../context/AuthContext"

import type {
  AdminDocument,
  DocumentAccessLevel,
} from "../types/admin"

import CompanyPoliciesSection from "../components/CompanyPoliciesSection"

function AdminDocuments() {
  const { user, logoutUser } = useAuth()
  const navigate = useNavigate()

  const [activeDocumentTab, setActiveDocumentTab] =
    useState<"knowledge" | "policies">("knowledge")

  const [documents, setDocuments] = useState<AdminDocument[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [accessFilter, setAccessFilter] = useState("all")

  const [selectedDocument, setSelectedDocument] =
    useState<AdminDocument | null>(null)

  const [isDetailsLoading, setIsDetailsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const [editActive, setEditActive] = useState(true)
  const [editAccess, setEditAccess] =
    useState<DocumentAccessLevel>("employee")

  const [saveError, setSaveError] = useState("")
  const [saveSuccess, setSaveSuccess] = useState("")

  const [isDeleteConfirmationOpen, setIsDeleteConfirmationOpen] =
    useState(false)

  const [deleteError, setDeleteError] = useState("")
  const [deleteSuccess, setDeleteSuccess] = useState("")

  const loadDocuments = useCallback(async () => {
    setIsLoading(true)
    setError("")

    try {
      const response = await getAdminDocuments()
      setDocuments(response.documents)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load documents. Please try again.",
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
        document.title.toLowerCase().includes(query) ||
        document.document_id.toLowerCase().includes(query) ||
        document.file_name.toLowerCase().includes(query)

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && document.active) ||
        (statusFilter === "inactive" && !document.active)

      const matchesAccess =
        accessFilter === "all" ||
        document.access_level === accessFilter

      return matchesSearch && matchesStatus && matchesAccess
    })
  }, [documents, search, statusFilter, accessFilter])

  async function openDocument(document: AdminDocument) {
    if (isSaving || isDeleting) return

    setSelectedDocument(document)
    setSaveError("")
    setSaveSuccess("")
    setDeleteError("")
    setIsDeleteConfirmationOpen(false)
    setIsDetailsLoading(true)

    try {
      const details = document.document_type === "policy"
        ? await getAdminCompanyPolicy(document.id)
        : await getAdminDocument(document.document_id)
      const selected: AdminDocument = {
        ...document,
        title: details.title,
        version: details.version,
        active: details.active,
        access_level: details.access_level,
        file_name: details.file_name,
      }

      setSelectedDocument(selected)
      setEditActive(selected.active)
      setEditAccess(selected.access_level)
    } catch (err) {
      setSaveError(
        err instanceof ApiError
          ? err.message
          : "Unable to load document details.",
      )

      setEditActive(document.active)
      setEditAccess(document.access_level)
    } finally {
      setIsDetailsLoading(false)
    }
  }

  async function saveDocumentChanges() {
    if (
      !selectedDocument ||
      isSaving ||
      isDeleting ||
      isDetailsLoading
    ) {
      return
    }

    const updates: {
      active?: boolean
      access_level?: DocumentAccessLevel
    } = {}

    if (editActive !== selectedDocument.active) {
      updates.active = editActive
    }

    if (editAccess !== selectedDocument.access_level) {
      updates.access_level = editAccess
    }

    if (Object.keys(updates).length === 0) {
      setSaveError("There are no changes to save.")
      return
    }

    setIsSaving(true)
    setSaveError("")
    setSaveSuccess("")

    try {
      const updatedDetails = selectedDocument.document_type === "policy"
        ? await updateAdminCompanyPolicy(selectedDocument.id, updates)
        : await updateAdminDocument(selectedDocument.document_id, updates)
      const updated: AdminDocument = {
        ...selectedDocument,
        active: updatedDetails.active,
        access_level: updatedDetails.access_level,
      }

      setSelectedDocument(updated)
      setEditActive(updated.active)
      setEditAccess(updated.access_level)

      setDocuments((previous) =>
        previous.map((document) =>
          document.document_id === updated.document_id
            ? updated
            : document,
        ),
      )

      setSaveSuccess("Document settings updated successfully.")
    } catch (err) {
      setSaveError(
        err instanceof ApiError
          ? err.message
          : "Unable to update document settings.",
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function deleteSelectedDocument() {
    if (
      !selectedDocument ||
      isDeleting ||
      isSaving ||
      isDetailsLoading
    ) {
      return
    }

    const documentToDelete = selectedDocument

    setIsDeleting(true)
    setDeleteError("")

    try {
      if (documentToDelete.document_type === "policy") {
        await deleteAdminCompanyPolicy(documentToDelete.id)
      } else {
        await deleteAdminDocument(documentToDelete.document_id)
      }

      setDocuments((previous) =>
        previous.filter(
          (document) =>
            document.document_id !== documentToDelete.document_id,
        ),
      )

      setSelectedDocument(null)
      setIsDeleteConfirmationOpen(false)
      setSaveError("")
      setSaveSuccess("")

      setDeleteSuccess(
        `"${documentToDelete.title}" was deleted successfully.`,
      )
    } catch (err) {
      setDeleteError(
        err instanceof ApiError
          ? err.message
          : "Unable to delete this document. Please try again.",
      )
    } finally {
      setIsDeleting(false)
    }
  }

  function closeDetails() {
    if (isSaving || isDeleting) return

    setSelectedDocument(null)
    setSaveError("")
    setSaveSuccess("")
    setDeleteError("")
    setIsDeleteConfirmationOpen(false)
  }

  function handleLogout() {
    logoutUser()
    navigate("/login", { replace: true })
  }

  function formatDate(value: string) {
    return new Date(value).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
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

          <Link to="/admin/documents" className="admin-nav-link active">
            <FileText size={18} />
            <span>Documents</span>
          </Link>

          <Link to="/admin/employee-documents" className="admin-nav-link">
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
              Administration / Documents
            </div>

            <h1>Document Management</h1>
            <p>
              Manage knowledge documents and company policies.
            </p>
          </div>

          {activeDocumentTab === "knowledge" && (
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
          )}
        </header>

        <div
          className="admin-document-tabs"
          role="tablist"
          aria-label="Document management sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeDocumentTab === "knowledge"}
            aria-controls="knowledge-documents-panel"
            className={`admin-document-tab ${
              activeDocumentTab === "knowledge" ? "active" : ""
            }`}
            onClick={() => setActiveDocumentTab("knowledge")}
          >
            <FileText size={16} />
            Knowledge Documents
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeDocumentTab === "policies"}
            aria-controls="company-policies-panel"
            className={`admin-document-tab ${
              activeDocumentTab === "policies" ? "active" : ""
            }`}
            onClick={() => setActiveDocumentTab("policies")}
          >
            <ShieldCheck size={16} />
            Company Policies
          </button>
        </div>

        {activeDocumentTab === "knowledge" && (
          <div
            id="knowledge-documents-panel"
            role="tabpanel"
          >
            <section className="admin-document-summary">
              <div>
                <span className="admin-summary-label">
                  Total documents
                </span>
                <strong>
                  {isLoading ? "—" : documents.length}
                </strong>
              </div>

              <div>
                <span className="admin-summary-label">Active</span>
                <strong className="admin-summary-green">
                  {isLoading
                    ? "—"
                    : documents.filter((item) => item.active).length}
                </strong>
              </div>

              <div>
                <span className="admin-summary-label">Inactive</span>
                <strong className="admin-summary-orange">
                  {isLoading
                    ? "—"
                    : documents.filter((item) => !item.active).length}
                </strong>
              </div>
            </section>

            <section className="admin-table-panel">
              <div className="admin-table-heading">
                <div>
                  <h2>Knowledge documents</h2>
                  <p>
                    Review and update documents available in the portal.
                  </p>
                </div>

                <span className="admin-result-count">
                  {filteredDocuments.length} results
                </span>
              </div>

              {deleteSuccess && (
                <div
                  className="admin-inline-message success"
                  role="status"
                >
                  <Check size={16} />
                  <span>{deleteSuccess}</span>

                  <button
                    type="button"
                    onClick={() => setDeleteSuccess("")}
                    aria-label="Dismiss success message"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              <div className="admin-document-filters">
                <div className="admin-search-wrap">
                  <Search size={17} />

                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search title, document ID, or filename..."
                  />
                </div>

                <label className="admin-filter-control">
                  <Filter size={15} />

                  <select
                    value={statusFilter}
                    onChange={(event) =>
                      setStatusFilter(event.target.value)
                    }
                    aria-label="Filter by document status"
                  >
                    <option value="all">All statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </label>

                <label className="admin-filter-control">
                  <ShieldCheck size={15} />

                  <select
                    value={accessFilter}
                    onChange={(event) =>
                      setAccessFilter(event.target.value)
                    }
                    aria-label="Filter by access level"
                  >
                    <option value="all">All access levels</option>
                    <option value="employee">Employee</option>
                    <option value="admin">Admin</option>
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
                  <LoaderCircle
                    className="admin-spin"
                    size={25}
                  />
                  <span>Loading documents...</span>
                </div>
              ) : filteredDocuments.length === 0 ? (
                <div className="admin-table-state">
                  <FileText size={30} />
                  <strong>No documents found</strong>

                  <span>
                    {documents.length === 0
                      ? "There are no documents available in the knowledge base."
                      : "Try changing your search or filters."}
                  </span>
                </div>
              ) : (
                <div className="admin-table-scroll">
                  <table className="admin-data-table">
                    <thead>
                      <tr>
                        <th>Document</th>
                        <th>Version</th>
                        <th>Access level</th>
                        <th>Status</th>
                        <th>Created</th>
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
                                <strong>{document.title}</strong>
                                <span>{document.document_id}</span>
                              </div>
                            </div>
                          </td>

                          <td>{document.version}</td>

                          <td>
                            <span
                              className={`admin-access-badge ${document.access_level}`}
                            >
                              {document.access_level === "admin"
                                ? "Admin"
                                : "Employee"}
                            </span>
                          </td>

                          <td>
                            <span
                              className={`admin-status-badge ${
                                document.active ? "active" : "inactive"
                              }`}
                            >
                              <span />
                              {document.active ? "Active" : "Inactive"}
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
                              Manage
                              <ChevronRight size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {activeDocumentTab === "policies" && (
          <div
            id="company-policies-panel"
            role="tabpanel"
          >
            <CompanyPoliciesSection />
          </div>
        )}
      </section>

      {activeDocumentTab === "knowledge" && selectedDocument && (
        <div
          className="admin-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDetails()
            }
          }}
        >
          <section
            className="admin-document-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="document-modal-title"
          >
            <header className="admin-modal-header">
              <div>
                <span className="admin-eyebrow-dark">
                  DOCUMENT SETTINGS
                </span>

                <h2 id="document-modal-title">Manage document</h2>
              </div>

              <button
                type="button"
                className="admin-modal-close"
                onClick={closeDetails}
                disabled={isSaving || isDeleting}
                aria-label="Close dialog"
              >
                <X size={19} />
              </button>
            </header>

            {isDetailsLoading ? (
              <div className="admin-table-state">
                <LoaderCircle
                  className="admin-spin"
                  size={25}
                />
                <span>Loading document details...</span>
              </div>
            ) : (
              <>
                <div className="admin-modal-document">
                  <span className="admin-document-icon large">
                    <FileText size={23} />
                  </span>

                  <div>
                    <strong>{selectedDocument.title}</strong>
                    <span>{selectedDocument.document_id}</span>
                  </div>
                </div>

                <div className="admin-document-metadata">
                  <div>
                    <span>Filename</span>
                    <strong>{selectedDocument.file_name}</strong>
                  </div>

                  <div>
                    <span>Version</span>
                    <strong>{selectedDocument.version}</strong>
                  </div>

                  <div>
                    <span>Created</span>
                    <strong>
                      {formatDate(selectedDocument.created_at)}
                    </strong>
                  </div>
                </div>

                <div className="admin-modal-divider" />

                <div className="admin-edit-field">
                  <label htmlFor="document-access-level">
                    Access permissions
                  </label>

                  <select
                    id="document-access-level"
                    value={editAccess}
                    onChange={(event) =>
                      setEditAccess(
                        event.target.value as DocumentAccessLevel,
                      )
                    }
                    disabled={isSaving || isDeleting}
                  >
                    <option value="employee">Employee access</option>
                    <option value="admin">Admin access only</option>
                  </select>

                  <p>
                    Choose which user role can access this document.
                  </p>
                </div>

                <div className="admin-edit-field">
                  <label>Document availability</label>

                  <div className="admin-toggle-row">
                    <div>
                      <strong>
                        {editActive
                          ? "Document is active"
                          : "Document is inactive"}
                      </strong>

                      <p>
                        {editActive
                          ? "This document is enabled in the knowledge base."
                          : "This document is disabled in the knowledge base."}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={editActive}
                      aria-label="Toggle document active status"
                      className={`admin-toggle ${
                        editActive ? "on" : ""
                      }`}
                      onClick={() =>
                        setEditActive((previous) => !previous)
                      }
                      disabled={isSaving || isDeleting}
                    >
                      <span />
                    </button>
                  </div>
                </div>

                {saveError && (
                  <div
                    className="admin-inline-message error"
                    role="alert"
                  >
                    <AlertCircle size={16} />
                    {saveError}
                  </div>
                )}

                {saveSuccess && (
                  <div
                    className="admin-inline-message success"
                    role="status"
                  >
                    <Check size={16} />
                    {saveSuccess}
                  </div>
                )}

                {isDeleteConfirmationOpen && (
                  <div
                    className="admin-delete-confirmation"
                    role="alertdialog"
                    aria-labelledby="delete-document-confirm-title"
                    aria-describedby="delete-document-confirm-description"
                  >
                    <div className="admin-delete-confirmation-heading">
                      <AlertCircle size={18} />
                      <strong id="delete-document-confirm-title">
                        Delete this document?
                      </strong>
                    </div>

                    <p id="delete-document-confirm-description">
                      This permanently removes "{selectedDocument.title}"
                      and its indexed content from the knowledge base.
                      Employees will no longer be able to access it.
                      This action cannot be undone.
                    </p>

                    {deleteError && (
                      <div
                        className="admin-inline-message error"
                        role="alert"
                      >
                        <AlertCircle size={16} />
                        {deleteError}
                      </div>
                    )}

                    <div className="admin-delete-confirmation-actions">
                      <button
                        type="button"
                        className="admin-secondary-button"
                        onClick={() => {
                          setIsDeleteConfirmationOpen(false)
                          setDeleteError("")
                        }}
                        disabled={isDeleting}
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        className="admin-delete-confirm-button"
                        onClick={() => void deleteSelectedDocument()}
                        disabled={isDeleting}
                      >
                        {isDeleting ? (
                          <LoaderCircle
                            size={16}
                            className="admin-spin"
                          />
                        ) : (
                          <Trash2 size={16} />
                        )}

                        {isDeleting ? "Deleting..." : "Confirm delete"}
                      </button>
                    </div>
                  </div>
                )}

                <footer className="admin-modal-actions">
                  <button
                    type="button"
                    className="admin-delete-button"
                    onClick={() => {
                      setDeleteError("")
                      setIsDeleteConfirmationOpen(true)
                    }}
                    disabled={
                      isSaving ||
                      isDeleting ||
                      isDetailsLoading ||
                      isDeleteConfirmationOpen
                    }
                  >
                    <Trash2 size={16} />
                    Delete
                  </button>

                  <button
                    type="button"
                    className="admin-secondary-button"
                    onClick={closeDetails}
                    disabled={isSaving || isDeleting}
                  >
                    Close
                  </button>

                  <button
                    type="button"
                    className="admin-save-button"
                    onClick={() => void saveDocumentChanges()}
                    disabled={
                      isSaving ||
                      isDeleting ||
                      isDetailsLoading ||
                      isDeleteConfirmationOpen
                    }
                  >
                    {isSaving ? (
                      <LoaderCircle
                        size={16}
                        className="admin-spin"
                      />
                    ) : (
                      <Save size={16} />
                    )}

                    Save changes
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

export default AdminDocuments
