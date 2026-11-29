import { apiRequest } from "./client"

import type {
  EmployeeQuestionCreateRequest,
  EmployeeQuestionCreatedResponse,
  EmployeeQuestionListItem,
  EmployeeQuestionDetail,
  AdminEmployeeQuestionListResponse,
  AdminEmployeeQuestionDetail,
  AdminQuestionResponseRequest,
  AdminQuestionStatusUpdateRequest,
} from "../types/employeeQuestion"

const EMPLOYEE_QUESTIONS_ENDPOINT = "/api/v1/employee-questions"
const ADMIN_QUESTIONS_ENDPOINT = "/api/v1/admin/employee-questions"

// Employee endpoints

export async function createEmployeeQuestion(
  request: EmployeeQuestionCreateRequest,
): Promise<EmployeeQuestionCreatedResponse> {
  return apiRequest<EmployeeQuestionCreatedResponse>(
    EMPLOYEE_QUESTIONS_ENDPOINT,
    {
      method: "POST",
      body: JSON.stringify(request),
    },
  )
}

export async function getMyEmployeeQuestions(): Promise<EmployeeQuestionListItem[]> {
  return apiRequest<EmployeeQuestionListItem[]>(
    EMPLOYEE_QUESTIONS_ENDPOINT,
  )
}

export async function getMyEmployeeQuestion(
  questionId: string,
): Promise<EmployeeQuestionDetail> {
  return apiRequest<EmployeeQuestionDetail>(
    `${EMPLOYEE_QUESTIONS_ENDPOINT}/${encodeURIComponent(questionId)}`,
  )
}

// Admin endpoints

export async function getAdminEmployeeQuestions(
  filters: {
    limit?: number
    offset?: number
  } = {},
  onResponseStatus?: (status: number) => void,
): Promise<AdminEmployeeQuestionListResponse> {
  const params = new URLSearchParams()

  if (filters.limit !== undefined) {
    params.set("limit", String(filters.limit))
  }

  if (filters.offset !== undefined) {
    params.set("offset", String(filters.offset))
  }

  const query = params.toString()

  return apiRequest<AdminEmployeeQuestionListResponse>(
    `${ADMIN_QUESTIONS_ENDPOINT}${query ? `?${query}` : ""}`,
    {},
    onResponseStatus,
  )
}

export async function getAdminEmployeeQuestion(
  questionId: string,
): Promise<AdminEmployeeQuestionDetail> {
  return apiRequest<AdminEmployeeQuestionDetail>(
    `${ADMIN_QUESTIONS_ENDPOINT}/${encodeURIComponent(questionId)}`,
  )
}

export async function respondToEmployeeQuestion(
  questionId: string,
  request: AdminQuestionResponseRequest,
): Promise<AdminEmployeeQuestionDetail> {
  return apiRequest<AdminEmployeeQuestionDetail>(
    `${ADMIN_QUESTIONS_ENDPOINT}/${encodeURIComponent(questionId)}/response`,
    {
      method: "POST",
      body: JSON.stringify(request),
    },
  )
}

export async function updateEmployeeQuestionStatus(
  questionId: string,
  request: AdminQuestionStatusUpdateRequest,
): Promise<AdminEmployeeQuestionDetail> {
  return apiRequest<AdminEmployeeQuestionDetail>(
    `${ADMIN_QUESTIONS_ENDPOINT}/${encodeURIComponent(questionId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(request),
    },
  )
}