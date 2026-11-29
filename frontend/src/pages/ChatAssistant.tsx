
import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import {
  ArrowLeft,
  Bot,
  BrainCircuit,
  FileText,
  Send,
  User,
  Sparkles,
  LoaderCircle,
} from "lucide-react"

import { sendChatMessage } from "../api/chat"
import { ApiError } from "../api/client"
import type { ChatMessage, ChatSource } from "../types/chat"
import { useAuth } from "../context/AuthContext"

interface Message {
  id: number
  role: "assistant" | "user"
  content: string
  sources?: ChatSource[]
}

function ChatAssistant() {
  const { user } = useAuth()

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      role: "assistant",
      content:
        "Hello! I'm your AI Knowledge Assistant. Ask me questions about company policies, procedures, and internal documentation. I'll use available knowledge sources to help answer your questions.",
    },
  ])

  const [conversationHistory, setConversationHistory] = useState<ChatMessage[]>([])
  const [question, setQuestion] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [nextId, setNextId] = useState(2)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedQuestion = question.trim()

    if (!trimmedQuestion || isLoading) return

    const currentId = nextId

    setMessages((previous) => [
      ...previous,
      {
        id: currentId,
        role: "user",
        content: trimmedQuestion,
      },
    ])

    setNextId((previous) => previous + 1)
    setQuestion("")
    setError("")
    setIsLoading(true)

    try {
      const response = await sendChatMessage({
        question: trimmedQuestion,
        top_k: 5,
        history: conversationHistory.slice(-10),
      })

      setMessages((previous) => [
        ...previous,
        {
          id: currentId + 1,
          role: "assistant",
          content: response.answer,
          sources: response.sources,
        },
      ])

      setConversationHistory((previous) => [
        ...previous,
        { role: "user" as const, content: trimmedQuestion },
        { role: "assistant" as const, content: response.answer },
      ].slice(-10))

      setNextId((previous) => previous + 1)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to get an answer. Please try again.",
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="chat-page">
      <header className="chat-header">
        <Link to="/dashboard" className="chat-back-link">
          <ArrowLeft size={18} />
          <span>Dashboard</span>
        </Link>

        <div className="chat-header-brand">
          <span className="chat-brand-icon">
            <BrainCircuit size={21} />
          </span>
          <div>
            <strong>AI Knowledge Assistant</strong>
            <span>Company knowledge workspace</span>
          </div>
        </div>

        <span className="chat-user-label">
          {user?.email}
        </span>
      </header>

      <section className="chat-workspace">
        <div className="chat-intro">
          <span className="chat-intro-icon">
            <Sparkles size={22} />
          </span>
          <h1>How can I help you today?</h1>
          <p>
            Ask questions about your organization's knowledge and
            documentation.
          </p>
        </div>

        <div className="chat-messages" aria-live="polite">
          {messages.map((message) => (
            <article
              key={message.id}
              className={`chat-message ${message.role}`}
            >
              <div className="chat-message-avatar">
                {message.role === "assistant"
                  ? <Bot size={19} />
                  : <User size={19} />}
              </div>

              <div className="chat-message-content">
                <span className="chat-message-author">
                  {message.role === "assistant" ? "Knowledge Assistant" : "You"}
                </span>

                <div className="chat-message-bubble">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {message.content}
                  </ReactMarkdown>
                </div>

                {message.sources && message.sources.length > 0 && (
                  <div className="chat-sources">
                    <div className="chat-sources-heading">
                      <FileText size={15} />
                      <strong>Sources</strong>
                    </div>

                    <div className="chat-source-list">
                      {message.sources.map((source, index) => (
                        <span
                          className="chat-source-item"
                          key={`${source.document_id}-${source.version}-${index}`}
                        >
                          {source.document_id} · Version {source.version}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </article>
          ))}

          {isLoading && (
            <article className="chat-message assistant">
              <div className="chat-message-avatar">
                <Bot size={19} />
              </div>
              <div className="chat-message-content">
                <span className="chat-message-author">
                  Knowledge Assistant
                </span>
                <div className="chat-message-bubble chat-loading">
                  <LoaderCircle size={17} className="chat-spinner" />
                  Searching knowledge and preparing an answer...
                </div>
              </div>
            </article>
          )}
        </div>

        {error && (
          <div className="chat-error" role="alert">
            {error}
          </div>
        )}

        <form className="chat-input-form" onSubmit={handleSubmit}>
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask a question about company knowledge..."
            rows={2}
            maxLength={2000}
            disabled={isLoading}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }
            }}
          />

          <div className="chat-input-footer">
            <span>Press Enter to send · Shift + Enter for a new line</span>
            <span>{question.length}/2000</span>
            <button
              type="submit"
              className="chat-send-button"
              disabled={!question.trim() || isLoading}
              aria-label="Send question"
            >
              {isLoading ? <LoaderCircle size={18} /> : <Send size={18} />}
              Send
            </button>
          </div>
        </form>

        <p className="chat-disclaimer">
          AI-generated responses may need verification. Check the source
          references when making important decisions.
        </p>
      </section>
    </main>
  )
}

export default ChatAssistant
