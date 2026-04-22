import { notFound } from "next/navigation";
import { AdminDashboard } from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function AdminPage({ params }: PageProps) {
  const { slug } = await params;
  const expected = process.env.ADMIN_SLUG;
  if (!expected || slug !== expected) {
    notFound();
  }
  return <AdminDashboard slug={slug} />;
}
