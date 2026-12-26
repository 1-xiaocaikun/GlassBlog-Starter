import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingExcludes: {
    "/*": ["./manager_data/**/*", "./tests/**/*", "./public/uploads/editor/**/*"],
  },
  images: { unoptimized: true },
};

export default nextConfig;
