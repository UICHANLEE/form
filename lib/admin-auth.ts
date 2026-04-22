import { NextResponse } from "next/server";

export function getAdminSlug(): string {
  return process.env.ADMIN_SLUG ?? "";
}

export function checkAdmin(request: Request): boolean {
  const slug = getAdminSlug();
  if (!slug) return false;
  const header = request.headers.get("x-admin-slug");
  if (header && header === slug) return true;
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)admin_slug=([^;]+)/);
  if (match && decodeURIComponent(match[1]) === slug) return true;
  const url = new URL(request.url);
  const qp = url.searchParams.get("slug");
  if (qp && qp === slug) return true;
  return false;
}

export function requireAdmin(request: Request): NextResponse | null {
  if (checkAdmin(request)) return null;
  return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}
