import { readFileSync } from "node:fs";

export type UpdateStatus = {
  currentVersion: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  releaseName: string | null;
  releaseNotes: string | null;
  releaseUrl: string | null;
  publishedAt: string | null;
  repository: string;
  checkedAt: string;
  reachable: boolean;
  error?: string;
  upgradeSteps: string[];
};

type ReleasePayload = {
  tag_name?: unknown;
  name?: unknown;
  body?: unknown;
  html_url?: unknown;
  published_at?: unknown;
  draft?: unknown;
  prerelease?: unknown;
};

const CACHE_MS = 10 * 60 * 1000;
let cache: { at: number; status: UpdateStatus } | undefined;

export function currentAppVersion(): string {
  const raw = readFileSync(new URL("../package.json", import.meta.url), "utf8");
  const parsed = JSON.parse(raw) as { version?: unknown };
  return typeof parsed.version === "string" && parsed.version.trim() ? parsed.version.trim() : "0.0.0";
}

export function githubRepository(): string {
  const requested = process.env.SUBMAIL_GITHUB_REPOSITORY?.trim() || "guozhijian611/submail";
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(requested)) {
    throw new Error("SUBMAIL_GITHUB_REPOSITORY 必须是 owner/repo");
  }
  return requested;
}

export function compareVersions(left: string, right: string): number {
  const parse = (value: string) => value.trim().replace(/^v/i, "").split(".").map((part) => {
    const match = /^(\d+)/.exec(part);
    return match ? Number(match[1]) : 0;
  });
  const a = parse(left);
  const b = parse(right);
  const length = Math.max(a.length, b.length, 1);
  for (let index = 0; index < length; index += 1) {
    const diff = (a[index] ?? 0) - (b[index] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function upgradeSteps(tag: string | null): string[] {
  const checkout = tag ? `git fetch --tags && git checkout ${tag}` : "git fetch --tags && git checkout <发布标签>";
  return [
    "先按部署文档备份数据库和 storage",
    checkout,
    "在项目目录重新执行 ./deploy.sh"
  ];
}

function feedUrl(repository: string): string {
  const override = process.env.SUBMAIL_UPDATE_FEED_URL?.trim();
  if (!override) return `https://api.github.com/repos/${repository}/releases/latest`;
  const url = new URL(override);
  const loopback = url.hostname === "127.0.0.1" || url.hostname === "::1" || url.hostname === "localhost";
  if (url.protocol === "https:" || (url.protocol === "http:" && loopback)) return url.toString();
  throw new Error("更新地址只允许 https，或本机 http");
}

function asText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > max ? `${trimmed.slice(0, max)}…` : trimmed;
}

export function clearUpdateCache(): void {
  cache = undefined;
}

export async function checkForUpdate(now = Date.now()): Promise<UpdateStatus> {
  const repository = githubRepository();
  const currentVersion = currentAppVersion();
  if (!process.env.SUBMAIL_UPDATE_FEED_URL && cache && now - cache.at < CACHE_MS) return cache.status;
  const checkedAt = new Date(now).toISOString();
  try {
    const response = await fetch(feedUrl(repository), {
      headers: {
        accept: "application/vnd.github+json",
        "user-agent": "submail-update-check",
        "x-github-api-version": "2022-11-28"
      },
      signal: AbortSignal.timeout(8_000)
    });
    if (response.status === 404) {
      const status: UpdateStatus = {
        currentVersion,
        latestVersion: null,
        updateAvailable: false,
        releaseName: null,
        releaseNotes: null,
        releaseUrl: `https://github.com/${repository}/releases`,
        publishedAt: null,
        repository,
        checkedAt,
        reachable: true,
        error: "仓库还没有正式发布",
        upgradeSteps: upgradeSteps(null)
      };
      return status;
    }
    if (!response.ok) throw new Error(`GitHub 返回 ${response.status}`);
    const payload = await response.json() as ReleasePayload;
    if (payload.draft === true || payload.prerelease === true) {
      throw new Error("最新结果不是正式发布");
    }
    const tag = asText(payload.tag_name, 80);
    const latestVersion = tag ? tag.replace(/^v/i, "") : null;
    const status: UpdateStatus = {
      currentVersion,
      latestVersion,
      updateAvailable: Boolean(latestVersion && compareVersions(latestVersion, currentVersion) > 0),
      releaseName: asText(payload.name, 160),
      releaseNotes: asText(payload.body, 4_000),
      releaseUrl: asText(payload.html_url, 300),
      publishedAt: asText(payload.published_at, 40),
      repository,
      checkedAt,
      reachable: true,
      upgradeSteps: upgradeSteps(tag)
    };
    if (!process.env.SUBMAIL_UPDATE_FEED_URL) cache = { at: now, status };
    return status;
  } catch (error) {
    return {
      currentVersion,
      latestVersion: null,
      updateAvailable: false,
      releaseName: null,
      releaseNotes: null,
      releaseUrl: `https://github.com/${repository}/releases`,
      publishedAt: null,
      repository,
      checkedAt,
      reachable: false,
      error: error instanceof Error ? error.message : "无法连接 GitHub",
      upgradeSteps: upgradeSteps(null)
    };
  }
}
