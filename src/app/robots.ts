export default function robots() {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/at/", "/connect", "/keeper", "/letters", "/you"] } };
}
