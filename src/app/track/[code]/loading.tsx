import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function TrackDetailLoading() {
  return (
    <div
      className="mx-auto max-w-6xl px-4 py-8 space-y-6 animate-pulse"
      aria-busy="true"
      aria-label="Memuat detail pelacakan laporan"
    >
      <div className="h-5 w-40 rounded bg-muted" />
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex gap-2">
            <div className="h-6 w-32 rounded bg-muted" />
            <div className="h-6 w-20 rounded bg-muted" />
            <div className="h-6 w-24 rounded bg-muted" />
          </div>
          <div className="h-7 w-2/3 rounded bg-muted" />
          <div className="h-4 w-full rounded bg-muted" />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded bg-muted" />
            ))}
          </div>
          <div className="h-3 w-full rounded-full bg-muted" />
        </CardContent>
      </Card>
    </div>
  );
}
