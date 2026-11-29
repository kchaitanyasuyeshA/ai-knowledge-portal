import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import {
  LayoutDashboard,
  FileText,
  ClipboardList,
  Users,
  LogOut,
  UserPlus,
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle,
  ShieldCheck,
  AlertCircle,
} from "lucide-react"

import { createAdministrator } from "../api/admin"
import { ApiError } from "../api/client"
import { useAuth } from "../context/AuthContext"

export default function AdminUsers() {
  const { user, logoutUser } = useAuth()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setError("")
    setSuccess("")

    const normalizedEmail = email.trim().toLowerCase()

    if (!normalizedEmail) {
      setError("Please enter an email address.")
      return
    }

    if (password.length < 8 || password.length > 128) {
      setError("Password must contain between 8 and 128 characters.")
      return
    }

    setIsSubmitting(true)

    try {
      const createdUser = await createAdministrator({
        email: normalizedEmail,
        password,
      })

      setSuccess(
        `Administrator account created successfully for ${createdUser.email}.`,
      )

      setEmail("")
      setPassword("")
      setShowPassword(false)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError("Unable to create the administrator account. Please try again.")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-icon">
            <ShieldCheck size={22} />
          </div>
          <span>Knowledge Portal</span>
        </div>

        <div className="admin-sidebar-label">ADMIN WORKSPACE</div>

        <nav className="admin-nav">
          <Link to="/admin" className="admin-nav-link">
            <LayoutDashboard size={18} />
            <span>Overview</span>
          </Link>

          <Link to="/admin/documents" className="admin-nav-link">
            <FileText size={18} />
            <span>Documents</span>
          </Link>

          <Link to="/admin/users" className="admin-nav-link active">
            <Users size={18} />
            <span>Manage Administrators</span>
          </Link>

          <Link to="/admin/audit-logs" className="admin-nav-link">
            <ClipboardList size={18} />
            <span>Audit Logs</span>
          </Link>
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-user-card">
            <div className="admin-avatar">
              {user?.email?.charAt(0).toUpperCase() || "A"}
            </div>

            <div className="admin-user-info">
              <strong>Administrator</strong>
              <span>{user?.email}</span>
            </div>
          </div>

          <button
            className="admin-logout-button"
            onClick={logoutUser}
            type="button"
          >
            <LogOut size={17} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <div className="admin-topbar">
          <div>
            <div className="admin-breadcrumb">
              Admin Workspace / Manage Administrators
            </div>
            <h1>Manage Administrators</h1>
            <p>
              Create administrator accounts and manage access to the admin
              workspace.
            </p>
          </div>
        </div>

        <section className="admin-user-create-panel">
          <div className="admin-user-create-heading">
            <div className="admin-user-create-icon">
              <UserPlus size={22} />
            </div>
            <div>
              <h2>Add Administrator</h2>
              <p>
                Create a new account with administrator privileges.
              </p>
            </div>
          </div>

          {error && (
            <div className="admin-error-banner" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="admin-success-banner" role="status">
              <CheckCircle size={18} />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="admin-user-form-group">
              <label htmlFor="admin-email">Administrator email</label>

              <div className="admin-user-input-wrapper">
                <Mail size={18} />
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="admin@company.com"
                  autoComplete="email"
                  maxLength={255}
                  required
                  disabled={isSubmitting}
                />
              </div>
            </div>

            <div className="admin-user-form-group">
              <label htmlFor="admin-password">Temporary password</label>

              <div className="admin-user-input-wrapper">
                <Lock size={18} />
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter a temporary password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  disabled={isSubmitting}
                />

                <button
                  type="button"
                  className="admin-user-password-toggle"
                  onClick={() => setShowPassword((previous) => !previous)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              <small>
                Use at least 8 characters. The password will be securely
                hashed by the backend.
              </small>
            </div>

            <div className="admin-user-security-note">
              <ShieldCheck size={19} />
              <span>
                This account will receive full administrator access. Share
                the temporary password securely and do not send it through
                public channels.
              </span>
            </div>

            <button
              type="submit"
              className="admin-user-submit-button"
              disabled={isSubmitting}
            >
              <UserPlus size={17} />
              {isSubmitting ? "Creating account..." : "Create Administrator"}
            </button>
          </form>
        </section>
      </main>
    </div>
  )
}
