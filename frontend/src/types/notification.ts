export interface NotificationItem {
  id: string
  notification_type: string
  title: string
  message: string
  reference_type: string | null
  reference_id: string | null
  is_read: boolean
  created_at: string
}

export interface NotificationListResponse {
  notifications: NotificationItem[]
  total: number
  unread_count: number
}

export interface NotificationReadResponse {
  message: string
  notification_id: string | null
  unread_count: number
}