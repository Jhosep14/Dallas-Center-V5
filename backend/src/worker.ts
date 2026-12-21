// Cloudflare deployment is a later step. Local development uses server.ts.
// No production bindings, deployment scripts, or database migrations are enabled here.
export default {
  fetch() {
    return Response.json(
      {
        error:
          "V5 deployment is not enabled; use the local development server.",
      },
      { status: 503 },
    );
  },
};
