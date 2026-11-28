export interface ApiError {
  status: number;
  message: string;
  details?: string[];
  isServiceUnavailable?: boolean;
}

export interface MessageResponse {
  message: string;
}

export interface PaginatedResponse<T> {
  totalRecords: number;
  page: number;
  pageSize: number;
  totalPages: number;
  data: T[];
}
