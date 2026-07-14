export interface ApiError {
  code: string;
  message: string;
}

export interface ApiResponse<T = unknown> {
  status?: string;
  message?: string;
  data?: T;
  error?: ApiError;
}

export interface PaginatedResponse<T> {
  items: T[];
  next_cursor?: string;
  total?: number;
}

export type VideoStatus =
  | 'DRAFT'
  | 'GENERATING'
  | 'RENDERING'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'FAILED';

export type JobStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'RETRYING'
  | 'DEAD_LETTER'
  | 'CANCELLED';

export type TopicStatus = 'suggested' | 'accepted' | 'rejected';

export type ChannelStatus = 'draft' | 'active' | 'warning' | 'disabled';

export type AssetType = 'image' | 'video' | 'audio' | 'music' | 'subtitle' | 'thumbnail' | 'final';

export type ProviderKind = 'llm' | 'tts' | 'image' | 'video';

export type UploadStatus = 'SCHEDULED' | 'UPLOADING' | 'PUBLISHED' | 'FAILED' | 'CANCELLED';

export type Verdict = 'verified' | 'review' | 'unsupported';

export type ScriptStatus = 'draft' | 'accepted';

export interface PipelineStage {
  name: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  startedAt?: string;
  completedAt?: string;
}
