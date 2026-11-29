
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react"
import type { ChangeEvent, FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import {
  ArrowLeft,
  Bot,
  Download,
  FileText,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
  Upload,
  X,
  AlertCircle,
  CheckCircle2,
  Clock3,
  LoaderCircle,
} from "lucide-react"

import {
  uploadAdminDocument,
  getAdminKnowledgeResources,
  getAdminKnowledgeResource,
  chatWithAdminDocument,
  downloadAdminDocument,
} from "../api/adminKnowledgeResources"

import type {
  AdminDocument,
} from "../types/adminDocument"

import "./KnowledgeResources.css"

interface ChatMessage {
  id: number
  role: "user" | "assistant"
  content: string
}

const MAX_FILE_SIZE = 10 * 1024 * 1024
const ACCEPTED_FILE_TYPES = [".pdf", ".docx", ".txt"]

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatDate(dateString: string): string {
  const date = new Date(dateString)

  if (Number.isNaN(date.getTime())) {
    return "Unknown date"
  }

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function getDocumentStatus(status: string) {
  const normalizedStatus = status.toLowerCase()

  if (normalizedStatus === "ready" || normalizedStatus === "completed") {
    return {
      label: "Ready",
      className: "kr-status-ready",
      icon: <CheckCircle2 size={14} />,
    }
  }

  if (
    normalizedStatus === "failed" ||
    normalizedStatus === "error"
  ) {
    return {
      label: "Failed",
      className: "kr-status-failed",
      icon: <AlertCircle size={14} />,
    }
  }

  return {
    label: "Processing",
    className: "kr-status-processing",
    icon: <Clock3 size={14} />,
  }
}

function AdminKnowledgeResources() {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)

  const [documents, setDocuments] = useState<AdminDocument[]>([])
  const [selectedDocument, setSelectedDocument] =
    useState<AdminDocument | null>(null)

  const [loadingDocuments, setLoadingDocuments] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [sendingMessage, setSendingMessage] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const [pageError, setPageError] = useState("")
  const [uploadError, setUploadError] = useState("")
  const [chatError, setChatError] = useState("")

  const [question, setQuestion] = useState("")
  const [messages, setMessages] = useState<ChatMessage[]>([])

  const loadDocuments = useCallback(async () => {
    try {
      setLoadingDocuments(true)
      setPageError("")

      const response = await getAdminKnowledgeResources()
      setDocuments(response.documents)
    } catch (error) {
      setPageError(
        error instanceof Error
          ? error.message
          : "Unable to load your documents.",
      )
    } finally {
      setLoadingDocuments(false)
    }
  }, [])

  useEffect(() => {
    void loadDocuments()
  }, [loadDocuments])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    })
  }, [messages, sendingMessage])

  const handleSelectDocument = async (document: AdminDocument) => {
    setSelectedDocument(document)
    setMessages([])
    setQuestion("")
    setChatError("")

    try {
      setLoadingDetails(true)

      const details = await getAdminKnowledgeResource(document.id)
      setSelectedDocument(details)
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : "Unable to load document details.",
      )
    } finally {
      setLoadingDetails(false)
    }
  }

  const handleFileSelection = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]

    if (!file) {
      return
    }

    setUploadError("")

    const extension = `.${file.name.split(".").pop()?.toLowerCase()}`

    if (!ACCEPTED_FILE_TYPES.includes(extension)) {
      setUploadError("Please upload a PDF, DOCX, or TXT file.")
      event.target.value = ""
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      setUploadError("File size must not exceed 10 MB.")
      event.target.value = ""
      return
    }

    if (file.size === 0) {
      setUploadError("The selected file is empty.")
      event.target.value = ""
      return
    }

    try {
      setUploading(true)

      const uploadedDocument = await uploadAdminDocument(file)

      await loadDocuments()

      setSelectedDocument(uploadedDocument)
      setMessages([])
      setQuestion("")
      setChatError("")
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Unable to upload your document. Please try again.",
      )

      // The backend may have saved the file before processing failed.
      await loadDocuments()
    } finally {
      setUploading(false)

      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  const handleDownload = async () => {
    if (!selectedDocument) {
      return
    }

    try {
      setDownloading(true)
      setChatError("")

      await downloadAdminDocument(selectedDocument)
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : "Unable to download the document.",
      )
    } finally {
      setDownloading(false)
    }
  }

  const handleSendMessage = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    if (!selectedDocument || !question.trim() || sendingMessage) {
      return
    }

    if (selectedDocument.status.toLowerCase() !== "ready") {
      setChatError("This document is not ready for chat yet.")
      return
    }

    const submittedQuestion = question.trim()

    const userMessage: ChatMessage = {
      id: Date.now(),
      role: "user",
      content: submittedQuestion,
    }

    setMessages((previous) => [...previous, userMessage])
    setQuestion("")
    setChatError("")

    try {
      setSendingMessage(true)

      const response = await chatWithAdminDocument(
        selectedDocument.id,
        { question: submittedQuestion },
      )

      const assistantMessage: ChatMessage = {
        id: Date.now() + 1,
        role: "assistant",
        content: response.answer,
      }

      setMessages((previous) => [...previous, assistantMessage])
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : "Unable to get an answer. Please try again.",
      )
    } finally {
      setSendingMessage(false)
    }
  }

  const handleBack = () => {
    navigate("/admin")
  }

  const selectedStatus = selectedDocument
    ? getDocumentStatus(selectedDocument.status)
    : null

  return (
    <div className="kr-page">
      <header className="kr-header">
        <div className="kr-header-left">
          <button
            className="kr-back-button"
            onClick={handleBack}
            aria-label="Back to dashboard"
          >
            <ArrowLeft size={19} />
          </button>

          <div className="kr-brand">
            <span className="kr-brand-icon">
              <BrainCircuitIcon />
            </span>

            <div>
              <strong>KnowledgeHub</strong>
              <span>Knowledge Resources</span>
            </div>
          </div>
        </div>

        <button
          className="kr-refresh-button"
          onClick={() => void loadDocuments()}
          disabled={loadingDocuments || uploading}
        >
          <RefreshCw
            size={16}
            className={loadingDocuments ? "kr-spin" : ""}
          />
          Refresh
        </button>
      </header>

      <main className="kr-content">
        <section className="kr-welcome">
          <div>
            <div className="kr-eyebrow">
              <Sparkles size={15} />
              PRIVATE ADMIN WORKSPACE
            </div>

            <h1>Your Knowledge Resources</h1>

            <p>
              Upload your documents, generate AI-powered summaries,
              and ask questions based on your own files.
              Your uploaded documents are private to your administrator account.
            </p>
          </div>

          <div className="kr-welcome-icon">
            <FileText size={55} strokeWidth={1.3} />
          </div>
        </section>

        {pageError && (
          <div className="kr-error-banner">
            <AlertCircle size={18} />
            <span>{pageError}</span>
            <button onClick={() => void loadDocuments()}>
              Retry
            </button>
          </div>
        )}

        <section className="kr-upload-section">
          <div className="kr-section-heading">
            <div>
              <h2>Upload documents</h2>
              <p>Add a document to start exploring its content.</p>
            </div>
          </div>

          <div
            className={`kr-upload-box ${uploading ? "kr-uploading" : ""}`}
            onClick={() => {
              if (!uploading) {
                fileInputRef.current?.click()
              }
            }}
            onKeyDown={(event) => {
              if (
                !uploading &&
                (event.key === "Enter" || event.key === " ")
              ) {
                event.preventDefault()
                fileInputRef.current?.click()
              }
            }}
            role="button"
            tabIndex={uploading ? -1 : 0}
            aria-label="Upload a document"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleFileSelection}
              disabled={uploading}
              hidden
            />

            <div className="kr-upload-icon">
              {uploading ? (
                <LoaderCircle size={27} className="kr-spin" />
              ) : (
                <Upload size={27} />
              )}
            </div>

            <div className="kr-upload-text">
              <strong>
                {uploading
                  ? "Uploading and processing your document..."
                  : "Click here to upload a document"}
              </strong>

              <span>
                {uploading
                  ? "Please wait while we prepare your document."
                  : "Supported formats: PDF, DOCX and TXT · Maximum size: 10 MB"}
              </span>
            </div>

            {!uploading && (
              <span className="kr-browse-button">
                Browse files
              </span>
            )}
          </div>

          {uploadError && (
            <div className="kr-inline-error">
              <AlertCircle size={16} />
              {uploadError}
            </div>
          )}
        </section>

        <section className="kr-workspace">
          <div className="kr-document-panel">
            <div className="kr-section-heading kr-document-heading">
              <div>
                <h2>My documents</h2>
                <p>
                  {documents.length}{" "}
                  {documents.length === 1 ? "document" : "documents"} uploaded
                </p>
              </div>
            </div>

            {loadingDocuments ? (
              <div className="kr-state">
                <LoaderCircle size={27} className="kr-spin" />
                <p>Loading your documents...</p>
              </div>
            ) : documents.length === 0 ? (
              <div className="kr-state">
                <FileText size={35} />
                <strong>No documents yet</strong>
                <p>Upload your first document to get started.</p>
              </div>
            ) : (
              <div className="kr-document-list">
                {documents.map((document) => {
                  const status = getDocumentStatus(document.status)
                  const isSelected =
                    selectedDocument?.id === document.id

                  return (
                    <button
                      key={document.id}
                      className={`kr-document-item ${
                        isSelected ? "kr-document-selected" : ""
                      }`}
                      onClick={() => void handleSelectDocument(document)}
                    >
                      <span className="kr-file-icon">
                        <FileText size={21} />
                      </span>

                      <span className="kr-document-info">
                        <strong title={document.original_filename}>
                          {document.original_filename}
                        </strong>

                        <span>
                          {formatFileSize(document.file_size)}
                          <span className="kr-meta-dot">·</span>
                          {formatDate(document.created_at)}
                        </span>

                        <span
                          className={`kr-status ${status.className}`}
                        >
                          {status.icon}
                          {status.label}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="kr-details-panel">
            {!selectedDocument ? (
              <div className="kr-details-empty">
                <span className="kr-empty-icon">
                  <FileText size={32} />
                </span>

                <h2>Select a document</h2>

                <p>
                  Choose one of your uploaded documents to view its
                  summary and start a conversation.
                </p>
              </div>
            ) : (
              <>
                <div className="kr-selected-header">
                  <div className="kr-selected-title">
                    <span className="kr-file-icon kr-large-file-icon">
                      <FileText size={23} />
                    </span>

                    <div>
                      <h2 title={selectedDocument.original_filename}>
                        {selectedDocument.original_filename}
                      </h2>

                      <div className="kr-selected-meta">
                        <span>
                          {formatFileSize(selectedDocument.file_size)}
                        </span>

                        <span className="kr-meta-dot">·</span>

                        <span>
                          {formatDate(selectedDocument.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="kr-selected-actions">
                    {selectedStatus && (
                      <span
                        className={`kr-status ${selectedStatus.className}`}
                      >
                        {selectedStatus.icon}
                        {selectedStatus.label}
                      </span>
                    )}

                    <button
                      className="kr-download-button"
                      onClick={() => void handleDownload()}
                      disabled={downloading}
                      title="Download original document"
                    >
                      {downloading ? (
                        <LoaderCircle size={16} className="kr-spin" />
                      ) : (
                        <Download size={16} />
                      )}
                      Download
                    </button>

                    <button
                      className="kr-close-button"
                      onClick={() => {
                        setSelectedDocument(null)
                        setMessages([])
                        setChatError("")
                      }}
                      aria-label="Close selected document"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>

                <div className="kr-summary-section">
                  <div className="kr-subheading">
                    <Sparkles size={18} />
                    <h3>AI-generated summary</h3>
                  </div>

                  {loadingDetails ? (
                    <div className="kr-summary-loading">
                      <LoaderCircle size={19} className="kr-spin" />
                      Loading document details...
                    </div>
                  ) : selectedDocument.status.toLowerCase() !== "ready" ? (
                    <div className="kr-summary-placeholder">
                      {selectedDocument.status.toLowerCase() === "failed"
                        ? "Document processing failed. Please try uploading the file again."
                        : "Your document is being processed. The summary will appear here when it is ready."}
                    </div>
                  ) : selectedDocument.summary ? (
                    <div className="kr-summary-content">
                      {selectedDocument.summary}
                    </div>
                  ) : (
                    <div className="kr-summary-placeholder">
                      No summary is available for this document.
                    </div>
                  )}
                </div>

                <div className="kr-chat-section">
                  <div className="kr-subheading">
                    <MessageCircle size={18} />
                    <h3>Ask about this document</h3>
                  </div>

                  <p className="kr-chat-description">
                    Ask questions using information from this selected
                    document.
                  </p>

                  <div className="kr-chat-messages">
                    {messages.length === 0 && (
                      <div className="kr-chat-empty">
                        <Bot size={27} />
                        <strong>Start a conversation</strong>
                        <span>
                          Ask something about the contents of this file.
                        </span>
                      </div>
                    )}

                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`kr-message kr-message-${message.role}`}
                      >
                        {message.role === "assistant" && (
                          <span className="kr-message-avatar">
                            <Sparkles size={15} />
                          </span>
                        )}

                        <div className="kr-message-content">
                          {message.content}
                        </div>
                      </div>
                    ))}

                    {sendingMessage && (
                      <div className="kr-message kr-message-assistant">
                        <span className="kr-message-avatar">
                          <Sparkles size={15} />
                        </span>

                        <div className="kr-message-content kr-typing">
                          <span />
                          <span />
                          <span />
                        </div>
                      </div>
                    )}

                    <div ref={chatEndRef} />
                  </div>

                  {chatError && (
                    <div className="kr-inline-error">
                      <AlertCircle size={16} />
                      {chatError}
                    </div>
                  )}

                  <form
                    className="kr-chat-form"
                    onSubmit={handleSendMessage}
                  >
                    <input
                      type="text"
                      value={question}
                      onChange={(event) => setQuestion(event.target.value)}
                      placeholder={
                        selectedDocument.status.toLowerCase() === "ready"
                          ? "Ask a question about this document..."
                          : "Chat becomes available when processing is complete"
                      }
                      maxLength={2000}
                      disabled={
                        selectedDocument.status.toLowerCase() !== "ready" ||
                        sendingMessage ||
                        loadingDetails
                      }
                    />

                    <button
                      type="submit"
                      disabled={
                        !question.trim() ||
                        sendingMessage ||
                        selectedDocument.status.toLowerCase() !== "ready" ||
                        loadingDetails
                      }
                      aria-label="Send message"
                    >
                      <Send size={17} />
                    </button>
                  </form>

                  <p className="kr-chat-disclaimer">
                    Answers are generated using the selected document.
                  </p>
                </div>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}

function BrainCircuitIcon() {
  return <Sparkles size={23} />
}

export default AdminKnowledgeResources
