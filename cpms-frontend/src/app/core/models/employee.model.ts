export type EmploymentStatus = 'ACTIVE' | 'INACTIVE';

export interface EmployeeRequest {
  employeeCode: string;
  fullName: string;
  department?: string | null;
  designation?: string | null;
  phone?: string | null;
  joiningDate?: string | null;
  userId?: string | null;
}

export interface EmployeeResponse {
  id: string;
  employeeCode: string;
  fullName: string;
  department: string | null;
  designation: string | null;
  phone: string | null;
  joiningDate: string | null;
  employmentStatus: EmploymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeQuery {
  q?: string;
  department?: string;
  designation?: string;
  status?: EmploymentStatus;
  page?: number;
  size?: number;
}
