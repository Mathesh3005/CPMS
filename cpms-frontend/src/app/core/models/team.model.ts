export interface TeamRequest {
  name: string;
  description?: string | null;
}

export interface TeamResponse {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeamMemberResponse {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  department: string | null;
  designation: string | null;
  joinedAt: string;
}

export interface TeamQuery {
  q?: string;
  active?: boolean;
  page?: number;
  size?: number;
}
