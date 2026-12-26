import { Buffer } from "buffer";

// WalletConnect's sign-in (the ReCap encoder in @walletconnect/utils) calls the
// global Buffer, which browsers do not have. AppKit's own polyfill package sets
// it, but declares "sideEffects": false, so a production build drops it and every
// WalletConnect wallet fails with "Buffer is not defined". This plugin runs before
// 02.wagmi.ts and app.vue create AppKit.
export default defineNuxtPlugin(() => {
  globalThis.Buffer ??= Buffer;
});
