import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises } from "@vue/test-utils";
import ConnectWalletButton from "~/components/ConnectWalletButton.vue";

// Intent: the top right is the one place to connect the wallet. A connected
// wallet without a Session of its own gets Connect wallet there, which asks it
// for one signature; with one, it gets its account menu.
const { mockOpen, mockSignIn, account } = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return {
    mockOpen: vi.fn(),
    mockSignIn: vi.fn(),
    account: ref<{ address?: string; isConnected: boolean; status: string }>(),
  };
});
// The wallet's Address as AppKit gives it, checksummed.
const ADDRESS = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";
vi.mock("@reown/appkit/vue", async original => ({
  ...(await original<typeof import("@reown/appkit/vue")>()),
  useAppKitAccount: () => account,
  useAppKit: () => ({ open: mockOpen }),
}));
vi.mock("@reown/appkit-siwe", async original => ({
  ...(await original<typeof import("@reown/appkit-siwe")>()),
  createSIWEConfig: () => ({ signIn: mockSignIn }),
}));

function holdSessionFor(address: string) {
  useUserSession().session.value = { id: "session-1", user: { address, chainId: 1 } };
}

describe("ConnectWalletButton", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    account.value = { address: ADDRESS, isConnected: true, status: "connected" };
  });

  afterEach(() => {
    useUserSession().session.value = null;
  });

  it("opens the wallet picker when no wallet is connected", async () => {
    account.value = { isConnected: false, status: "disconnected" };
    const wrapper = await mountSuspended(ConnectWalletButton);

    await wrapper.get("button").trigger("click");

    expect(mockOpen).toHaveBeenCalledOnce();
    expect(mockSignIn).not.toHaveBeenCalled();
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

  // Intent: a bug fix. A second sign-in replaced the first one's nonce, so a double
  // click made both fail.
  it("asks for one signature when it is pressed again before the wallet answers", async () => {
    mockSignIn.mockReturnValue(new Promise(() => {}));
    const wrapper = await mountSuspended(ConnectWalletButton);

    await wrapper.get("button").trigger("click");
    await wrapper.get("button").trigger("click");

    expect(mockSignIn).toHaveBeenCalledOnce();
  });

  it("can be pressed again after the person refused the signature", async () => {
    mockSignIn.mockRejectedValue(new Error("The person refused the signature"));
    const wrapper = await mountSuspended(ConnectWalletButton);

    await wrapper.get("button").trigger("click");
    await flushPromises();
    await wrapper.get("button").trigger("click");

    expect(mockSignIn).toHaveBeenCalledTimes(2);
  });
});
