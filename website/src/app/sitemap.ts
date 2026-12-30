import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/feedback", "/privacy"].map((p) => ({ url: `https://jobhunt-main-tau.vercel.app${p}` }));
}
