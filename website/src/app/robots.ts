import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/download/", "/feedback/"] }, sitemap: "https://jobhunt-main-tau.vercel.app/sitemap.xml" };
}
