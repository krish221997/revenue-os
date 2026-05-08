import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Pin the workspace root — if a sibling lockfile sits above this
  // directory, Turbopack would otherwise mistake the parent for the
  // project root and resolve `node_modules` from the wrong place.
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
