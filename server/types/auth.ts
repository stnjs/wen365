import { z } from "zod";
import { isValidSignatureFormat } from "@server/utils/authUtils";

/**
 * Schema for SIWE signature verification request body
 */
export const VerifyBodySchema = z.object({
  message: z
    .string({ error: "Message is required" })
    .min(1, "Message must be a non-empty string")
    .trim(),
  signature: z
    .string({ error: "Signature is required" })
    .refine(
      isValidSignatureFormat,
      "Invalid signature format - must be a hex string starting with 0x",
    ),
});

export type VerifyBody = z.infer<typeof VerifyBodySchema>;
