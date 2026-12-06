export function getRequiredPublicEnv(name: "NEXT_PUBLIC_BACKEND_URL"): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}
