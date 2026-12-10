import { prisma } from "@/lib/prisma";

export async function getDashboardStats() {
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [
    total,
    last7d,
    last30d,
    failed7d,
    withOutcome7d,
    avgDuration,
    byCommand,
    byVersion,
    byOs,
    byError,
    recent,
  ] = await Promise.all([
    prisma.cliEvent.count(),
    prisma.cliEvent.count({ where: { createdAt: { gte: since7d } } }),
    prisma.cliEvent.count({ where: { createdAt: { gte: since30d } } }),
    prisma.cliEvent.count({
      where: { createdAt: { gte: since7d }, ok: false },
    }),
    prisma.cliEvent.count({
      where: { createdAt: { gte: since7d }, ok: { not: null } },
    }),
    prisma.cliEvent.aggregate({
      where: { createdAt: { gte: since7d }, durationMs: { not: null } },
      _avg: { durationMs: true },
    }),
    prisma.cliEvent.groupBy({
      by: ["command"],
      _count: { _all: true },
      orderBy: { _count: { command: "desc" } },
      take: 15,
    }),
    prisma.cliEvent.groupBy({
      by: ["version"],
      _count: { _all: true },
      orderBy: { _count: { version: "desc" } },
      take: 10,
    }),
    prisma.cliEvent.groupBy({
      by: ["os", "arch"],
      _count: { _all: true },
      orderBy: { _count: { os: "desc" } },
      take: 10,
    }),
    prisma.cliEvent.groupBy({
      by: ["errorName"],
      where: { errorName: { not: null }, createdAt: { gte: since30d } },
      _count: { _all: true },
      orderBy: { _count: { errorName: "desc" } },
      take: 10,
    }),
    prisma.cliEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      select: {
        id: true,
        createdAt: true,
        name: true,
        command: true,
        version: true,
        moduleId: true,
        framework: true,
        os: true,
        arch: true,
        isCi: true,
        exitCode: true,
        ok: true,
        durationMs: true,
        errorName: true,
      },
    }),
  ]);

  const successRate7d =
    withOutcome7d === 0
      ? null
      : Math.round(((withOutcome7d - failed7d) / withOutcome7d) * 1000) / 10;

  return {
    total,
    last7d,
    last30d,
    failed7d,
    successRate7d,
    avgDurationMs7d:
      avgDuration._avg.durationMs == null
        ? null
        : Math.round(avgDuration._avg.durationMs),
    byCommand: byCommand.map((r) => ({
      command: r.command ?? "(none)",
      count: r._count._all,
    })),
    byVersion: byVersion.map((r) => ({
      version: r.version ?? "(none)",
      count: r._count._all,
    })),
    byOs: byOs.map((r) => ({
      label: [r.os ?? "?", r.arch ?? "?"].join(" / "),
      count: r._count._all,
    })),
    byError: byError.map((r) => ({
      label: r.errorName ?? "(none)",
      count: r._count._all,
    })),
    recent,
  };
}
