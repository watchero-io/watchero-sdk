/**
 * Snapshot contract schemas — defines the API-facing shapes for snapshot
 * CRUD operations, polling responses, list pagination, and result types.
 *
 * Business context: these schemas describe the public REST API surface only.
 * Internal DB models (userId, payload, job rows, etc.) are intentionally
 * excluded so that consumers never depend on server-side implementation details.
 */
import { z } from "zod";
import { SnapshotRequestSchema } from "./snapshot-request.mts";
import { ViewportSchema } from "./viewport.mts";
import { CommonSchemas } from "./common.mts";

// ── Result types ───────────────────────────────────────────────────────────

const ResultError = z.object({
    message: z.string(),
});

const ResultValue = z.object({
    url: z.string().url(),
    viewport: ViewportSchema,
    screenshot: z.string().optional(),
    pdf: z.string().optional(),
    error: ResultError.optional(),
});

const JobError = z.object({
    jobId: z.string(),
    error: ResultError,
});

// ── Polling ────────────────────────────────────────────────────────────────

const ActiveStatus = z.enum(["QUEUED", "COMPLETE"]);

const PollQueuedOrComplete = z.object({
    id: z.string(),
    status: ActiveStatus,
    results: ResultValue.array(),
});

const PollError = z.object({
    id: z.string(),
    status: z.literal("ERROR"),
    jobs: JobError.array(),
});

const PollResponse = z.union([PollQueuedOrComplete, PollError]);

const Poll = {
    QueuedOrComplete: PollQueuedOrComplete,
    Error: PollError,
    Response: PollResponse,
} as const;

// ── List / Pagination ──────────────────────────────────────────────────────

const Metadata = CommonSchemas.JsonRecord.optional().nullable();

const SnapshotSummary = z.object({
    id: z.string(),
    metadata: Metadata,
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime().nullable(),
});

const Pagination = z.object({
    page: z.number().int().min(1),
    limit: z.number().int().min(1),
    total: z.number().int().min(0),
    totalPages: z.number().int().min(0),
});

const ListRequest = z.object({
    $filter: z.string().optional(),
    filter: z.string().optional(),
    $top: z.coerce.number().int().min(1).max(100).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    $skip: z.coerce.number().int().min(0).optional(),
    page: z.coerce.number().int().min(1).optional(),
    $orderby: z.string().optional(),
    sort: z.string().optional(),
    order: z.enum(["asc", "desc"]).optional(),
    $select: z.string().optional(),
    select: z.string().optional(),
    $count: CommonSchemas.QueryBoolean.optional(),
    count: CommonSchemas.QueryBoolean.optional(),
});

const ListResponse = z.object({
    data: SnapshotSummary.array(),
    pagination: Pagination,
});

// ── CRUD helpers ───────────────────────────────────────────────────────────

const CreateQuery = z.object({
    timeout: z.coerce.number().int().min(0).optional(),
});

const CreateRequest = z.object({
    query: CreateQuery,
    body: SnapshotRequestSchema,
});

const IdParams = z.object({
    id: z.string().cuid(),
});

const DetailQuery = z.object({
    timeout: z.coerce.number().int().min(0).default(30000),
});

const DetailRequest = z.object({
    params: IdParams,
    query: DetailQuery,
});

const DeleteResponse = z.object({
    success: z.literal(true),
});

const DeleteRequest = z.object({
    params: IdParams,
});

// ── Namespace exports ──────────────────────────────────────────────────────

const List = {
    Request: ListRequest,
    Pagination,
    Response: ListResponse,
} as const;

const Create = {
    Query: CreateQuery,
    Body: SnapshotRequestSchema,
    Request: CreateRequest,
    Response: Poll.Response,
} as const;

const Detail = {
    Params: IdParams,
    Query: DetailQuery,
    Request: DetailRequest,
    Response: Poll.Response,
} as const;

const Delete = {
    Params: IdParams,
    Request: DeleteRequest,
    Response: DeleteResponse,
} as const;

export const Snapshot = {
    Summary: SnapshotSummary,
    Metadata,
    Result: {
        Value: ResultValue,
        Error: ResultError,
    },
    Job: {
        Error: JobError,
    },
    Poll,
    List,
    Create,
    Detail,
    Delete,
} as const;

export type Snapshot = typeof Snapshot;
