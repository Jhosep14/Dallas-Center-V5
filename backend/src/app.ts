import { liveDataEnabled } from "./db/live";
import express from "express";
import { SITE_ORIGIN } from "./config/environment";
import { yoga } from "./graphql";
import { contextMiddleware } from "./middleware/request-context";
import { getAppSession } from "./models/auth/session";
import { authRoutes } from "./routes/auth.routes";
import { filesRoutes } from "./routes/files.routes";
import { operations } from "./routes/operations";
export const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));
app.use(contextMiddleware);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (
    origin &&
    origin !== SITE_ORIGIN &&
    !(
      req.path === "/api/test/extension/activity" &&
      origin.startsWith("chrome-extension://")
    )
  ) {
    res.status(403).json({
      error: "This request must come from the local Dallas Center website.",
    });
    return;
  }
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
app.get("/health", (_req, res) =>
  res.json({
    ok: true,
    environment: "local",
    productionConnected: liveDataEnabled(),
    dataMode: liveDataEnabled() ? "live" : "fixtures",
    databaseNamespace: liveDataEnabled() ? "v5_" : null,
  }),
);
app.use("/api/auth", authRoutes);
app.use("/api", filesRoutes);
app.use("/graphql", yoga);
// Only binary assets and the external extension protocol keep their HTTP transport.
for (const op of operations.filter(
  (o) =>
    o.path.includes("/assets/") || o.path === "/api/test/extension/activity",
)) {
  const route = op.path.replace(/\[([^\]]+)\]/g, ":$1");
  (app as any)[op.method.toLowerCase()](
    route,
    async (req: express.Request, res: express.Response) => {
      try {
        if (
          op.path !== "/api/test/extension/activity" &&
          !(await getAppSession())
        ) {
          res.status(401).json({ error: "Sign in to access Test." });
          return;
        }
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers))
          if (
            typeof v === "string" &&
            !["content-length", "connection", "transfer-encoding"].includes(k)
          )
            headers.set(k, v);
        headers.set("host", new URL(SITE_ORIGIN).host);
        const request = new Request(new URL(req.originalUrl, SITE_ORIGIN), {
          method: op.method,
          headers,
          body: op.method === "GET" ? undefined : JSON.stringify(req.body),
        });
        const response = await (op.handler as any)(request, {
          params: Promise.resolve(req.params),
        });
        res.status(response.status);
        for (const [k, v] of response.headers) res.set(k, v);
        res.send(Buffer.from(await response.arrayBuffer()));
      } catch (e: any) {
        res.status(e.status || 400).json({ error: e.message });
      }
    },
  );
}
app.use(
  (
    error: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error(error);
    res
      .status(error.status || 400)
      .json({ error: error.message || "Request failed." });
  },
);
