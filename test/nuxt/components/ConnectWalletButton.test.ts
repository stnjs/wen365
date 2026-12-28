import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import ConnectWalletButton from "~/components/ConnectWalletButton.vue";

// Intent: the top right is the one place to connect the wallet. A connected
// wallet without a Session of its own gets Connect wallet there, which asks it
// for one signature; with one, it gets its account menu.
const { mockOpen, mockSignIn } = vi.hoisted(() => ({ mockOpen: vi.fn(), mockSignIn: vi.fn() }));
// The wallet's Address as AppKit gives it, checksummed.
const ADDRESS = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";
vi.mock("@reown/appkit/vue", async original => ({
  ...(await original<typeof import("@reown/appkit/vue")>()),
  useAppKitAccount: () => ref({ address: ADDRESS, isConnected: true, status: "connected" }),
  useAppKit: () => ({ open: mockOpen }),
}));
vi.mock("@reown/appkit-siwe", async original => ({
  ...(await original<typeof import("@reown/appkit-siwe")>()),
  createSIWEConfig: () => ({ signIn: mockSignIn }),
}));

function holdSessionFor(address: string) {
  useUserSession().session.value = { id: "session-1", user: { address, chainId: 1 } };
}

describe("ConnectWalletButton with a connected wallet", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    useUserSession().session.value = null;
  });

  it("shows the account menu when the Session is for its Address, which the server keeps in lowercase", async () => {
    holdSessionFor("0xd8da6bf26964af9d7eed9e03e53415d37aa96045");

    const wrapper = await mountSuspended(ConnectWalletButton);

    expect(wrapper.html()).toContain("appkit-account-button");
    expect(wrapper.find("button").exists()).toBe(false);
  });

  it("asks for a signature, not for a wallet, when the Session is for another Address", async () => {
    holdSessionFor("0x0000000000000000000000000000000000000002");
    mockSignIn.mockRejectedValue(new Error("The person refused the signature"));
    const wrapper = await mountSuspended(ConnectWalletButton);

    await wrapper.get("button").trigger("click");

    expect(wrapper.get("button").text()).toBe("Connect wallet");
    expect(mockSignIn).toHaveBeenCalledOnce();
    expect(mockOpen).not.toHaveBeenCalled();
  });
});
