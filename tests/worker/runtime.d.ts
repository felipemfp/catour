// Only what these tests use. Cloudflare's own types clash with the browser's.
declare module "cloudflare:workers" {
  export const env: { DB: import("../../src/worker/index").Database; TEST_MIGRATIONS: unknown[] };
  export const exports: { default: { fetch(url: string, init?: RequestInit): Promise<Response> } };
}
declare module "cloudflare:test" {
  export function applyD1Migrations(db: unknown, migrations: unknown[]): Promise<void>;
  export function reset(): Promise<void>;
}
