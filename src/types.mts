/**
 * Convenience type aliases derived from the contract Zod schemas.
 * Import these instead of manually inferring from the contract.
 */
import { z } from "zod";
import {
    Snapshot,
    SnapshotCompare,
    CommonSchemas,
    ViewportSchema,
    OutputFormatSchema,
    SnapshotRequestSchema,
    SnapshotOptionsSchema,
    BlockOptionsSchema,
    ImageOptionsSchema,
    PdfOptionsSchema,
    PdfMarginsSchema,
} from "./contract/index.mts";

// ── Request types: what you send, so a field with a default can be left out ──
export type Viewport = z.input<typeof ViewportSchema>;
export type OutputFormat = z.input<typeof OutputFormatSchema>;
export type SnapshotRequest = z.input<typeof SnapshotRequestSchema>;
export type SnapshotOptions = z.input<typeof SnapshotOptionsSchema>;
export type BlockOptions = z.input<typeof BlockOptionsSchema>;
export type ImageOptions = z.input<typeof ImageOptionsSchema>;
export type PdfOptions = z.input<typeof PdfOptionsSchema>;
export type PdfMargins = z.input<typeof PdfMarginsSchema>;

// ── Snapshot CRUD types ────────────────────────────────────────────────────
export type SnapshotPollResponse = z.infer<typeof Snapshot.Poll.Response>;
export type SnapshotQueuedOrComplete = z.infer<typeof Snapshot.Poll.QueuedOrComplete>;
export type SnapshotPollError = z.infer<typeof Snapshot.Poll.Error>;
export type SnapshotSummary = z.infer<typeof Snapshot.Summary>;
export type SnapshotResultValue = z.infer<typeof Snapshot.Result.Value>;
export type SnapshotResultError = z.infer<typeof Snapshot.Result.Error>;
export type SnapshotDeleteResponse = z.infer<typeof Snapshot.Delete.Response>;

// ── List / pagination types ────────────────────────────────────────────────
export type SnapshotListResponse = z.infer<typeof Snapshot.List.Response>;
export type SnapshotListPagination = z.infer<typeof Snapshot.List.Pagination>;
export type SnapshotListQuery = z.infer<typeof Snapshot.List.Request>;

// ── Comparison types ───────────────────────────────────────────────────────
export type CompareResult = z.infer<typeof SnapshotCompare.Response>;
export type CompareDetailItem = z.infer<typeof SnapshotCompare.Detail.Item>;

// ── Common types ───────────────────────────────────────────────────────────
export type ApiError = z.infer<typeof CommonSchemas.ApiError>;
