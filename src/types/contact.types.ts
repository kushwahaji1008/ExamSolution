export enum SupportRequestType {
  NeedHelp = 0,
  RequestCourse = 1,
  RequestExamSeries = 2,
  TechnicalIssue = 3,
  BillingAndCoins = 4,
  Other = 5,
}

export enum SupportRequestStatus {
  Open = 0,
  InReview = 1,
  Resolved = 2,
  Closed = 3,
}

export interface SupportRequestItem {
  id: string;
  referenceCode: string;
  userId?: string | null;
  fullName: string;
  email: string;
  phone?: string | null;
  requestType: SupportRequestType;
  requestedItemTitle?: string | null;
  subject: string;
  message: string;
  status: SupportRequestStatus;
  adminNote?: string | null;
  handledBy?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface CreateSupportRequestPayload {
  fullName: string;
  email: string;
  phone?: string;
  requestType: SupportRequestType;
  requestedItemTitle?: string;
  subject: string;
  message: string;
}

export interface SupportRequestsPageResponse {
  totalRecords: number;
  page: number;
  pageSize: number;
  items: SupportRequestItem[];
}
