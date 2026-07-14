import mongoose, { Schema, Document, Model } from 'mongoose';

// --- Video ---
export interface IVideo extends Document {
  channelId: mongoose.Types.ObjectId;
  topicId?: mongoose.Types.ObjectId;
  scriptId?: mongoose.Types.ObjectId;
  voiceId?: mongoose.Types.ObjectId;
  title?: string;
  finalAssetId?: mongoose.Types.ObjectId;
  thumbnailAssetId?: mongoose.Types.ObjectId;
  captionsAssetId?: mongoose.Types.ObjectId;
  renderJobId?: mongoose.Types.ObjectId;
  status: string;
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const VideoSchema = new Schema<IVideo>(
  {
    channelId: { type: Schema.Types.ObjectId, ref: 'Channel', required: true, index: true },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    scriptId: { type: Schema.Types.ObjectId, ref: 'Script', default: null },
    voiceId: { type: Schema.Types.ObjectId, ref: 'Voice', default: null },
    title: { type: String, default: null },
    finalAssetId: { type: Schema.Types.ObjectId, ref: 'Asset', default: null },
    thumbnailAssetId: { type: Schema.Types.ObjectId, ref: 'Asset', default: null },
    captionsAssetId: { type: Schema.Types.ObjectId, ref: 'Asset', default: null },
    renderJobId: { type: Schema.Types.ObjectId, ref: 'Job', default: null },
    status: {
      type: String,
      enum: ['DRAFT', 'GENERATING', 'RENDERING', 'PENDING_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'REJECTED', 'FAILED'],
      default: 'DRAFT',
      index: true,
    },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

export const Video: Model<IVideo> = mongoose.models.Video || mongoose.model<IVideo>('Video', VideoSchema);

// --- Topic ---
export interface ITopic extends Document {
  channelId: mongoose.Types.ObjectId;
  title: string;
  keywords: string[];
  score: number;
  status: 'suggested' | 'accepted' | 'rejected';
  createdAt: Date;
}

const TopicSchema = new Schema<ITopic>(
  {
    channelId: { type: Schema.Types.ObjectId, ref: 'Channel', required: true, index: true },
    title: { type: String, required: true },
    keywords: [{ type: String }],
    score: { type: Number, default: 0 },
    status: { type: String, enum: ['suggested', 'accepted', 'rejected'], default: 'suggested' },
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

export const Topic: Model<ITopic> = mongoose.models.Topic || mongoose.model<ITopic>('Topic', TopicSchema);

// --- Script ---
export interface IScript extends Document {
  videoId: mongoose.Types.ObjectId;
  topicId: mongoose.Types.ObjectId;
  style: string;
  body: string;
  estDurationSec: number;
  version: number;
  status: 'draft' | 'accepted';
  createdAt: Date;
}

const ScriptSchema = new Schema<IScript>(
  {
    videoId: { type: Schema.Types.ObjectId, ref: 'Video', required: true },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', required: true },
    style: { type: String, required: true },
    body: { type: String, required: true },
    estDurationSec: { type: Number, default: 45 },
    version: { type: Number, default: 1 },
    status: { type: String, enum: ['draft', 'accepted'], default: 'draft' },
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

export const Script: Model<IScript> = mongoose.models.Script || mongoose.model<IScript>('Script', ScriptSchema);

// --- Job ---
export interface IJob extends Document {
  type: string;
  status: string;
  priority: number;
  payload: Record<string, unknown>;
  attempts: number;
  maxAttempts: number;
  lastError?: string;
  scheduledAt: Date;
  startedAt?: Date;
  finishedAt?: Date;
  workerId?: string;
  relatedVideoId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const JobSchema = new Schema<IJob>(
  {
    type: { type: String, required: true },
    status: {
      type: String,
      enum: ['QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'RETRYING', 'DEAD_LETTER', 'CANCELLED'],
      default: 'QUEUED',
      index: true,
    },
    priority: { type: Number, default: 0 },
    payload: { type: Schema.Types.Mixed, default: {} },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    lastError: { type: String, default: null },
    scheduledAt: { type: Date, default: Date.now },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
    workerId: { type: String, default: null },
    relatedVideoId: { type: Schema.Types.ObjectId, ref: 'Video', default: null },
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

JobSchema.index({ status: 1, scheduledAt: 1 });

export const Job: Model<IJob> = mongoose.models.Job || mongoose.model<IJob>('Job', JobSchema);

// --- Asset ---
export interface IAsset extends Document {
  channelId: mongoose.Types.ObjectId;
  type: string;
  provider?: string;
  storageKey: string;
  mime: string;
  width?: number;
  height?: number;
  durationMs?: number;
  sizeBytes: number;
  meta: Record<string, unknown>;
  createdAt: Date;
}

const AssetSchema = new Schema<IAsset>(
  {
    channelId: { type: Schema.Types.ObjectId, ref: 'Channel', required: true },
    type: { type: String, enum: ['image', 'video', 'audio', 'music', 'subtitle', 'thumbnail', 'final'], required: true },
    provider: { type: String, default: null },
    storageKey: { type: String, required: true },
    mime: { type: String, required: true },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    durationMs: { type: Number, default: null },
    sizeBytes: { type: Number, required: true },
    meta: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

export const Asset: Model<IAsset> = mongoose.models.Asset || mongoose.model<IAsset>('Asset', AssetSchema);

// --- SEOMetadata ---
export interface ISEOMetadata extends Document {
  videoId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  hashtags: string[];
  tags: string[];
  createdAt: Date;
}

const SEOMetadataSchema = new Schema<ISEOMetadata>(
  {
    videoId: { type: Schema.Types.ObjectId, ref: 'Video', required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    hashtags: [{ type: String }],
    tags: [{ type: String }],
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

export const SEOMetadata: Model<ISEOMetadata> = mongoose.models.SEOMetadata || mongoose.model<ISEOMetadata>('SEOMetadata', SEOMetadataSchema);

// --- Upload ---
export interface IUpload extends Document {
  videoId: mongoose.Types.ObjectId;
  channelId: mongoose.Types.ObjectId;
  platform: string;
  externalVideoId?: string;
  scheduledAt?: Date;
  publishedAt?: Date;
  visibility: string;
  status: string;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const UploadSchema = new Schema<IUpload>(
  {
    videoId: { type: Schema.Types.ObjectId, ref: 'Video', required: true },
    channelId: { type: Schema.Types.ObjectId, ref: 'Channel', required: true },
    platform: { type: String, required: true },
    externalVideoId: { type: String, default: null },
    scheduledAt: { type: Date, default: null },
    publishedAt: { type: Date, default: null },
    visibility: { type: String, default: 'public' },
    status: { type: String, enum: ['SCHEDULED', 'UPLOADING', 'PUBLISHED', 'FAILED', 'CANCELLED'], default: 'SCHEDULED' },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

export const Upload: Model<IUpload> = mongoose.models.Upload || mongoose.model<IUpload>('Upload', UploadSchema);

// --- Analytics ---
export interface IAnalytics extends Document {
  uploadId: mongoose.Types.ObjectId;
  videoId: mongoose.Types.ObjectId;
  date: string;
  views: number;
  watchTimeSec: number;
  likes: number;
  comments: number;
  shares: number;
  subscribersGained: number;
  revenueMicros: number;
  fetchedAt: Date;
}

const AnalyticsSchema = new Schema<IAnalytics>(
  {
    uploadId: { type: Schema.Types.ObjectId, ref: 'Upload', required: true },
    videoId: { type: Schema.Types.ObjectId, ref: 'Video', required: true },
    date: { type: String, required: true },
    views: { type: Number, default: 0 },
    watchTimeSec: { type: Number, default: 0 },
    likes: { type: Number, default: 0 },
    comments: { type: Number, default: 0 },
    shares: { type: Number, default: 0 },
    subscribersGained: { type: Number, default: 0 },
    revenueMicros: { type: Number, default: 0 },
    fetchedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const Analytics: Model<IAnalytics> = mongoose.models.Analytics || mongoose.model<IAnalytics>('Analytics', AnalyticsSchema);

// --- AIProvider ---
export interface IAIProvider extends Document {
  kind: 'llm' | 'tts' | 'image' | 'video';
  name: string;
  baseUrl?: string;
  config: Record<string, unknown>;
  enabled: boolean;
  priority: number;
  createdAt: Date;
  updatedAt: Date;
}

const AIProviderSchema = new Schema<IAIProvider>(
  {
    kind: { type: String, enum: ['llm', 'tts', 'image', 'video'], required: true },
    name: { type: String, required: true },
    baseUrl: { type: String, default: null },
    config: { type: Schema.Types.Mixed, default: {} },
    enabled: { type: Boolean, default: true },
    priority: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export const AIProvider: Model<IAIProvider> = mongoose.models.AIProvider || mongoose.model<IAIProvider>('AIProvider', AIProviderSchema);

// --- AuditLog ---
export interface IAuditLog extends Document {
  userId?: mongoose.Types.ObjectId;
  action: string;
  entity: string;
  entityId: string;
  meta: Record<string, unknown>;
  ip?: string;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    action: { type: String, required: true },
    entity: { type: String, required: true },
    entityId: { type: String, required: true },
    meta: { type: Schema.Types.Mixed, default: {} },
    ip: { type: String, default: null },
  },
  { timestamps: true }
);

export const AuditLog: Model<IAuditLog> = mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);

// --- FactCheck ---
export interface IFactCheck extends Document {
  scriptId: mongoose.Types.ObjectId;
  claim: string;
  verdict: 'verified' | 'review' | 'unsupported';
  confidence: number;
  sources: Array<{ title: string; url: string }>;
  createdAt: Date;
}

const FactCheckSchema = new Schema<IFactCheck>(
  {
    scriptId: { type: Schema.Types.ObjectId, ref: 'Script', required: true, index: true },
    claim: { type: String, required: true },
    verdict: { type: String, enum: ['verified', 'review', 'unsupported'], required: true },
    confidence: { type: Number, min: 0, max: 1, default: 0 },
    sources: [{ title: String, url: String }],
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

export const FactCheck: Model<IFactCheck> = mongoose.models.FactCheck || mongoose.model<IFactCheck>('FactCheck', FactCheckSchema);

// --- Voice ---
export interface IVoice extends Document {
  scriptId: mongoose.Types.ObjectId;
  videoId: mongoose.Types.ObjectId;
  provider: string;
  voiceName: string;
  speed: number;
  emotion?: string;
  audioAssetId?: mongoose.Types.ObjectId;
  durationSec: number;
  status: 'pending' | 'generating' | 'completed' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

const VoiceSchema = new Schema<IVoice>(
  {
    scriptId: { type: Schema.Types.ObjectId, ref: 'Script', required: true },
    videoId: { type: Schema.Types.ObjectId, ref: 'Video', required: true, index: true },
    provider: { type: String, required: true },
    voiceName: { type: String, required: true },
    speed: { type: Number, default: 1.0 },
    emotion: { type: String, default: null },
    audioAssetId: { type: Schema.Types.ObjectId, ref: 'Asset', default: null },
    durationSec: { type: Number, default: 0 },
    status: { type: String, enum: ['pending', 'generating', 'completed', 'failed'], default: 'pending' },
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

export const Voice: Model<IVoice> = mongoose.models.Voice || mongoose.model<IVoice>('Voice', VoiceSchema);

// --- Scene ---
export interface IScene extends Document {
  scriptId: mongoose.Types.ObjectId;
  videoId: mongoose.Types.ObjectId;
  sequenceNo: number;
  textSegment: string;
  startMs: number;
  endMs: number;
  visualPrompt: string;
  visualType: 'ai_image' | 'ai_video' | 'stock';
  assetId?: mongoose.Types.ObjectId;
  status: 'pending' | 'generating' | 'completed' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

const SceneSchema = new Schema<IScene>(
  {
    scriptId: { type: Schema.Types.ObjectId, ref: 'Script', required: true },
    videoId: { type: Schema.Types.ObjectId, ref: 'Video', required: true, index: true },
    sequenceNo: { type: Number, required: true },
    textSegment: { type: String, required: true },
    startMs: { type: Number, required: true },
    endMs: { type: Number, required: true },
    visualPrompt: { type: String, required: true },
    visualType: { type: String, enum: ['ai_image', 'ai_video', 'stock'], default: 'stock' },
    assetId: { type: Schema.Types.ObjectId, ref: 'Asset', default: null },
    status: { type: String, enum: ['pending', 'generating', 'completed', 'failed'], default: 'pending' },
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

export const Scene: Model<IScene> = mongoose.models.Scene || mongoose.model<IScene>('Scene', SceneSchema);

// --- OAuthCredential ---
export interface IOAuthCredential extends Document {
  userId: mongoose.Types.ObjectId;
  provider: 'google' | 'youtube';
  accessTokenEnc: string;
  refreshTokenEnc?: string;
  scope: string;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OAuthCredentialSchema = new Schema<IOAuthCredential>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: String, enum: ['google', 'youtube'], required: true },
    accessTokenEnc: { type: String, required: true },
    refreshTokenEnc: { type: String, default: null },
    scope: { type: String, required: true },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

export const OAuthCredential: Model<IOAuthCredential> = mongoose.models.OAuthCredential || mongoose.model<IOAuthCredential>('OAuthCredential', OAuthCredentialSchema);

// --- APIKey ---
export interface IAPIKey extends Document {
  providerId: mongoose.Types.ObjectId;
  label: string;
  keyEnc: string;
  status: 'active' | 'revoked';
  quota?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const APIKeySchema = new Schema<IAPIKey>(
  {
    providerId: { type: Schema.Types.ObjectId, ref: 'AIProvider', required: true, index: true },
    label: { type: String, required: true },
    keyEnc: { type: String, required: true },
    status: { type: String, enum: ['active', 'revoked'], default: 'active' },
    quota: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true, toJSON: { virtuals: true, transform: (_doc, ret) => { const r = ret as Record<string, unknown>; r.id = r._id?.toString(); delete r._id; delete r.__v; return r; } } }
);

export const APIKey: Model<IAPIKey> = mongoose.models.APIKey || mongoose.model<IAPIKey>('APIKey', APIKeySchema);
