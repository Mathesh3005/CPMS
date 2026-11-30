export type NotificationResourceType = 'PROJECT' | 'TASK' | 'EMPLOYEE' | 'TEAM';

export interface NotificationResponse {
  id: string;
  type: string;
  title: string;
  message: string;
  resourceType: NotificationResourceType;
  resourceId: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface UnreadCountResponse {
  unreadCount: number;
}

export interface MarkAllReadResponse {
  updatedCount: number;
}
