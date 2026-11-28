export enum VideoCourseCategory {
  General = 0,
  Mathematics = 1,
  Science = 2,
  Programming = 3,
  Engineering = 4,
  Business = 5,
  Arts = 6,
  Language = 7,
  TestPreparation = 8,
  Other = 9,
}

export enum VideoCourseLevel {
  Beginner = 0,
  Intermediate = 1,
  Advanced = 2,
  Expert = 3,
}

export enum VideoCourseStatus {
  Draft = 0,
  Published = 1,
  Archived = 2,
}

export enum LessonType {
  Video = 0,
  LiveClass = 1,
  Document = 2,
  Quiz = 3,
  Assignment = 4,
}

export enum LiveClassStatus {
  Scheduled = 0,
  Live = 1,
  Completed = 2,
  Cancelled = 3,
}

export enum MessageType {
  Text = 0,
  RaisedHand = 1,
  System = 2,
  Poll = 3,
}

export interface VideoCourse {
  id: string;
  title: string;
  description: string;
  thumbnailUrl?: string | null;
  instructorId?: string | null;
  instructorName: string;
  category: VideoCourseCategory;
  tags: string[];
  level: VideoCourseLevel;
  chapterIds: string[];
  status: VideoCourseStatus;
  createdAt: string;
  updatedAt?: string | null;
  totalStudentsEnrolled: number;
  averageRating: number;
  totalRatings: number;
  totalDurationMinutes: number;
  isFeatured: boolean;
  isFree: boolean;
  price?: number | null;
}

export interface Chapter {
  id: string;
  courseId: string;
  title: string;
  description: string;
  orderIndex: number;
  lessonIds: string[];
  createdAt: string;
}

export interface LessonResource {
  id: string;
  title: string;
  url: string;
  type: number;
}

export interface Lesson {
  id: string;
  chapterId: string;
  title: string;
  description: string;
  orderIndex: number;
  type: LessonType;
  videoUrl?: string | null;
  videoFileName?: string | null;
  durationSeconds: number;
  thumbnailUrl?: string | null;
  scheduledStartTime?: string | null;
  scheduledEndTime?: string | null;
  liveStreamUrl?: string | null;
  isLive: boolean;
  recordingUrl?: string | null;
  resources: LessonResource[];
  hasQuiz: boolean;
  quizId?: string | null;
  createdAt: string;
  viewCount: number;
  isFree: boolean;
}

export interface Note {
  id: string;
  timestamp: number;
  content: string;
  createdAt: string;
}

export interface LessonProgress {
  lessonId: string;
  watchedSeconds: number;
  totalSeconds: number;
  progressPercentage: number;
  isCompleted: boolean;
  completedAt?: string | null;
  lastWatchedAt: string;
  notes: Note[];
  bookmarks: number[];
}

export interface StudentProgress {
  id: string;
  studentId: string;
  courseId: string;
  enrolledAt: string;
  lessonProgress: Record<string, LessonProgress>;
  totalLessonsCompleted: number;
  totalLessons: number;
  completionPercentage: number;
  totalWatchTimeMinutes: number;
  lastAccessedAt?: string | null;
  currentLessonId?: string | null;
  isCompleted: boolean;
  completedAt?: string | null;
  rating?: number | null;
  review?: string | null;
}

export interface VideoComment {
  id: string;
  lessonId: string;
  studentId: string;
  studentName: string;
  content: string;
  timestamp?: number | null;
  createdAt: string;
  parentCommentId?: string | null;
  likes: number;
  likedBy: string[];
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  message: string;
  timestamp: string;
  type: MessageType;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
  votedBy: string[];
}

export interface Poll {
  id: string;
  question: string;
  options: PollOption[];
  createdAt: string;
  isActive: boolean;
}

export interface LiveClass {
  id: string;
  lessonId: string;
  instructorId: string;
  instructorName: string;
  scheduledStartTime: string;
  actualStartTime?: string | null;
  endTime?: string | null;
  status: LiveClassStatus;
  attendeeIds: string[];
  maxAttendees: number;
  recordSession: boolean;
  recordingUrl?: string | null;
  enableChat: boolean;
  enableQA: boolean;
  chatMessages: ChatMessage[];
  polls: Poll[];
}
