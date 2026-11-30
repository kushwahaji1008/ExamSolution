export enum SessionStatus {
  Active = 0,
  Completed = 1,
  Flagged = 2,
  Suspended = 3,
}

export enum ViolationType {
  TabSwitch = 0,
  WindowSwitch = 1,
  MultipleFaces = 2,
  NoFaceDetected = 3,
  LookingAway = 4,
  PhoneDetected = 5,
  BookDetected = 6,
  SuspiciousMovement = 7,
  AudioAnomaly = 8,
  FullscreenExit = 9,
  NetworkDisconnect = 10,
  UnauthorizedDevice = 11,
  CopyPasteAttempt = 12,
  RightClickAttempt = 13,
  ScreenRecordingDetected = 14,
  VMDetected = 15,
}

export enum ViolationSeverity {
  Low = 0,
  Medium = 1,
  High = 2,
  Critical = 3,
}

export enum SnapshotType {
  Periodic = 0,
  ViolationTriggered = 1,
  Manual = 2,
  StartOfExam = 3,
  EndOfExam = 4,
}

export enum RiskLevel {
  Low = 0,
  Medium = 1,
  High = 2,
  Critical = 3,
}

export interface AIAnalysis {
  faceCount: number;
  faceDetected: boolean;
  multipleFaces: boolean;
  lookingAway: boolean;
  phoneDetected: boolean;
  bookDetected: boolean;
  confidenceScore: number;
  warnings: string[];
}

export interface Violation {
  id: string;
  timestamp: string;
  type: ViolationType;
  description: string;
  severity: ViolationSeverity;
  snapshotUrl?: string | null;
  metadata?: Record<string, unknown>;
}

export interface Snapshot {
  id: string;
  timestamp: string;
  imageBase64?: string;
  storageUrl?: string | null;
  contentType?: string | null;
  byteLength?: number;
  type: SnapshotType;
  analysis?: AIAnalysis | null;
}

export interface ProctoringSession {
  id: string;
  attemptId: string;
  studentId: string;
  examId: string;
  startedAt: string;
  endedAt?: string | null;
  status: SessionStatus;
  violations: Violation[];
  totalViolations: number;
  tabSwitchCount: number;
  multipleFacesDetected: number;
  noFaceDetectedCount: number;
  suspiciousMovementCount: number;
  audioAnomaliesCount: number;
  riskLevel: RiskLevel;
  riskScore: number;
  snapshots: Snapshot[];
  isLiveMonitored: boolean;
  monitoredBy?: string | null;
}

export interface StartProctoringRequest {
  attemptId: string;
  examId: string;
}

export interface ReportViolationRequest {
  sessionId: string;
  type: ViolationType;
  description: string;
  severity: ViolationSeverity;
  snapshotBase64?: string;
}

export interface SubmitSnapshotRequest {
  sessionId: string;
  imageBase64: string;
  type: SnapshotType;
}
