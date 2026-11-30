export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
export type ProjectPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export const PROJECT_STATUSES: readonly ProjectStatus[] = [
  'PLANNING',
  'ACTIVE',
  'ON_HOLD',
  'COMPLETED',
];

export const PROJECT_PRIORITIES: readonly ProjectPriority[] = [
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL',
];

export interface ProjectRequest {
  projectCode: string;
  name: string;
  description?: string | null;
  managerId: string;
  status?: ProjectStatus | null;
  priority?: ProjectPriority | null;
  startDate?: string | null;
  endDate?: string | null;
  repositoryUrl?: string | null;
}

export interface ProjectResponse {
  id: string;
  projectCode: string;
  name: string;
  description: string | null;
  managerId: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  startDate: string | null;
  endDate: string | null;
  repositoryUrl: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMemberResponse {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  department: string | null;
  designation: string | null;
  assignedAt: string;
}

export interface ProjectTeamResponse {
  teamId: string;
  name: string;
  assignedAt: string;
}

export interface ProjectQuery {
  q?: string;
  status?: ProjectStatus;
  priority?: ProjectPriority;
  managerId?: string;
  page?: number;
  size?: number;
}
