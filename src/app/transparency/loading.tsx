import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function TransparencyLoading() {
  return (
    <div
      className="mx-auto max-w-7xl px-4 py-8 space-y-6"
      aria-busy="true"
      aria-label="Memuat dashboard transparansi"
    >
      <div className="space-y-2">
        <div className="h-5 w-36 animate-pulse rounded bg-muted" />
        <div className="h-8 w-80 animate-pulse rounded bg-muted" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <Card key={i}>
            <CardHeader className="space-y-2 p-4">
              <div className="h-3 w-28 animate-pulse rounded bg-muted" />
              <div className="h-7 w-16 animate-pulse rounded bg-muted" />
            </CardHeader>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[1, 2].map((i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="h-40 w-full animate-pulse rounded bg-muted" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
