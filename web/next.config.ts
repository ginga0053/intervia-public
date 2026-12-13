import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // ESはサーバー側で64KiBに制限する。RSCのオーバーヘッドを含めても十分な上限。
    serverActions: { bodySizeLimit: "128kb" },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // URLトークンを外部サイトへのRefererとして送らない。
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
