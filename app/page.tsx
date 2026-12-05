import { redirect } from "next/navigation";
import { Header } from "@/components/Header";
import { getCurrentUser } from "@/lib/auth/session";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-4xl flex-1 p-6">
        <h1 className="text-2xl font-semibold tracking-tight">Welcome, {user.name}</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">Your documents will appear here.</p>
      </main>
    </>
  );
}
