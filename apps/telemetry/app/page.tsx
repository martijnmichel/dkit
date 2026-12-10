import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getDashboardStats } from "@/lib/stats";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LogoutButton } from "@/components/logout-button";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const stats = await getDashboardStats();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-8 p-6 md:p-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            dkit telemetry
          </h1>
          <p className="text-sm text-muted-foreground">
            Anonymous CLI usage · signed in as {session.email}
          </p>
        </div>
        <LogoutButton />
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard title="Total events" value={String(stats.total)} />
        <StatCard title="Last 7 days" value={String(stats.last7d)} />
        <StatCard title="Last 30 days" value={String(stats.last30d)} />
        <StatCard
          title="Success rate (7d)"
          value={
            stats.successRate7d == null ? "—" : `${stats.successRate7d}%`
          }
        />
        <StatCard
          title="Avg duration (7d)"
          value={
            stats.avgDurationMs7d == null
              ? "—"
              : `${stats.avgDurationMs7d} ms`
          }
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top commands</CardTitle>
            <CardDescription>Most common CLI commands</CardDescription>
          </CardHeader>
          <CardContent>
            <CountTable
              rows={stats.byCommand.map((r) => ({
                label: r.command,
                count: r.count,
              }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Error names (30d)</CardTitle>
            <CardDescription>
              Exception class only — no messages or stacks
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CountTable rows={stats.byError} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Versions</CardTitle>
            <CardDescription>CLI versions seen</CardDescription>
          </CardHeader>
          <CardContent>
            <CountTable
              rows={stats.byVersion.map((r) => ({
                label: r.version,
                count: r.count,
              }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>OS / arch</CardTitle>
            <CardDescription>Platforms reporting events</CardDescription>
          </CardHeader>
          <CardContent>
            <CountTable
              rows={stats.byOs.map((r) => ({
                label: r.label,
                count: r.count,
              }))}
            />
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Recent events</CardTitle>
          <CardDescription>Latest 40 ingest rows</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Command</TableHead>
                <TableHead>Result</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Version</TableHead>
                <TableHead>Module</TableHead>
                <TableHead>Platform</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.recent.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground">
                    No events yet.
                  </TableCell>
                </TableRow>
              ) : (
                stats.recent.map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell className="font-mono text-xs">
                      {ev.createdAt.toISOString().replace("T", " ").slice(0, 19)}
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">
                        {ev.command ?? ev.name}
                      </span>
                      {ev.framework ? (
                        <Badge variant="secondary" className="ml-2">
                          {ev.framework}
                        </Badge>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {ev.ok == null ? (
                        "—"
                      ) : ev.ok ? (
                        <Badge variant="secondary">ok</Badge>
                      ) : (
                        <Badge variant="destructive">
                          fail
                          {ev.exitCode != null ? ` · ${ev.exitCode}` : ""}
                          {ev.errorName ? ` · ${ev.errorName}` : ""}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {ev.durationMs == null ? "—" : `${ev.durationMs} ms`}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {ev.version ?? "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {ev.moduleId ?? "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {[ev.os, ev.arch].filter(Boolean).join(" / ") || "—"}
                      {ev.isCi ? " · ci" : ""}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </main>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-3xl tabular-nums">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}

function CountTable({ rows }: { rows: { label: string; count: number }[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">No data yet.</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead className="text-right">Count</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.label}>
            <TableCell className="font-mono text-xs">{r.label}</TableCell>
            <TableCell className="text-right tabular-nums">{r.count}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
