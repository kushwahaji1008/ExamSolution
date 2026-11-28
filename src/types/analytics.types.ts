export enum ReportStatus {
  Pending = 0,
  Processing = 1,
  Completed = 2,
  Failed = 3,
}

export interface AnalyticsReport {
  id: string;
  name: string;
  type: string;
  status: ReportStatus;
  requestedBy: string;
  createdAt: string;
  generatedAt?: string | null;
  downloadUrl?: string | null;
  errorMessage?: string | null;
  filters: Record<string, string>;
}

export interface CreateReportRequest {
  name: string;
  type: string;
  filters: Record<string, string>;
}

export interface AdminDashboardStats {
  totalUsers: number;
  activeExams: number;
  revenue: number;
}

export interface StudentDashboardStats {
  examsTaken: number;
  averageScore: number;
  upcomingExams: number;
}

export interface InstructorDashboardStats {
  coursesCreated: number;
  totalStudentsEnrolled: number;
}

export interface PlatformOverviewStats {
  uptime: string;
  activeConnections: number;
}
