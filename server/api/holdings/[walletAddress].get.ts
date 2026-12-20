import { getLots } from "@server/services/lots.service";
import { providersFromEvent } from "@server/providers";
import { forbidden, toHttp } from "@server/errors";
import { validateParams } from "@server/utils/validation";
import { WalletAddressParamsSchema } from "@server/types/common";

export default defineEventHandler(async (event): Promise<LotsDto> => {
  try {
    const session = await requireUserSession(event);
    const { walletAddress } = validateParams(event, WalletAddressParamsSchema);

    if (session.user.address.toLowerCase() !== walletAddress.toLowerCase()) {
      throw forbidden("Session wallet does not match requested address");
    }

    const { balances, transfers } = providersFromEvent(event);
    return await getLots(walletAddress, balances, transfers);
  } catch (err) {
    toHttp(err, event);
  }
});
