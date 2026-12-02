import type { Request, Response } from 'express';
import app from '../apps/backend/src/app.js';
import connectDB from '../apps/backend/src/db/index.js';

const API_PATH_PARAM = '__api_path';

function getFirstHeaderValue(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Reconstructs the original /api/* request URL when Vercel Build Output API v3
 * rewrites matching API paths to the single /api serverless function target.
 */
export function restoreVercelApiUrl(
  req: Pick<Request, 'url' | 'headers'>
): void {
  const url = new URL(req.url || '/', 'http://localhost');
  const routeMatchesRaw = getFirstHeaderValue(req.headers['x-now-route-matches']);
  const routeMatches = routeMatchesRaw
    ? new URLSearchParams(routeMatchesRaw)
    : null;

  const rawMatchSubpath =
    routeMatches?.get(API_PATH_PARAM) ||
    url.searchParams.get(API_PATH_PARAM) ||
    routeMatches?.get('1');
  const hasApiPathParam =
    url.searchParams.has(API_PATH_PARAM) ||
    Boolean(routeMatches?.has(API_PATH_PARAM));
  const capturedSubpath = rawMatchSubpath ?? (hasApiPathParam ? '' : null);

  url.searchParams.delete(API_PATH_PARAM);

  if (capturedSubpath !== null) {
    const cleanSubpath = capturedSubpath.replace(/^\/+/, '');
    const restoredPath = cleanSubpath ? `/api/${cleanSubpath}` : '/api';
    const remainingQuery = url.searchParams.toString();
    req.url = remainingQuery ? `${restoredPath}?${remainingQuery}` : restoredPath;
    return;
  }

  // Fallback for direct serverless invokes where proxy headers carry original path
  if (url.pathname === '/api' || url.pathname === '/') {
    const originalCandidates = [
      req.headers['x-vercel-original-path'],
      req.headers['x-matched-path'],
      req.headers['x-invoke-path'],
    ];
    for (const candidate of originalCandidates) {
      const originalPath = getFirstHeaderValue(candidate);
      if (
        typeof originalPath === 'string' &&
        originalPath.startsWith('/api/') &&
        !originalPath.includes('[...')
      ) {
        const remainingQuery = url.searchParams.toString();
        req.url = remainingQuery ? `${originalPath}?${remainingQuery}` : originalPath;
        return;
      }
    }

    if (hasApiPathParam) {
      const remainingQuery = url.searchParams.toString();
      req.url = remainingQuery ? `/api?${remainingQuery}` : '/api';
    }
  }
}

export default async function handler(req: Request, res: Response) {
  restoreVercelApiUrl(req);
  await connectDB();

  return new Promise<void>((resolve, reject) => {
    if (res.writableEnded) {
      resolve();
      return;
    }

    const cleanup = () => {
      res.removeListener('finish', onComplete);
      res.removeListener('close', onComplete);
      res.removeListener('error', onError);
    };

    const onComplete = () => {
      cleanup();
      resolve();
    };

    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };

    res.once('finish', onComplete);
    res.once('close', onComplete);
    res.once('error', onError);

    try {
      app(req, res);
    } catch (err) {
      cleanup();
      reject(err);
    }
  });
}
