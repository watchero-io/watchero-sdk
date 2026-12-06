/**
 * Common schemas shared across all API contract endpoints.
 */
import { z } from "zod";

const JsonRecord = z.record(z.string(), z.any());

/**
 * A yes/no query parameter: "true" or "1" is true, any other value false.
 * z.coerce.boolean() read "false" and "0" as true (any non-empty string), so
 * compare's shifted=false, which the SDK sent by default, gave every caller the
 * unbounded element lists.
 */
const QueryBoolean = z.preprocess(
    (value) => (typeof value === "string" ? value === "true" || value === "1" : value),
    z.boolean(),
);

const ApiError = z.object({
    error: z.string(),
    details: z.any().optional(),
});

export const CommonSchemas = {
    JsonRecord,
    QueryBoolean,
    ApiError,
} as const;

export type CommonSchemas = typeof CommonSchemas;
