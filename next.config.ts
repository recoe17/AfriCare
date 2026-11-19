import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Avoid incorrect workspace-root inference when a parent lockfile exists.
  outputFileTracingRoot: path.join(__dirname),
  serverExternalPackages: ["argon2"],
};

export default nextConfig;
