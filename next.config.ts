import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Pin the workspace root so Next.js does not pick up a lockfile higher up the drive.
  turbopack: { root: process.cwd() },
  // Lets phones on the same Wi-Fi open the dev server by LAN IP.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
};

export default nextConfig;
