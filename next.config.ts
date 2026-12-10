import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "fluxv2-salon-products.s3.us-east-1.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "via.placeholder.com",
      },
      {
        protocol: "https",
        hostname: "utfs.io",
      },
      {
        protocol: "https",
        hostname: "trymystyle-pullzone.b-cdn.net",
      },

      {
        protocol: "https",
        hostname: "cdn.trymystyle.com",
      },

      {
        protocol: "https",
        hostname: "trymystyle-pullzone.b-cdn.net",
      },

      {
        protocol: "https",
        hostname: "*.ufs.sh",
      },
      {
        protocol: "https",
        hostname: "i.ibb.co",
      },
    ],
  },
};

export default withNextIntl(nextConfig);
