import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { BrainCircuit, Mail, Lock, Eye, EyeOff, UserPlus } from "lucide-react"

import { useAuth } from "../context/AuthContext"
import { ApiError } from "../api/client"

function Register() {
  const navigate = useNavigate()
  const { registerUser } = useAuth()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setSuccess("")

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.")
      return
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }

    setIsSubmitting(true)

    try {
      await registerUser({
        email: email.trim(),
        password,
      })

      setSuccess("Your employee account has been created. You can now sign in.")
      setTimeout(() => navigate("/login"), 1200)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to create your account. Please try again.",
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
          <h1>One place for knowledge and employee support.</h1>
          <p>
            Join your organization's knowledge workspace and get help with
            company information and support requests.
          </p>
        </div>

        <div className="visual-features">
          <div className="visual-feature">
            <UserPlus size={19} />
            <span>Create your employee account</span>
          </div>
          <div className="visual-feature">
            <Mail size={19} />
            <span>Use your work email to register</span>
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
            <h2>Create your account</h2>
            <p>Register with your work email to get started.</p>
          </div>

          {error && <div className="auth-error" role="alert">{error}</div>}
          {success && <div className="auth-success" role="status">{success}</div>}

          <form onSubmit={handleSubmit}>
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
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  minLength={8}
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
              <p className="password-hint">Use at least 8 characters.</p>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="confirmPassword">
                Confirm password
              </label>
              <div className="input-wrap">
                <Lock className="input-icon" size={18} />
                <input
                  id="confirmPassword"
                  className="form-input"
                  type="password"
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </div>
            </div>

            <button className="primary-button" type="submit" disabled={isSubmitting || Boolean(success)}>
              {isSubmitting ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </section>
    </main>
  )
}

export default Register
