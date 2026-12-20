import type { H3Event } from "h3";
import { internal } from "@server/errors";
import type { BalanceSource } from "./balanceSource";
import type { TransferSource } from "./transferSource";
import { createAlchemyBalanceSource, createAlchemyTransferSource } from "./alchemy";

export interface Providers {
  balances: BalanceSource;
  transfers: TransferSource;
}

const DEFAULT_DATA_PROVIDER = "alchemy";

/**
 * Build the Data provider adapters for the current request, chosen by the
 * `dataProvider` runtime setting (env `NUXT_DATA_PROVIDER`, default
 * `alchemy`). Called once at the HTTP edge beside `reposFromEvent`; below
 * this line, services take the ports and never see an H3Event.
 */
export function providersFromEvent(event: H3Event): Providers {
  const config = useRuntimeConfig(event);
  const provider = config.dataProvider || DEFAULT_DATA_PROVIDER;

  switch (provider) {
    case "alchemy": {
      if (!config.alchemyApiKey) {
        throw internal("Server configuration error: missing ALCHEMY_API_KEY");
      }
      return {
        balances: createAlchemyBalanceSource(config.alchemyApiKey),
        transfers: createAlchemyTransferSource(config.alchemyApiKey),
      };
    }
    default:
      // The unknown value goes to the log via the message, never to the client.
      throw internal(`Server configuration error: unknown dataProvider "${provider}"`);
  }
}
