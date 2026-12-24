import { getPortfolio } from "@server/services/portfolio.service";
import { compute24hDelta } from "@server/services/snapshot.service";
import { reposFromEvent } from "@server/repos";
import { providersFromEvent } from "@server/providers";
import { toHttp } from "@server/errors";
import { requireOwnedAddress } from "@server/utils/requireOwnedAddress";

export default defineEventHandler(async (event): Promise<PortfolioDto> => {
  try {
    const walletAddress = await requireOwnedAddress(event);

    const { balances } = providersFromEvent(event);
    const portfolio = await getPortfolio(walletAddress, balances);

    const { wallets, snapshots } = reposFromEvent(event);
    const delta = await compute24hDelta(walletAddress, portfolio.totalValue, wallets, snapshots);

    if (delta) {
      portfolio.totalValueChange24h = delta.change;
      portfolio.totalValueChangePercent24h = delta.changePercent;
    }

    return portfolio;
  } catch (err) {
    toHttp(err, event);
  }
});
