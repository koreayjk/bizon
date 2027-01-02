import { brand } from "@config/brand";
import { AuthForm } from "@/components/auth-form";
import { getSupabaseEnv } from "@/lib/env";
import { showGoogleLogin } from "@/lib/native-app";
import { safeNext } from "@/lib/urls";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const showGoogle = await showGoogleLogin();
  return (
    <div className="mx-auto max-w-md">
      <AuthForm
        mode="signup"
        brand={brand.name}
        next={next ? safeNext(next, "") || undefined : undefined}
        initialError={error}
        configured={Boolean(getSupabaseEnv())}
        showGoogle={showGoogle}
      />
    </div>
  );
}
