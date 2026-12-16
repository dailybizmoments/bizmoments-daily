import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL, hasSupabase } from "@/lib/supabase/config";

// Menyegarkan sesi login Supabase di setiap permintaan ke halaman yang dilindungi.
export async function proxy(request: NextRequest) {
  if (!hasSupabase) return NextResponse.next(); // mode demo (pengembangan lokal)
  const url = SUPABASE_URL, key = SUPABASE_KEY;
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = { matcher: ["/", "/kantor", "/login", "/dashboard", "/api/momen", "/api/agen", "/api/pro/kirim"] };
