/**
 * Common schemas shared across all API contract endpoints.
 */
import { z } from "zod";

const JsonRecord = z.record(z.string(), z.any());

const ApiError = z.object({
    error: z.string(),
    details: z.any().optional(),
});

export const CommonSchemas = {
    JsonRecord,
    ApiError,
} as const;

export type CommonSchemas = typeof CommonSchemas;
