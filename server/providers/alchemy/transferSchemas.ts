/**
 * Zod schemas for `alchemy_getAssetTransfers` answers. Only the fields the
 * TransferSource needs are kept; Zod drops the rest.
 */
import { z } from "zod";

const AlchemyAssetTransferSchema = z.object({
  uniqueId: z.string(),
  hash: z.string(),
  from: z.string(),
  to: z.string().nullable(),
  asset: z.string().nullable(),
  category: z.string(),
  rawContract: z.object({
    value: z.string().nullable(),
    address: z.string().nullable(),
    decimal: z.string().nullable(),
  }),
  metadata: z.object({ blockTimestamp: z.string() }),
});

export type AlchemyAssetTransfer = z.infer<typeof AlchemyAssetTransferSchema>;

/** JSON-RPC answers HTTP 200 with either a result or an error. */
export const AlchemyAssetTransfersResponseSchema = z.union([
  z.object({
    result: z.object({
      transfers: z.array(AlchemyAssetTransferSchema),
      pageKey: z.string().optional(),
    }),
  }),
  z.object({ error: z.object({ code: z.number(), message: z.string() }) }),
]);
