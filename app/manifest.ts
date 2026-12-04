import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Brooklyn Joes Pizza Waitlist",
    short_name: "Joes Waitlist",
    description: "Host stand waitlist for Brooklyn Joes Pizza.",
    start_url: "/waitlist",
    display: "standalone",
    background_color: "#f4eadc",
    theme_color: "#8e1a12",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
