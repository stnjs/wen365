import { describe, it, expect, vi, beforeEach } from "vitest";

// Intent: the approved Lots endpoint fixes contract, AC-4 — no Session is 401
// before anything else, a malformed Address is 400, another Wallet's Address
// is 403, and the owner gets the validated Address back in any casing. The
// helper reads the Session and route params through Nitro auto-imports, which
// these stand-ins replace; the booted route tests cover the same order over HTTP.

// A real checksummed Address, so its lowercase and checksummed forms differ.
const MIXED_CASE = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";
const OWNER = "0x1111111111111111111111111111111111111111";
const OTHER = "0x2222222222222222222222222222222222222222";

const requireUserSession = vi.fn();
const getRouterParams = vi.fn();
vi.stubGlobal("requireUserSession", requireUserSession);
vi.stubGlobal("getRouterParams", getRouterParams);

const { requireOwnedAddress } = await import("@server/utils/requireOwnedAddress");
const event = {} as Parameters<typeof requireOwnedAddress>[0];

const signedInAs = (address: string) => requireUserSession.mockResolvedValue({ user: { address } });

beforeEach(() => {
  requireUserSession.mockReset();
  getRouterParams.mockReset();
});

describe("requireOwnedAddress", () => {
  it("answers 401 without a Session, before the Address is read", async () => {
    const unauthorized = { statusCode: 401, statusMessage: "Unauthorized" };
    requireUserSession.mockRejectedValue(unauthorized);
    getRouterParams.mockReturnValue({ walletAddress: "0x123" });

    await expect(requireOwnedAddress(event)).rejects.toBe(unauthorized);
    expect(getRouterParams).not.toHaveBeenCalled();
  });

  it("answers 400 for a malformed Address, even one the Session does not own", async () => {
    signedInAs(OWNER);
    getRouterParams.mockReturnValue({ walletAddress: "0x123" });

    await expect(requireOwnedAddress(event)).rejects.toMatchObject({ kind: "validation" });
  });

  it("answers 403 for another Wallet's Address", async () => {
    signedInAs(OWNER);
    getRouterParams.mockReturnValue({ walletAddress: OTHER });

    await expect(requireOwnedAddress(event)).rejects.toMatchObject({ kind: "forbidden" });
  });

  it("returns the validated Address when the Session stores it in another casing", async () => {
    // Sign-in stores a checksummed Address and the route schema checksums the path, so a
    // Session in another casing is the defensive case the case-insensitive compare guards.
    signedInAs(MIXED_CASE.toLowerCase());
    getRouterParams.mockReturnValue({ walletAddress: MIXED_CASE });

    await expect(requireOwnedAddress(event)).resolves.toBe(MIXED_CASE);
  });
});
