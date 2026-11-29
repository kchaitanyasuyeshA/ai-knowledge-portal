
import { apiRequest } from "./client"

import type {
  NotificationListResponse,
  NotificationReadResponse,
} from "../types/notification"

const NOTIFICATIONS_ENDPOINT = "/api/v1/notifications"

export async function getMyNotifications(
  limit = 30,
  offset = 0,
): Promise<NotificationListResponse> {
  return apiRequest<NotificationListResponse>(
    `${NOTIFICATIONS_ENDPOINT}?limit=${limit}&offset=${offset}`,
  )
}

export async function getUnreadNotificationCount(): Promise<{
  unread_count: number
}> {
  return apiRequest<{ unread_count: number }>(
    `${NOTIFICATIONS_ENDPOINT}/unread-count`,
  )
}

export async function markNotificationAsRead(
  notificationId: string,
): Promise<NotificationReadResponse> {
  return apiRequest<NotificationReadResponse>(
    `${NOTIFICATIONS_ENDPOINT}/${encodeURIComponent(notificationId)}/read`,
    {
      method: "PATCH",
    },
  )
}

export async function markAllNotificationsAsRead(): Promise<NotificationReadResponse> {
  return apiRequest<NotificationReadResponse>(
    `${NOTIFICATIONS_ENDPOINT}/read-all`,
    {
      method: "PATCH",
    },
  )
}
