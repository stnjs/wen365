import { getLots } from "@server/services/lots.service";
import { providersFromEvent } from "@server/providers";
import { toHttp } from "@server/errors";
import { requireOwnedAddress } from "@server/utils/requireOwnedAddress";
import { limitLotsReads } from "@server/utils/rateLimit";

export default defineEventHandler(async (event): Promise<LotsDto> => {
  try {
    const walletAddress = await requireOwnedAddress(event);

    // After the checks above, so a read that costs nothing upstream uses no allowance.
    limitLotsReads(event);

    const { balances, transfers } = providersFromEvent(event);
    return await getLots(walletAddress, balances, transfers);
  } catch (err) {
    toHttp(err, event);
  }
});
