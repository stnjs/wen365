import { fileURLToPath } from "url";
import { resolve, dirname } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-11-10",

  vue: {
    compilerOptions: {
      isCustomElement: tag => {
        // AppKit Web Components
        return tag.startsWith("appkit-") || tag.startsWith("wui-") || tag.startsWith("w3m-");
      },
    },
  },

  typescript: {
    strict: true,
    typeCheck: true,
    tsConfig: {
      include: ["../test/**/*.ts", "../test/**/*.spec.ts", "../test/**/*.test.ts"],
    },
  },

  // Development tools
  devtools: { enabled: process.env.NODE_ENV !== "production" },

  // SSR disabled for client-side only app
  ssr: false,

  // CSS and styling
  css: ["~/assets/css/main.css"],

  // Modules
  modules: [
    "@nuxt/ui",
    "@nuxt/eslint",
    "@nuxt/test-utils/module",
    "nuxt-auth-utils",
    "@nuxtjs/supabase",
    "@vueuse/nuxt",
  ],

  // Runtime config for environment variables
  runtimeConfig: {
    // Private keys (only available on server-side)
    reownProjectId: process.env.REOWN_PROJECT_ID,
    alchemyApiKey: process.env.ALCHEMY_API_KEY,
    // Overridden by NUXT_DATA_PROVIDER. See ADR-0008.
    dataProvider: "alchemy",
    supportedNetworks: process.env.SUPPORTED_NETWORKS,
    cronSecret: process.env.CRON_SECRET,
    session: {
      // nuxt-auth-utils' own default; the real one comes from NUXT_SESSION_PASSWORD.
      password: "",
      // h3 refuses a Session cookie whose Session began longer ago than this, in
      // seconds, and sets its expiry. Without it a sealed cookie works until the
      // password changes. startUserSession begins a new Session at each sign-in.
      maxAge: 7 * 24 * 60 * 60,
    },

    // Public keys (exposed to client-side)
    public: {
      reownProjectId: process.env.REOWN_PROJECT_ID,
    },
  },

  // Supabase configuration
  // By default uses SUPABASE_URL, SUPABASE_KEY (anon), and SUPABASE_SECRET_KEY (service role) from env
  supabase: {
    types: "@server/types/database.ts",
    redirect: false,
  },

  // App configuration
  app: {
    head: {
      title: "Wen365 - Crypto Portfolio Tracker",
      meta: [
        { charset: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        {
          name: "description",
          content: "A full-stack crypto portfolio tracker demo built with Nuxt 4",
        },
        { name: "theme-color", content: "#000000" }, // Black theme
      ],
      link: [
        { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
        {
          rel: "preconnect",
          href: "https://fonts.googleapis.com",
        },
        {
          rel: "preconnect",
          href: "https://fonts.gstatic.com",
          crossorigin: "",
        },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap",
        },
      ],
    },
  },

  alias: {
    "@server": resolve(__dirname, "server"),
  },
});
