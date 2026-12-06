/**
 * Snapshot request schemas — defines the shape of a screenshot capture request
 * including URLs, viewports, credentials, metadata, and output options
 * (image format, PDF, dark mode, content blocking).
 */
import { z } from "zod";
import { ViewportSchema } from "./viewport.mts";
import { OutputFormatSchema } from "./output-formats.mts";
import { ResolveSchema } from "./resolve.mts";

export const BlockOptionsSchema = z.object({
    cookieBanners: z.boolean().default(true),
    chats: z.boolean().default(false),
    ads: z.boolean().default(true),
    trackers: z.boolean().default(true),
});

export type BlockOptions = z.infer<typeof BlockOptionsSchema>;

export const ImageOptionsSchema = z.object({
    fullPage: z.boolean().default(true),
    // only for jpeg and webp
    quality: z.number().min(1).max(100).default(80),
});

export type ImageOptions = z.infer<typeof ImageOptionsSchema>;

export const PdfMarginsSchema = z.object({
    top: z.string().optional(),
    right: z.string().optional(),
    bottom: z.string().optional(),
    left: z.string().optional(),
});

export type PdfMargins = z.infer<typeof PdfMarginsSchema>;

export const PdfOptionsSchema = z.object({
    landscape: z.boolean().optional(),
    scale: z.number().min(0.1).max(2).default(1),
    margins: PdfMarginsSchema.optional(),
});

export type PdfOptions = z.infer<typeof PdfOptionsSchema>;

export const SnapshotOptionsSchema = z
    .object({
        format: OutputFormatSchema.default("png"),
        darkMode: z.boolean().optional().default(false),
        imageOptions: ImageOptionsSchema.strict().optional(),
        pdfOptions: PdfOptionsSchema.strict().optional(),
        block: BlockOptionsSchema.strict().optional(),
        // the address to connect to for a host, e.g. a site's origin behind a CDN (resolve.mts)
        resolve: ResolveSchema.optional(),
    })
    .transform((data) => {
        const block = BlockOptionsSchema.parse(data.block ?? {});
        if (["png", "jpeg", "webp"].includes(data.format)) {
            return {
                ...data,
                block,
                imageOptions: ImageOptionsSchema.parse(data.imageOptions ?? {}),
            };
        } else if (data.format === "pdf") {
            return {
                ...data,
                block,
                pdfOptions: PdfOptionsSchema.parse(data.pdfOptions ?? {}),
            };
        }
        return { ...data, block };
    });

export const SnapshotRequestSchema = z
    .object({
        urls: z.string().url().array().min(1),
        viewports: ViewportSchema.strict().array().min(1),
        // credentials is optional, it is going to be used for basic auth on the target URL
        credentials: z
            .object({
                name: z.string(),
                pass: z.string(),
            })
            .optional(),
        // any additional metadata that might be useful to be posted back
        metadata: z.record(z.string(), z.any()).optional(),
        options: SnapshotOptionsSchema.optional(),
    })
    .transform((data) => {
        // Ensure at least one viewport is provided
        const options = SnapshotOptionsSchema.parse(data.options ?? {});
        return { ...data, options };
    });

export type SnapshotOptions = z.infer<typeof SnapshotOptionsSchema>;
export type SnapshotRequest = z.infer<typeof SnapshotRequestSchema>;
