
import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react"

import * as authApi from "../api/auth"
import type { LoginRequest, RegisterRequest, User } from "../types/auth"

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  loginUser: (credentials: LoginRequest, expectedRole: User["role"]) => Promise<User>
  registerUser: (details: RegisterRequest) => Promise<User>
  logoutUser: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function getStoredUser(): User | null {
  const token = sessionStorage.getItem("access_token")
  const storedUser = sessionStorage.getItem("current_user")

  if (!token || !storedUser) {
    sessionStorage.removeItem("access_token")
    sessionStorage.removeItem("current_user")
    return null
  }

  try {
    return JSON.parse(storedUser) as User
  } catch {
    sessionStorage.removeItem("current_user")
    sessionStorage.removeItem("access_token")
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(getStoredUser)

  async function loginUser(
    credentials: LoginRequest,
    expectedRole: User["role"],
  ): Promise<User> {
    const response = await authApi.login(credentials, expectedRole)

    sessionStorage.setItem("current_user", JSON.stringify(response.user))
    setUser(response.user)

    return response.user
  }

  async function registerUser(details: RegisterRequest): Promise<User> {
    return authApi.register(details)
  }

  function logoutUser() {
    authApi.logout()
    sessionStorage.removeItem("current_user")
    setUser(null)
  }

  const isAuthenticated = Boolean(
    user && sessionStorage.getItem("access_token"),
  )

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoading: false,
        loginUser,
        registerUser,
        logoutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider")
  }

  return context
}
