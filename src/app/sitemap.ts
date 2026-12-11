import type { MetadataRoute } from "next";

// One page, so one entry.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://gripto.io/" }];
}
