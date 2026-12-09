import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-6 py-24 text-center">
      <h1 className="font-[family-name:var(--font-display)] text-3xl tracking-tight">Page not found</h1>
      <p className="mt-3 text-muted-foreground">That page does not exist or was moved.</p>
      <Link href="/" className="mt-8 inline-block text-sm font-medium underline-offset-4 hover:underline">
        Back home
      </Link>
    </main>
  );
}
