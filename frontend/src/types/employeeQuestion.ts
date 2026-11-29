export type EmployeeQuestionCategory =
  | "question"
  | "feedback"
  | "suggestion"
  | "clarification"

export type EmployeeQuestionStatus =
  | "submitted"
  | "under_review"
  | "responded"
  | "closed"

export interface EmployeeQuestionCreateRequest {
  subject: string
  message: string
  category: EmployeeQuestionCategory
}

export interface EmployeeQuestionListItem {
  question_id: string
  subject: string
  category: EmployeeQuestionCategory
  status: EmployeeQuestionStatus
  created_at: string
  updated_at: string
}

export interface EmployeeQuestionDetail {
  question_id: string
  subject: string
  message: string
  category: EmployeeQuestionCategory
  status: EmployeeQuestionStatus
  admin_response: string | null
  responded_at: string | null
  created_at: string
  updated_at: string
}

export interface EmployeeQuestionCreatedResponse {
  question_id: string
  subject: string
  category: EmployeeQuestionCategory
  status: EmployeeQuestionStatus
  message: string
}

export interface AdminEmployeeQuestionListItem {
  question_id: string
  employee_id: string
  employee_email: string
  subject: string
  category: EmployeeQuestionCategory
  status: EmployeeQuestionStatus
  created_at: string
}

export interface AdminEmployeeQuestionListResponse {
  questions: AdminEmployeeQuestionListItem[]
  total: number
}

export interface AdminEmployeeQuestionDetail {
  question_id: string
  employee_id: string
  employee_email: string
  subject: string
  message: string
  category: EmployeeQuestionCategory
  status: EmployeeQuestionStatus
  admin_response: string | null
  responded_by: string | null
  responded_at: string | null
  created_at: string
  updated_at: string
}

export interface AdminQuestionResponseRequest {
  response: string
}

export interface AdminQuestionStatusUpdateRequest {
  status: "submitted" | "under_review" | "closed"
}