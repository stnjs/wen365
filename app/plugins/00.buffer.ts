import { Buffer } from "buffer";

// WalletConnect's sign-in needs a global Buffer. AppKit's polyfill sets one, but
// production builds drop it because the package declares "sideEffects": false.
export default defineNuxtPlugin(() => {
  globalThis.Buffer ??= Buffer;
});
