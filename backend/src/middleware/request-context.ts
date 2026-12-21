import type { NextFunction, Request, Response } from "express";
import { AsyncLocalStorage } from "node:async_hooks";
import type { AppSession } from "../models/users.types";
export type RequestContext = {
  request: Request;
  response: Response;
  csrfToken?: string;
  cookieJar?: Record<string, string>;
  accountRead?: { token: string; result: Promise<AppSession | null> };
};
export const requestContext = new AsyncLocalStorage<RequestContext>();
export function contextMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  requestContext.run({ request, response }, next);
}
export async function cookies() {
  const context = requestContext.getStore();
  if (!context) throw new Error("Request context is required.");
  const parsed: Record<string, string> = context.cookieJar ?? {};
  if (!context.cookieJar) {
    for (const item of (context.request.headers.cookie ?? "").split(";")) {
      const i = item.indexOf("=");
      if (i > 0)
        try {
          parsed[item.slice(0, i).trim()] = decodeURIComponent(
            item.slice(i + 1).trim(),
          );
        } catch {}
    }
    context.cookieJar = parsed;
  }
  return {
    get(name: string) {
      return parsed[name] === undefined
        ? undefined
        : { name, value: parsed[name] };
    },
    set(
      name: string,
      value: string,
      options: {
        httpOnly?: boolean;
        sameSite?: "lax" | "strict" | "none";
        secure?: boolean;
        maxAge?: number;
        path?: string;
      } = {},
    ) {
      parsed[name] = value;
      context.response.cookie(name, value, {
        ...options,
        maxAge:
          options.maxAge === undefined ? undefined : options.maxAge * 1000,
      });
    },
  };
}
export function requireContext() {
  const c = requestContext.getStore();
  if (!c) throw new Error("Missing request context.");
  return c;
}
