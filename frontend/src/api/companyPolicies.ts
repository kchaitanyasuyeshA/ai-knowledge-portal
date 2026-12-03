import { apiRequest } from "./client"

import type {
  CompanyPolicy,
  CompanyPolicyListResponse,
  CompanyPolicyUpdateRequest,
  EmployeeCompanyPolicyListResponse,
} from "../types/companyPolicy"

const ADMIN_POLICIES_ENDPOINT =
  "/api/v1/admin/company-policies"

const EMPLOYEE_POLICIES_ENDPOINT =
  "/api/v1/policies"

export async function getAdminCompanyPolicies():
  Promise<CompanyPolicyListResponse> {
  return apiRequest<CompanyPolicyListResponse>(
    ADMIN_POLICIES_ENDPOINT,
  )
}

export async function uploadCompanyPolicy(
  formData: FormData,
): Promise<CompanyPolicy> {
  return apiRequest<CompanyPolicy>(
    ADMIN_POLICIES_ENDPOINT,
    {
      method: "POST",
      body: formData,
    },
  )
}

export async function publishCompanyPolicy(
  policyId: string,
): Promise<CompanyPolicy> {
  return apiRequest<CompanyPolicy>(
    `${ADMIN_POLICIES_ENDPOINT}/${encodeURIComponent(policyId)}/publish`,
    {
      method: "POST",
    },
  )
}

export async function getAdminCompanyPolicy(
  policyId: string,
): Promise<CompanyPolicy> {
  return apiRequest<CompanyPolicy>(
    `${ADMIN_POLICIES_ENDPOINT}/${encodeURIComponent(policyId)}`,
  )
}

export async function updateAdminCompanyPolicy(
  policyId: string,
  updates: CompanyPolicyUpdateRequest,
): Promise<CompanyPolicy> {
  return apiRequest<CompanyPolicy>(
    `${ADMIN_POLICIES_ENDPOINT}/${encodeURIComponent(policyId)}`,
    { method: "PATCH", body: JSON.stringify(updates) },
  )
}

export async function deleteAdminCompanyPolicy(
  policyId: string,
): Promise<{ message: string; document_id: string; title: string }> {
  return apiRequest(
    `${ADMIN_POLICIES_ENDPOINT}/${encodeURIComponent(policyId)}`,
    { method: "DELETE" },
  )
}

export async function getEmployeeCompanyPolicies():
  Promise<EmployeeCompanyPolicyListResponse> {
  return apiRequest<EmployeeCompanyPolicyListResponse>(
    EMPLOYEE_POLICIES_ENDPOINT,
  )
}

async function downloadPolicyFile(
  endpoint: string,
  fileName: string,
): Promise<void> {
  const token = sessionStorage.getItem("access_token")

  const response = await fetch(
    `${import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"}${endpoint}`,
    {
      method: "GET",
      headers: token
        ? { Authorization: `Bearer ${token}` }
        : {},
    },
  )

  if (!response.ok) {
    let message = "Unable to download the policy file."

    try {
      const errorData = await response.json()

      if (typeof errorData.detail === "string") {
        message = errorData.detail
      }
    } catch {
      // Use the default message.
    }

    throw new Error(message)
  }

  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)

  const link = document.createElement("a")
  link.href = objectUrl
  link.download = fileName

  document.body.appendChild(link)
  link.click()
  link.remove()

  URL.revokeObjectURL(objectUrl)
}

export async function downloadAdminCompanyPolicy(
  policy: CompanyPolicy,
): Promise<void> {
  return downloadPolicyFile(
    `${ADMIN_POLICIES_ENDPOINT}/${encodeURIComponent(policy.id)}/download`,
    policy.file_name,
  )
}

export async function downloadEmployeeCompanyPolicy(
  policyId: string,
  fileName: string,
): Promise<void> {
  return downloadPolicyFile(
    `${EMPLOYEE_POLICIES_ENDPOINT}/${encodeURIComponent(policyId)}/download`,
    fileName,
  )
}
