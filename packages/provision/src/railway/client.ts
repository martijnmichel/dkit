export const RAILWAY_GRAPHQL_URL =
  "https://backboard.railway.com/graphql/v2";

export class RailwayApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "RailwayApiError";
  }
}

export type RailwayGraphqlClient = {
  request<T>(query: string, variables?: Record<string, unknown>): Promise<T>;
};

export function createRailwayClient(token: string): RailwayGraphqlClient {
  const auth = token.trim();
  if (!auth) {
    throw new RailwayApiError(
      "Missing Railway auth. Set RAILWAY_TOKEN or run: railway login",
    );
  }

  return {
    async request<T>(
      query: string,
      variables?: Record<string, unknown>,
    ): Promise<T> {
      const res = await fetch(RAILWAY_GRAPHQL_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${auth}`,
        },
        body: JSON.stringify({ query, variables }),
      });

      const text = await res.text();
      let json: {
        data?: T;
        errors?: Array<{ message?: string }>;
      };
      try {
        json = JSON.parse(text) as typeof json;
      } catch {
        throw new RailwayApiError(
          `Railway API returned non-JSON (HTTP ${res.status})`,
          res.status,
          text.slice(0, 400),
        );
      }

      if (!res.ok || json.errors?.length) {
        const msg =
          json.errors?.map((e) => e.message).filter(Boolean).join("; ") ||
          `HTTP ${res.status}`;
        throw new RailwayApiError(msg, res.status, json);
      }

      if (json.data === undefined) {
        throw new RailwayApiError("Railway API returned empty data", res.status, json);
      }

      return json.data;
    },
  };
}
