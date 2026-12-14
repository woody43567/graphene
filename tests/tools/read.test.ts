import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createTestRepo, type TestRepoDir } from "../helpers.js";
import { handleRead } from "../../src/tools/read.js";
import { handleUpsertNode } from "../../src/tools/upsert-node.js";
import { handleLink } from "../../src/tools/link.js";
import { handleLearn } from "../../src/tools/learn.js";
import type { NodeDetail, ObservationSummary } from "../../src/types.js";

describe("read", () => {
  let repo: TestRepoDir;

  beforeEach(() => {
    repo = createTestRepo();
  });

  afterEach(() => {
    repo.cleanup();
  });

  describe("index (no name)", () => {
    it("returns empty array when no nodes exist", () => {
      const result = handleRead(repo.repoRoot, {});
      expect(result).toEqual({ nodes: [] });
    });

    it("returns all nodes sorted by name", () => {
      handleUpsertNode(repo.repoRoot, { name: "zebra", type: "module" });
      handleUpsertNode(repo.repoRoot, { name: "alpha", type: "subsystem", summary: "First" });

      const result = handleRead(repo.repoRoot, {}) as { nodes: Array<{ name: string }> };
      expect(result.nodes).toHaveLength(2);
      expect(result.nodes[0].name).toBe("alpha");
      expect(result.nodes[1].name).toBe("zebra");
    });
  });

  describe("single node", () => {
    it("returns full node data", () => {
      handleUpsertNode(repo.repoRoot, {
        name: "auth",
        type: "subsystem",
        summary: "Auth system",
        entry_points: ["auth/router.ts"],
        covers: ["auth/"],
        last_commit: "abc",
        metadata: { key: "val" },
      });

      const result = handleRead(repo.repoRoot, { name: "auth" }) as Record<string, unknown>;
      expect(result.name).toBe("auth");
      expect(result.type).toBe("subsystem");
      expect(result.summary).toBe("Auth system");
      expect(result.entry_points).toEqual(["auth/router.ts"]);
      expect(result.covers).toEqual(["auth/"]);
      expect(result.last_commit).toBe("abc");
      expect(result.metadata).toEqual({ key: "val" });
      expect(result.observations).toEqual([]);
      expect(result.edges).toEqual([]);
      expect(result.dependents).toEqual([]);
    });

    it("throws for non-existent node", () => {
      expect(() => handleRead(repo.repoRoot, { name: "nope" })).toThrow("Node not found");
    });

    it("includes edges with neighbor summaries", () => {
      handleUpsertNode(repo.repoRoot, { name: "auth", type: "subsystem", summary: "Auth" });
      handleUpsertNode(repo.repoRoot, { name: "db", type: "module", summary: "Database layer" });
      handleLink(repo.repoRoot, { from: "auth", to: "db", type: "depends_on", reason: "stores creds" });

      const result = handleRead(repo.repoRoot, { name: "auth" }) as Record<string, unknown>;
      const edges = result.edges as Array<Record<string, unknown>>;
      expect(edges).toHaveLength(1);
      expect(edges[0]).toEqual({
        node: "db",
        type: "depends_on",
        reason: "stores creds",
        summary: "Database layer",
      });
    });

    it("includes observations in file order, with string ids and no created_at", () => {
      handleUpsertNode(repo.repoRoot, { name: "auth", type: "subsystem" });

      handleLearn(repo.repoRoot, { node_name: "auth", content: "First observation" });
      handleLearn(repo.repoRoot, {
        node_name: "auth",
        content: "Second observation",
        source: "debugging",
      });

      const result = handleRead(repo.repoRoot, { name: "auth" }) as Record<string, unknown>;
      const obs = result.observations as Array<Record<string, unknown>>;
      expect(obs).toHaveLength(2);
      expect(obs[0].snippet).toBe("First observation");
      expect(obs[0].truncated).toBe(false);
      expect(obs[1].snippet).toBe("Second observation");
      expect(obs[1].source).toBe("debugging");
      expect(obs[0].source).toBeNull();
      expect(typeof obs[0].id).toBe("string");
      expect(obs[0]).not.toHaveProperty("created_at");
    });

    describe("observation pagination and truncation", () => {
      beforeEach(() => {
        handleUpsertNode(repo.repoRoot, { name: "auth", type: "subsystem" });
        for (let i = 0; i < 7; i++) {
          handleLearn(repo.repoRoot, { node_name: "auth", content: `Observation ${i}` });
        }
      });

      it("returns the first 5 observations by default with totals", () => {
        const result = handleRead(repo.repoRoot, { name: "auth" }) as NodeDetail;
        expect(result.observations).toHaveLength(5);
        expect(result.observations.map((o) => (o as ObservationSummary).snippet)).toEqual([
          "Observation 0", "Observation 1", "Observation 2", "Observation 3", "Observation 4",
        ]);
        expect(result.total_observations).toBe(7);
        expect(result.has_more_observations).toBe(true);
      });

      it("pages with obs_offset and obs_limit", () => {
        const result = handleRead(repo.repoRoot, { name: "auth", obs_offset: 5, obs_limit: 5 }) as NodeDetail;
        expect(result.observations.map((o) => (o as ObservationSummary).snippet)).toEqual([
          "Observation 5", "Observation 6",
        ]);
        expect(result.has_more_observations).toBe(false);
      });

      it("truncates long observations to 300 chars unless full is set", () => {
        const long = "x".repeat(400);
        handleLearn(repo.repoRoot, { node_name: "auth", content: long });

        const summary = handleRead(repo.repoRoot, { name: "auth", obs_offset: 7 }) as NodeDetail;
        const obs = summary.observations[0] as ObservationSummary;
        expect(obs.truncated).toBe(true);
        expect(obs.snippet).toBe("x".repeat(300) + "...");

        const full = handleRead(repo.repoRoot, { name: "auth", obs_offset: 7, full: true }) as NodeDetail;
        expect(full.observations[0]).toHaveProperty("content", long);
        expect(full.observations[0]).not.toHaveProperty("snippet");
      });
    });

    it("includes incoming edges as dependents", () => {
      handleUpsertNode(repo.repoRoot, { name: "auth", type: "subsystem", summary: "Auth" });
      handleUpsertNode(repo.repoRoot, { name: "api", type: "subsystem", summary: "API layer" });
      handleUpsertNode(repo.repoRoot, { name: "ws", type: "subsystem", summary: "WebSocket" });

      handleLink(repo.repoRoot, {
        from: "api",
        to: "auth",
        type: "depends_on",
        reason: "uses auth middleware",
      });
      handleLink(repo.repoRoot, {
        from: "ws",
        to: "auth",
        type: "depends_on",
        reason: "validates connections",
      });

      const result = handleRead(repo.repoRoot, { name: "auth" }) as Record<string, unknown>;
      const dependents = result.dependents as Array<Record<string, unknown>>;
      expect(dependents).toHaveLength(2);
      expect(dependents.map((d) => d.node)).toContain("api");
      expect(dependents.map((d) => d.node)).toContain("ws");
    });

    it("includes observation ids matching what learn() returned", () => {
      handleUpsertNode(repo.repoRoot, { name: "auth", type: "subsystem" });
      const { id } = handleLearn(repo.repoRoot, { node_name: "auth", content: "Test observation" });

      const result = handleRead(repo.repoRoot, { name: "auth" }) as Record<string, unknown>;
      const obs = result.observations as Array<Record<string, unknown>>;
      expect(obs[0].id).toBe(id);
    });
  });
});
