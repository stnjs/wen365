import { notFound, toHttp } from "@server/errors";

// `ssr: false` makes Nitro serve the app page for any path no route owns, so
// an unknown /api path (a mistyped or removed one) would answer 200 with HTML.
// Routes with a name beat this catch-all.
export default defineEventHandler(event => {
  try {
    throw notFound("API route");
  } catch (err) {
    toHttp(err, event);
  }
});
