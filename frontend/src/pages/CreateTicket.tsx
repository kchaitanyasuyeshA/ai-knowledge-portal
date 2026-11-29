import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import {
  ArrowLeft,
  BrainCircuit,
  Ticket,
  FileText,
  ShieldCheck,
  LoaderCircle,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from "lucide-react"

import {
  createTicketDraft,
  confirmTicketDraft,
  cancelTicketDraft,
} from "../api/tickets"

import { ApiError } from "../api/client"

import type {
  TicketCategory,
  TicketDraftResponse,
  TicketConfirmationResponse,
} from "../types/ticket"

import { useAuth } from "../context/AuthContext"

type Action = "create" | "confirm" | "cancel" | null

function CreateTicket() {
  const { user } = useAuth()

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [category, setCategory] = useState<TicketCategory>("general")

  const [draft, setDraft] = useState<TicketDraftResponse | null>(null)
  const [confirmedTicket, setConfirmedTicket] =
    useState<TicketConfirmationResponse | null>(null)

  const [action, setAction] = useState<Action>(null)
  const [error, setError] = useState("")

  async function handleCreateDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (action) return

    setError("")
    setAction("create")

    try {
      const response = await createTicketDraft(
        {
          title: title.trim(),
          description: description.trim(),
          category,
        },
        crypto.randomUUID(),
      )

      setDraft(response)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to create the ticket draft. Please try again.",
      )
    } finally {
      setAction(null)
    }
  }

  async function handleConfirm() {
    if (!draft || action) return

    setError("")
    setAction("confirm")

    try {
      const response = await confirmTicketDraft(draft.draft_id)
      setConfirmedTicket(response)
      setDraft(null)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to confirm the ticket. Please try again.",
      )
    } finally {
      setAction(null)
    }
  }

  async function handleCancel() {
    if (!draft || action) return

    setError("")
    setAction("cancel")

    try {
      await cancelTicketDraft(draft.draft_id)

      setDraft(null)
      setTitle("")
      setDescription("")
      setCategory("general")
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to cancel the draft. Please try again.",
      )
    } finally {
      setAction(null)
    }
  }

  const isBusy = action !== null

  return (
    <main className="ticket-page">
      <header className="ticket-header">
        <Link to="/dashboard" className="ticket-back-link">
          <ArrowLeft size={18} />
          <span>Dashboard</span>
        </Link>

        <div className="ticket-header-brand">
          <span className="ticket-brand-icon">
            <BrainCircuit size={21} />
          </span>
          <div>
            <strong>KnowledgeHub</strong>
            <span>Employee support workspace</span>
          </div>
        </div>

        <span className="ticket-user-label">{user?.email}</span>
      </header>

      <section className="ticket-workspace">
        <div className="ticket-page-intro">
          <span className="ticket-intro-icon">
            <Ticket size={23} />
          </span>
          <div>
            <span className="ticket-eyebrow">EMPLOYEE SUPPORT</span>
            <h1>Create a support ticket</h1>
            <p>
              Describe the issue you're facing. Our support team can
              review your request once you submit it.
            </p>
          </div>
        </div>

        {error && (
          <div className="ticket-error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {confirmedTicket ? (
          <section className="ticket-success-card">
            <span className="ticket-success-icon">
              <CheckCircle2 size={34} />
            </span>

            <h2>Ticket created successfully!</h2>
            <p>
              Your support request has been submitted. You can track
              its status from your My Tickets section.
            </p>

            <div className="ticket-confirmed-details">
              <div>
                <span>Ticket ID</span>
                <strong>{confirmedTicket.ticket_id}</strong>
              </div>
              <div>
                <span>Title</span>
                <strong>{confirmedTicket.title}</strong>
              </div>
              <div>
                <span>Category</span>
                <strong>{confirmedTicket.category}</strong>
              </div>
              <div>
                <span>Status</span>
                <strong className="ticket-status-open">
                  {confirmedTicket.status}
                </strong>
              </div>
            </div>

            <Link to="/dashboard" className="ticket-primary-button">
              Return to dashboard
            </Link>
          </section>
        ) : draft ? (
          <section className="ticket-review-card">
            <div className="ticket-review-heading">
              <span className="ticket-review-icon">
                <FileText size={22} />
              </span>
              <div>
                <h2>Review your support request</h2>
                <p>
                  Please check the details before creating your ticket.
                </p>
              </div>
            </div>

            <div className="ticket-draft-notice">
              <AlertCircle size={18} />
              <span>
                This is a draft. No ticket has been created yet.
              </span>
            </div>

            <div className="ticket-review-details">
              <div className="ticket-review-field">
                <span>Ticket title</span>
                <strong>{draft.title}</strong>
              </div>

              <div className="ticket-review-field">
                <span>Category</span>
                <strong className="ticket-category-value">
                  {draft.category}
                </strong>
              </div>

              <div className="ticket-review-field">
                <span>Description</span>
                <p>{draft.description}</p>
              </div>
            </div>

            <div className="ticket-review-actions">
              <button
                type="button"
                className="ticket-cancel-button"
                onClick={handleCancel}
                disabled={isBusy}
              >
                {action === "cancel"
                  ? <LoaderCircle size={17} className="ticket-spinner" />
                  : <XCircle size={17} />}
                Cancel draft
              </button>

              <button
                type="button"
                className="ticket-primary-button"
                onClick={handleConfirm}
                disabled={isBusy}
              >
                {action === "confirm"
                  ? <LoaderCircle size={17} className="ticket-spinner" />
                  : <CheckCircle2 size={17} />}
                Confirm and create ticket
              </button>
            </div>
          </section>
        ) : (
          <section className="ticket-form-card">
            <div className="ticket-form-heading">
              <h2>Request details</h2>
              <p>Fields marked with * are required.</p>
            </div>

            <form onSubmit={handleCreateDraft}>
              <div className="ticket-form-group">
                <label htmlFor="ticket-title">Ticket title *</label>
                <input
                  id="ticket-title"
                  type="text"
                  placeholder="e.g. Unable to access company email"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  minLength={5}
                  maxLength={255}
                  required
                  disabled={isBusy}
                />
                <span className="ticket-field-hint">
                  {title.length}/255 characters · Minimum 5
                </span>
              </div>

              <div className="ticket-form-group">
                <label htmlFor="ticket-category">Category *</label>
                <select
                  id="ticket-category"
                  value={category}
                  onChange={(event) =>
                    setCategory(event.target.value as TicketCategory)
                  }
                  required
                  disabled={isBusy}
                >
                  <option value="access">Access / Account Issues</option>
                  <option value="software">Software / Technical Issues</option>
                  <option value="general">General Support</option>
                </select>
              </div>

              <div className="ticket-form-group">
                <label htmlFor="ticket-description">
                  Describe your issue *
                </label>
                <textarea
                  id="ticket-description"
                  placeholder="Explain the issue, when it started, and any relevant details..."
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  minLength={10}
                  maxLength={3000}
                  rows={7}
                  required
                  disabled={isBusy}
                />
                <span className="ticket-field-hint">
                  {description.length}/3000 characters · Minimum 10
                </span>
              </div>

              <div className="ticket-privacy-note">
                <ShieldCheck size={18} />
                <span>
                  Your request will be associated with your employee
                  account and can only be accessed by authorized users.
                </span>
              </div>

              <div className="ticket-form-actions">
                <Link to="/dashboard" className="ticket-secondary-button">
                  Back to dashboard
                </Link>

                <button
                  type="submit"
                  className="ticket-primary-button"
                  disabled={
                    isBusy ||
                    title.trim().length < 5 ||
                    description.trim().length < 10
                  }
                >
                  {action === "create"
                    ? <LoaderCircle size={17} className="ticket-spinner" />
                    : <FileText size={17} />}
                  Review request
                </button>
              </div>
            </form>
          </section>
        )}

        <p className="ticket-page-footer">
          KnowledgeHub · Employee support workspace
        </p>
      </section>
    </main>
  )
}

export default CreateTicket
