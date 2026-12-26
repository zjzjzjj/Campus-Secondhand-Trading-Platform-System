import { Avatar } from "@/components/ui/avatar";
import { VerificationBadge } from "@/components/ui/badge";
import { MeNav } from "@/components/me/me-nav";
import { requireUser } from "@/lib/auth";

export default async function MeLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/me");
  return (
    <div className="container-page pt-6 sm:pt-8">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={user.name} src={user.avatarUrl} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">{user.name}</h1>
            <VerificationBadge status={user.verificationStatus} />
          </div>
          <p className="mt-1 break-words text-sm text-ink-muted">
            {user.school || "青禾大学"}
            {user.campusArea ? ` · ${user.campusArea}` : ""}
            <span className="mx-2 text-forest-900/20">/</span>
            {user.email}
          </p>
        </div>
      </div>
      <MeNav />
      <div className="mt-6">{children}</div>
    </div>
  );
}