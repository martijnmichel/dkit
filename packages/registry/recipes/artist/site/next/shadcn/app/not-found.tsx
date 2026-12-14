export default function NotFound() {
  return (
    <main className="container mx-auto py-24 text-center">
      <div className="mx-auto max-w-lg">
        <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="mt-2 text-muted-foreground">
          That page does not exist or was moved.
        </p>
      </div>
    </main>
  );
}
