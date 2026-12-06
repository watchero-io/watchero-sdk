/**
 * Supported output formats for screenshot capture.
 */
import { z } from "zod";

export const OutputFormatSchema = z.enum(["png", "jpeg", "webp", "pdf"]);

export type OutputFormat = z.infer<typeof OutputFormatSchema>;
