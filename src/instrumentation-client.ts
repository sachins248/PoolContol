// Sets up Sentry (error tracking) for the browser side of the app, so a crash
// on someone's screen gets reported back even though nobody's watching the console.
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://50ce60ac0f00a53cd82bacf5aa23ef8e@o4511380798636032.ingest.us.sentry.io/4511380812070912",

  tracesSampleRate: 1,
  enableLogs: true,

  // Strip identifying info before it ever leaves the browser — Sentry gets
  // enough to debug the error, not enough to identify who hit it.
  beforeSend(event) {
    if (event.user) {
      delete event.user.email
      delete event.user.ip_address
    }
    return event
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
