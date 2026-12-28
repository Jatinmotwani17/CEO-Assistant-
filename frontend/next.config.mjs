import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep the project root self-contained and suppress Next dev's auto-generated
  // AGENTS.md / upgrade reminders (documentation lives in README.md).
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  turbopack: {
    root: projectRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
