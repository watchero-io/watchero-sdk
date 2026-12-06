export {
    createClient,
    WatcheroHttpError,
    type WatcheroClientOptions,
    type WaitOptions,
    type CompareOptions,
    type WatcheroSdk,
} from "./sdk.mts";

// Convenience types
export type {
    Viewport,
    OutputFormat,
    SnapshotRequest,
    SnapshotOptions,
    BlockOptions,
    ImageOptions,
    PdfOptions,
    PdfMargins,
    SnapshotPollResponse,
    SnapshotQueuedOrComplete,
    SnapshotPollError,
    SnapshotSummary,
    SnapshotResultValue,
    SnapshotResultError,
    SnapshotDeleteResponse,
    SnapshotListResponse,
    SnapshotListPagination,
    SnapshotListQuery,
    CompareResult,
    CompareDetailItem,
    ApiError,
} from "./types.mts";
