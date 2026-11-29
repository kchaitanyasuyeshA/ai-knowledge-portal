import { Navigate, Outlet, Route, Routes } from "react-router-dom"
import { useAuth } from "./context/AuthContext"

import Login from "./pages/Login"
import Register from "./pages/Register"
import ComponentPreview from "./pages/ComponentPreview"

import EmployeeDashboard from "./pages/EmployeeDashboard"
import KnowledgeResources from "./pages/KnowledgeResources"
import ChatAssistant from "./pages/ChatAssistant"
import CreateTicket from "./pages/CreateTicket"
import MyTickets from "./pages/MyTickets"
import TicketDetails from "./pages/TicketDetails"

import AdminDashboard from "./pages/AdminDashboard"
import AdminDocuments from "./pages/AdminDocuments"
import AdminCompanyPolicies from "./pages/AdminCompanyPolicies"
import AdminEmployeeDocuments from "./pages/AdminEmployeeDocuments"
import AdminKnowledgeResources from "./pages/AdminKnowledgeResources"
import AdminAuditLogs from "./pages/AdminAuditLogs"
import AdminUsers from "./pages/AdminUsers"
import AdminTickets from "./pages/AdminTickets"
import EmployeeQuestions from "./pages/EmployeeQuestions"
import AdminEmployeeQuestions from "./pages/AdminEmployeeQuestions"

import "./App.css"

function ProtectedRoute() {
  const { isAuthenticated, user } = useAuth()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (user?.role === "admin") {
    return <Navigate to="/admin" replace />
  }

  return <Outlet />
}

function AdminRoute() {
  const { isAuthenticated, user } = useAuth()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (user?.role !== "admin") {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}

function App() {
  const { isAuthenticated, user } = useAuth()

  const homePath = isAuthenticated
    ? user?.role === "admin"
      ? "/admin"
      : "/dashboard"
    : "/login"

  return (
    <div className="app-shell">
      <Routes>
        <Route path="/" element={<Navigate to={homePath} replace />} />

        <Route
          path="/login"
          element={
            isAuthenticated ? (
              <Navigate to={homePath} replace />
            ) : (
              <Login />
            )
          }
        />

        <Route
          path="/register"
          element={
            isAuthenticated ? (
              <Navigate to={homePath} replace />
            ) : (
              <Register />
            )
          }
        />

        {/* Employee routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<EmployeeDashboard />} />
          <Route path="/assistant" element={<ChatAssistant />} />
          <Route path="/knowledge-resources" element={<KnowledgeResources />} />
          <Route path="/tickets/create" element={<CreateTicket />} />
          <Route path="/tickets" element={<MyTickets />} />
          <Route path="/tickets/:id" element={<TicketDetails />} />
          <Route path="/employee-questions" element={<EmployeeQuestions />} />
        </Route>

        {/* Administrator routes */}
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/documents" element={<AdminDocuments />} />
          <Route
            path="/admin/company-policies"
            element={<AdminCompanyPolicies />}
          />
          <Route
            path="/admin/employee-documents"
            element={<AdminEmployeeDocuments />}
          />
          <Route
            path="/admin/knowledge-resources"
            element={<AdminKnowledgeResources />}
          />
          <Route path="/admin/tickets" element={<AdminTickets />} />
          <Route
            path="/admin/employee-questions"
            element={<AdminEmployeeQuestions />}
          />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/audit-logs" element={<AdminAuditLogs />} />
        </Route>

        {import.meta.env.DEV && <Route path="/component-preview" element={<ComponentPreview />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default App
