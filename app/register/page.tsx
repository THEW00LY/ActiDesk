import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext, getDefaultHomePath } from "@/lib/auth";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const ctx = await getAuthContext();
  if (ctx) {
    redirect(getDefaultHomePath(ctx));
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-5 py-12 bg-background">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-white text-sm font-semibold">
              A
            </div>
            <span className="text-base font-semibold tracking-tight text-zinc-950">
              ActiDesk
            </span>
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 pt-2">
            Créer votre espace TMA
          </h1>
          <p className="text-sm text-zinc-500">
            Configurez vos clients, contrats d&apos;heures et portail en 2 minutes.
          </p>
        </div>

        <RegisterForm />
      </div>
    </main>
  );
}
