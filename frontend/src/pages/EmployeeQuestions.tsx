
import { useCallback, useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  ArrowLeft,
  MessageSquare,
  Send,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Clock3,
} from "lucide-react"

import {
  createEmployeeQuestion,
  getMyEmployeeQuestions,
  getMyEmployeeQuestion,
} from "../api/employeeQuestions"

import type {
  EmployeeQuestionCategory,
  EmployeeQuestionListItem,
  EmployeeQuestionDetail,
} from "../types/employeeQuestion"

const categories: { value: EmployeeQuestionCategory; label: string }[] = [
  { value: "question", label: "Question" },
  { value: "feedback", label: "Feedback" },
  { value: "suggestion", label: "Suggestion" },
  { value: "clarification", label: "Clarification" },
]

function EmployeeQuestions() {
  const navigate = useNavigate()

  const [questions, setQuestions] = useState<EmployeeQuestionListItem[]>([])
  const [selectedQuestion, setSelectedQuestion] =
    useState<EmployeeQuestionDetail | null>(null)

  const [subject, setSubject] = useState("")
  const [message, setMessage] = useState("")
  const [category, setCategory] =
    useState<EmployeeQuestionCategory>("question")

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const loadQuestions = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      setError("")

      const result = await getMyEmployeeQuestions()
      setQuestions(result)

      if (selectedQuestion) {
        const updated = await getMyEmployeeQuestion(
          selectedQuestion.question_id,
        )
        setSelectedQuestion(updated)
      }
    } catch (err) {
      if (!silent) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load your questions.",
        )
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }, [selectedQuestion])

  useEffect(() => {
    void loadQuestions()

    const intervalId = window.setInterval(() => {
      void loadQuestions(true)
    }, 10000)

    return () => window.clearInterval(intervalId)
  }, [loadQuestions])

  const handleSelectQuestion = async (questionId: string) => {
    try {
      setError("")
      const detail = await getMyEmployeeQuestion(questionId)
      setSelectedQuestion(detail)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load question details.",
      )
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")
    setSuccess("")

    try {
      setSubmitting(true)

      const result = await createEmployeeQuestion({
        subject: subject.trim(),
        message: message.trim(),
        category,
      })

      setSubject("")
      setMessage("")
      setCategory("question")

      setSuccess(result.message || "Your submission was sent successfully.")

      const detail = await getMyEmployeeQuestion(result.question_id)
      setSelectedQuestion(detail)

      const updatedList = await getMyEmployeeQuestions()
      setQuestions(updatedList)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit your question. Please try again.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  const statusLabel = (status: string) => {
    switch (status) {
      case "under_review":
        return "Under review"
      case "responded":
        return "Responded"
      case "closed":
        return "Closed"
      default:
        return "Submitted"
    }
  }

  return (
    <div className="employee-questions-page">
      <header className="employee-questions-header">
        <button
          className="employee-questions-back"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={18} />
          Back to dashboard
        </button>

        <div>
          <span className="employee-questions-eyebrow">
            EMPLOYEE SUPPORT
          </span>
          <h1>Questions & Feedback</h1>
          <p>
            Share your questions, feedback, or suggestions with the
            administration team.
          </p>
        </div>
      </header>

      <div className="employee-questions-grid">
        <section className="employee-question-form-panel">
          <div className="employee-question-panel-heading">
            <MessageSquare size={21} />
            <div>
              <h2>Submit a new request</h2>
              <p>Your submission will be visible to the admin team.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <label htmlFor="question-category">Category</label>
            <select
              id="question-category"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as EmployeeQuestionCategory)
              }
            >
              {categories.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <label htmlFor="question-subject">Subject</label>
            <input
              id="question-subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="Enter a short subject"
              minLength={5}
              maxLength={255}
              required
            />

            <label htmlFor="question-message">Your message</label>
            <textarea
              id="question-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Describe your question or feedback..."
              rows={6}
              minLength={10}
              maxLength={5000}
              required
            />

            {error && (
              <div className="employee-question-alert error">
                <AlertCircle size={17} />
                {error}
              </div>
            )}

            {success && (
              <div className="employee-question-alert success">
                <CheckCircle2 size={17} />
                {success}
              </div>
            )}

            <button
              type="submit"
              className="employee-question-submit"
              disabled={submitting}
            >
              <Send size={17} />
              {submitting ? "Submitting..." : "Submit"}
            </button>
          </form>
        </section>

        <section className="employee-question-history-panel">
          <div className="employee-question-panel-heading">
            <Clock3 size={21} />
            <div>
              <h2>Your submissions</h2>
              <p>View the status and responses to your submissions.</p>
            </div>

            <button
              className="employee-question-refresh"
              onClick={() => void loadQuestions()}
              disabled={loading}
              title="Refresh submissions"
              aria-label="Refresh submissions"
            >
              <RefreshCw size={17} />
            </button>
          </div>

          {loading && (
            <p className="employee-question-muted">
              Loading your submissions...
            </p>
          )}

          {!loading && questions.length === 0 && (
            <div className="employee-question-empty">
              <MessageSquare size={30} />
              <strong>No submissions yet</strong>
              <p>Your questions and feedback will appear here.</p>
            </div>
          )}

          {!loading && questions.length > 0 && (
            <div className="employee-question-list">
              {questions.map((question) => (
                <button
                  type="button"
                  key={question.question_id}
                  className={`employee-question-list-item ${
                    selectedQuestion?.question_id === question.question_id
                      ? "selected"
                      : ""
                  }`}
                  onClick={() =>
                    void handleSelectQuestion(question.question_id)
                  }
                >
                  <span className="employee-question-list-title">
                    {question.subject}
                  </span>
                  <span className="employee-question-list-meta">
                    {question.category} ·{" "}
                    {new Date(question.created_at).toLocaleDateString()}
                  </span>
                  <span
                    className={`employee-question-status ${question.status}`}
                  >
                    {statusLabel(question.status)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {selectedQuestion && (
            <div className="employee-question-detail">
              <h3>{selectedQuestion.subject}</h3>
              <span
                className={`employee-question-status ${selectedQuestion.status}`}
              >
                {statusLabel(selectedQuestion.status)}
              </span>

              <p className="employee-question-detail-label">
                Your message
              </p>
              <p className="employee-question-message">
                {selectedQuestion.message}
              </p>

              <p className="employee-question-detail-label">
                Admin response
              </p>

              {selectedQuestion.admin_response ? (
                <div className="employee-question-response">
                  <strong>Response from administration</strong>
                  <p>{selectedQuestion.admin_response}</p>
                  {selectedQuestion.responded_at && (
                    <span>
                      Responded on{" "}
                      {new Date(
                        selectedQuestion.responded_at,
                      ).toLocaleString()}
                    </span>
                  )}
                </div>
              ) : (
                <div className="employee-question-pending">
                  Your submission is awaiting an admin response.
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default EmployeeQuestions
