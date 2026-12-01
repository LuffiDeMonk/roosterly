import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

let envLoaded = false;

/**
 * Loads environment variables from process.cwd() and traverses upward from both
 * cwd and module directory so monorepo root and workspace .env files both apply.
 */
export function loadBackendEnv(): void {
  if (envLoaded) return;
  envLoaded = true;

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  const candidatePaths = new Set<string>([
    path.resolve(process.cwd(), '.env.local'),
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env.local'),
    path.resolve(process.cwd(), '../../.env'),
    path.resolve(__dirname, '../../.env.local'),
    path.resolve(__dirname, '../../.env'),
    path.resolve(__dirname, '../../../../.env.local'),
    path.resolve(__dirname, '../../../../.env'),
  ]);

  for (const envPath of candidatePaths) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath, quiet: true });
    }
  }
}

loadBackendEnv();
