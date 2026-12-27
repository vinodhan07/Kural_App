import { NextFunction, Request, RequestHandler, Response } from "express";

/**
 * Express 4 ignores rejected promises from async handlers, which surfaces as an
 * unhandledRejection and terminates the Node process. Route every async handler
 * through this so failures reach the global error handler instead.
 */
export function asyncHandler<Req extends Request = Request>(
  handler: (req: Req, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve()
      .then(() => handler(req as Req, res, next))
      .catch(next);
  };
}
