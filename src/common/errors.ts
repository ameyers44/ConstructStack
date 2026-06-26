import { AppError } from "../middleware/error-handler.js";

export function notFound(resource: string, id: string): AppError {
  return new AppError(404, `${resource} with id '${id}' not found`);
}

export function badRequest(message: string): AppError {
  return new AppError(400, message);
}

export function unauthorized(): AppError {
  return new AppError(401, "Authentication required");
}

export function forbidden(): AppError {
  return new AppError(403, "You don't have permission to perform this action");
}

export function conflict(message: string): AppError {
  return new AppError(409, message);
}