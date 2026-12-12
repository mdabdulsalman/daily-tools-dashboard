// Adds any new public repo of the owner to data/tools.js as a new card.
// It never removes or edits an existing line, and it never adds private repos, forks,
// archived repos, empty repos or this dashboard's own repo.
import fs from "node:fs";
import vm from "node:vm";

const FILE = process.env.TOOLS_FILE || "data/tools.js";
const OWNER = process.env.OWNER || process.env.GITHUB_REPOSITORY_OWNER;
const SELF = (process.env.GITHUB_REPOSITORY || "").split("/")[1] || "daily-tools-dashboard";
const TOKEN = process.env.GITHUB_TOKEN || "";
const API = "https://api.github.com";

async function gh(path) {
  const res = await fetch(API + path, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
    },
  });
  return res;
}

const norm = (s) => String(s || "").trim().toLowerCase().replace(/\.git$/, "").replace(/\/+$/, "");
const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function readTools(text) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(text, ctx, { timeout: 1000 });
  return Array.isArray(ctx.window.TOOLS) ? ctx.window.TOOLS : [];
}

async function listPublicRepos() {
  const out = [];
  for (let page = 1; page < 20; page++) {
    const res = await gh(`/users/${OWNER}/repos?type=owner&sort=created&per_page=100&page=${page}`);
    if (!res.ok) throw new Error(`Listing repos failed: ${res.status} ${await res.text()}`);
    const batch = await res.json();
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

// Date of the first commit, or null when the repo has no commits.
async function firstCommitDate(repo) {
  const res = await gh(`/repos/${OWNER}/${repo}/commits?per_page=1`);
  if (res.status === 409) return null; // empty repo
  if (!res.ok) return undefined;
  let commits = await res.json();
  if (!commits.length) return null;
  const last = (res.headers.get("link") || "").match(/<([^>]+)>;\s*rel="last"/);
  if (last) {
    const r2 = await fetch(last[1], { headers: { Accept: "application/vnd.github+json", ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) } });
    if (r2.ok) commits = await r2.json();
  }
  const c = commits[commits.length - 1].commit;
  return (c.author && c.author.date) || (c.committer && c.committer.date) || null;
}

const title = (name) => {
  const s = name.replace(/[-_.]+/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

function line(entry) {
  const q = (v) => JSON.stringify(v);
  return `  { name: ${q(entry.name)}, date: ${q(entry.date)}, status: ${q(entry.status)}, desc: ${q(entry.desc)}, repo: ${q(entry.repo)}, live: ${q(entry.live)}, tags: [${entry.tags.map(q).join(", ")}], auto: true },`;
}

async function main() {
  if (!OWNER) throw new Error("OWNER is not set");
  const text = fs.readFileSync(FILE, "utf8");
  const tools = readTools(text);
  const knownRepos = new Set(tools.map((t) => norm(t.repo)).filter(Boolean));
  const knownNames = new Set(tools.map((t) => slug(t.name)).filter(Boolean));

  const repos = await listPublicRepos();
  const added = [];
  for (const r of repos) {
    if (r.private || r.visibility === "private") continue;
    if (r.fork || r.archived || r.disabled || r.is_template) continue;
    if (r.name.toLowerCase() === SELF.toLowerCase()) continue;
    if (knownRepos.has(norm(r.html_url)) || knownNames.has(slug(r.name))) continue;

    const first = await firstCommitDate(r.name);
    if (first === null) { console.log(`skip ${r.name}: empty`); continue; }
    const date = String(first || r.created_at).slice(0, 10);

    const homepage = /^https?:\/\//i.test(r.homepage || "") ? r.homepage : "";
    const live = homepage || (r.has_pages ? `https://${OWNER.toLowerCase()}.github.io/${r.name}/` : "");
    const tags = (r.topics && r.topics.length ? r.topics.slice(0, 4) : [r.language ? r.language.toLowerCase() : "github"]);
    added.push({
      name: title(r.name),
      date,
      status: live ? "launched" : "building",
      desc: (r.description || "").trim() || "New repo, picked up automatically. Add a one-line description on GitHub or in data/tools.js.",
      repo: r.html_url,
      live,
      tags,
    });
  }

  if (!added.length) { console.log("No new public repos."); return; }

  const end = text.lastIndexOf("];");
  if (end < 0) throw new Error(`Could not find the end of the list in ${FILE}`);
  added.sort((a, b) => a.date.localeCompare(b.date));
  const insert = added.map(line).join("\n") + "\n";
  fs.writeFileSync(FILE, text.slice(0, end) + insert + text.slice(end));
  // Check the result still loads and kept every old entry.
  const after = readTools(fs.readFileSync(FILE, "utf8"));
  if (after.length !== tools.length + added.length) throw new Error("tools.js did not parse as expected after the update");
  console.log(`Added ${added.length}: ${added.map((a) => a.name).join(", ")}`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `added=${added.map((a) => a.name).join(", ")}\n`);
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
