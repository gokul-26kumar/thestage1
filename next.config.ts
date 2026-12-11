import type { NextConfig } from "next";

if (process.env.CLOUDFLARE_DEV === "1") {
  void import("@opennextjs/cloudflare").then((m) =>
    m.initOpenNextCloudflareForDev()
  );
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  outputFileTracingIncludes: {
    "/api/**/*": ["./src/lib/race-pass/fonts/**/*", "./public/images/**/*"],
    "/payment/status": ["./src/lib/race-pass/fonts/**/*", "./public/images/**/*"],
  },
};

export default nextConfig;
