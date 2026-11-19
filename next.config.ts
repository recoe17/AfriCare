import type { NextConfig } from "next";
import path from "path";

const researchEvidence = [
  "./ml/data/processed/**/manifest.json",
  "./ml/data/processed/**/sample_row.json",
  "./ml/reports/**/*.json",
  "./ml/models/model_registry.json",
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Avoid incorrect workspace-root inference when a parent lockfile exists.
  outputFileTracingRoot: path.join(__dirname),
  serverExternalPackages: ["argon2"],
  // Shared lambdas (research is grouped with other app pages) need a wildcard match.
  outputFileTracingIncludes: {
    "/*": [
      ...researchEvidence,
      "./node_modules/argon2/prebuilds/linux-x64/**",
      "./node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node",
    ],
  },
  outputFileTracingExcludes: {
    "/*": [".env", ".env.*", "./ml/data/processed/**/*.csv"],
  },
};

export default nextConfig;
