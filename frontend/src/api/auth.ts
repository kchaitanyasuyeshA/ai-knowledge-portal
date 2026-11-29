import { apiRequest } from "./client"
import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  User,
} from "../types/auth"

export async function login(
  credentials: LoginRequest,
  expectedRole: User["role"],
): Promise<LoginResponse> {
  const response = await apiRequest<LoginResponse>(
    "/api/v1/auth/login",
    {
      method: "POST",
      body: JSON.stringify(credentials),
    },
  )

  if (response.user.role !== expectedRole) {
    throw new Error(
      `This account is registered as ${response.user.role}. Please select ${response.user.role} to sign in.`,
    )
  }

  sessionStorage.setItem("access_token", response.access_token)

  return response
}

export async function register(
  details: RegisterRequest,
): Promise<User> {
  return apiRequest<User>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(details),
  })
}

export function logout(): void {
  sessionStorage.removeItem("access_token")
}
