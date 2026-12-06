/**
 * Snapshot comparison schemas — defines the shapes for comparing two snapshots,
 * including an overall score, per-page visual and layout scores and diff screenshots.
 */
import { z } from "zod";
import { ViewportSchema } from "./viewport.mts";
import { CommonSchemas } from "./common.mts";

const Request = z.object({
    baseline: z.string().cuid(),
    target: z.string().cuid(),
    timeout: z.coerce.number().int().min(0).default(30000),
    /** Include the per-element shift list in each detail. Off by default. */
    shifted: CommonSchemas.QueryBoolean.default(false),
});

const DetailScreenshots = z.object({
    baseline: z.string().optional(),
    target: z.string().optional(),
    diff: z.string().optional(),
});

const DetailErrors = z.object({
    baseline: z.string().optional(),
    target: z.string().optional(),
});

/**
 * Element box, mirroring HTMLElementFeature["bbox"] in the Watchero worker. Edges
 * rather than origin plus size, and this contract does not depend on
 * the worker, so the shape is restated here.
 */
const BBox = z.object({
    top: z.number(),
    right: z.number(),
    bottom: z.number(),
    left: z.number(),
});

/** One element whose pixels changed between the two captures. */
const ChangedNode = z.object({
    /** CSS path in the baseline. */
    domPath: z.string(),
    bbox: BBox,
    /** Changed device pixels inside this element and not inside one of its children. */
    diffPixels: z.number().int().min(0),
    /** diffPixels as a fraction of all changed pixels on the page. */
    share: z.number().min(0).max(1),
    /** A guess at the mechanism from tag and class names: "canvas", "carousel:swiper", "lazy:blazy", ... */
    hint: z.string().optional(),
});

const ShiftedNode = z.object({
    /** CSS path in the baseline, absent when the element only exists in the target. */
    domPathA: z.string().optional(),
    domPathB: z.string().optional(),
    boxA: BBox.optional(),
    boxB: BBox.optional(),
    /** This element's own contribution to layoutDisturbanceScore. */
    disturbanceScore: z.number(),
});

const DetailItem = z.object({
    urls: z.object({
        baseline: z.string().url(),
        target: z.string().url(),
    }),
    viewport: ViewportSchema,
    screenshots: DetailScreenshots.optional(),
    errors: DetailErrors.optional(),
    nodesAdded: z.number().int().min(0),
    nodesRemoved: z.number().int().min(0),
    /**
     * Elements that moved, worst first. Present when `shifted=1` is passed:
     * it is unbounded in size, so it stays off by default.
     */
    nodesShifted: ShiftedNode.array().optional(),
    /**
     * Elements whose pixels changed, worst first, at most 50. Present when
     * `shifted=1` is passed. This is the element to look at when the visual
     * score is non-zero but nothing was added, removed or moved.
     */
    nodesChanged: ChangedNode.array().optional(),
    /** Share of this viewport's pixels that differ, 0 to 1. */
    visualDisturbanceScore: z.number().min(0),
    /** How far elements moved, 0 to 1; `nodesShifted` lists them. Diagnostic only. */
    layoutDisturbanceScore: z.number().min(0),
});

const Response = z.object({
    /**
     * The visual score averaged over the viewports: 0 when no pixel differs.
     * A viewport whose capture failed counts as 1.
     */
    overallDisturbanceScore: z.number().min(0),
    details: DetailItem.array(),
});

export const SnapshotCompare = {
    Request,
    ShiftedNode,
    ChangedNode,
    Detail: {
        Item: DetailItem,
        Screenshots: DetailScreenshots,
        Errors: DetailErrors,
    },
    Response,
} as const;

export type SnapshotCompare = typeof SnapshotCompare;
