import { z } from "zod";

/**
 * Fail-Fast Environment Validator (SPECIAL_3 PART 1).
 * Refuses to start in production if SESSION_SECRET is weak or missing.
 */
const EnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(8788),
    APP_ORIGIN: z.string().trim().default("http://localhost:5173"),
    SESSION_SECRET: z.string().min(16).default("dev-only-movieverse-session-secret-32chars!"),
    TMDB_API_KEY: z.string().trim().default(""),
    SQLITE_PATH: z.string().trim().default("./.wrangler/movieverse-dev.sqlite"),
  })
  .superRefine((val, ctx) => {
    if (val.NODE_ENV === "production" && val.SESSION_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["SESSION_SECRET"],
        message: "SESSION_SECRET must be at least 32 characters in production",
      });
    }
    if (
      val.NODE_ENV === "production" &&
      val.SESSION_SECRET.startsWith("dev-only-")
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["SESSION_SECRET"],
        message: "Production cannot boot with the default development SESSION_SECRET",
      });
    }
  });

export type AppEnv = z.infer<typeof EnvSchema>;

export function parseEnv(raw: Record<string, string | undefined>): AppEnv {
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid MovieVerse environment configuration: ${details}`);
  }
  return parsed.data;
}
