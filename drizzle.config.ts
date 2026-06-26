import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema/drizzle-kit-index.ts",
  out: "./src/db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});