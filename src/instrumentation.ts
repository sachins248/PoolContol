// Next.js calls register() once when the server starts, which is how Sentry
// (error tracking) gets wired up on the server side — loads a different config
// depending on whether the code is running in a normal Node.js process or an edge runtime.
import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
