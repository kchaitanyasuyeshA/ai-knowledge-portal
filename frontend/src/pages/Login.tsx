import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  BrainCircuit,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  BookOpen,
  MessageSquare,
  UserRound,
} from "lucide-react"

import { useAuth } from "../context/AuthContext"
import type { User } from "../types/auth"

function Login() {
  const navigate = useNavigate()
  const { loginUser } = useAuth()

  const [selectedRole, setSelectedRole] = useState<User["role"]>("employee")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setIsSubmitting(true)

    try {
      const user = await loginUser(
        {
          email: email.trim(),
          password,
        },
        selectedRole,
      )

      navigate(user.role === "admin" ? "/admin" : "/dashboard")
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please try again.",
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-visual">
        <div className="brand">
          <span className="brand-mark"><BrainCircuit size={25} /></span>
          <span>KnowledgeHub</span>
        </div>

        <div className="visual-content">
          <h1>Knowledge at work. Support when you need it.</h1>
          <p>
            Your central workspace for company knowledge, AI-powered answers,
            and employee support requests.
          </p>
        </div>

        <div className="visual-features">
          <div className="visual-feature">
            <BookOpen size={19} />
            <span>Find trusted company information</span>
          </div>
          <div className="visual-feature">
            <MessageSquare size={19} />
            <span>Get answers from the AI assistant</span>
          </div>
          <div className="visual-feature">
            <ShieldCheck size={19} />
            <span>Manage support requests securely</span>
          </div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-form-wrap">
          <div className="brand mobile-brand">
            <span className="brand-mark"><BrainCircuit size={23} /></span>
            <span>KnowledgeHub</span>
          </div>

          <div className="auth-heading">
            <h2>Welcome back</h2>
            <p>Sign in to access your knowledge and support workspace.</p>
          </div>

          {error && <div className="auth-error" role="alert">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Sign in as</label>

              <div className="auth-role-selector">
                <button
                  type="button"
                  className={`auth-role-option ${selectedRole === "employee" ? "active" : ""}`}
                  onClick={() => setSelectedRole("employee")}
                  disabled={isSubmitting}
                  aria-pressed={selectedRole === "employee"}
                >
                  <UserRound size={18} />
                  <span>Employee</span>
                </button>

                <button
                  type="button"
                  className={`auth-role-option ${selectedRole === "admin" ? "active" : ""}`}
                  onClick={() => setSelectedRole("admin")}
                  disabled={isSubmitting}
                  aria-pressed={selectedRole === "admin"}
                >
                  <ShieldCheck size={18} />
                  <span>Admin</span>
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="email">Work email</label>
              <div className="input-wrap">
                <Mail className="input-icon" size={18} />
                <input
                  id="email"
                  className="form-input"
                  type="email"
                  placeholder="you@company.com"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">Password</label>
              <div className="input-wrap">
                <Lock className="input-icon" size={18} />
                <input
                  id="password"
                  className="form-input has-toggle"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  className="password-toggle"
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              className="primary-button"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="auth-switch">
            Don't have an account? <Link to="/register">Create an account</Link>
          </p>
        </div>
      </section>
    </main>
  )
}

export default Login
