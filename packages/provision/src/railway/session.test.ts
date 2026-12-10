import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import {
  readRailwayConfig,
  saveRailwayOauthTokens,
  sessionAccessToken,
  type RailwayConfigFile,
} from "./session.js";

describe("railway session", () => {
  let home: string | undefined;

  afterEach(() => {
    if (home && fs.existsSync(home)) {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  it("reads camelCase accessToken from Railway CLI config", () => {
    const config: RailwayConfigFile = {
      user: {
        accessToken: "access-camel",
        refreshToken: "refresh-camel",
        tokenExpiresAt: Math.floor(Date.now() / 1000) + 3600,
        token: null,
      },
    };
    assert.equal(sessionAccessToken(config), "access-camel");
  });

  it("also accepts snake_case access_token", () => {
    assert.equal(
      sessionAccessToken({
        user: {
          access_token: "access-snake",
          token_expires_at: Math.floor(Date.now() / 1000) + 3600,
        },
      }),
      "access-snake",
    );
  });

  it("persists OAuth tokens as camelCase", () => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), "dkit-railway-"));
    saveRailwayOauthTokens({
      accessToken: "access-abc",
      refreshToken: "refresh-xyz",
      expiresIn: 3600,
      home,
    });
    const config = readRailwayConfig(home);
    assert.equal(config.user?.accessToken, "access-abc");
    assert.equal(config.user?.refreshToken, "refresh-xyz");
    assert.equal(sessionAccessToken(config), "access-abc");
  });
});
