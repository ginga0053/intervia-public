import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * 採用担当者向けページのアクセス制御と、Supabase セッションの更新。
 *
 * ここは第一の関門でしかない。Server Action や Server Component 側でも
 * requireRecruiter() で必ず検証すること（proxy は UI 経由の遷移しか守れない）。
 *
 * 応募者側の /es/{token} と /iv/{token} はトークンURL方式なのでログイン不要。
 * matcher で管理系のパスだけに絞っている。
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // getUser() は JWT を検証しつつ、期限切れが近ければセッションを更新する。
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (!user && pathname.startsWith("/admin")) {
    const loginUrl = new URL("/login", request.url);
    // ログイン後に元のページへ戻せるよう、遷移先を控えておく
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && pathname === "/login") {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/login"],
};
