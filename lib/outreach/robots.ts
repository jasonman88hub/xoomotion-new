type Rule = { allow: boolean; path: string };
type Group = { agents: string[]; rules: Rule[]; delayMs: number | null };

const AGENT = "xoomotionoutreach";

function parseGroups(text: string): Group[] {
  const groups: Group[] = [];
  let current: Group | null = null;
  let previous = "";
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const index = line.indexOf(":");
    if (index < 0) continue;
    const key = line.slice(0, index).trim().toLowerCase();
    const value = line.slice(index + 1).trim();
    if (key === "user-agent") {
      if (!current || previous !== "user-agent") {
        current = { agents: [], rules: [], delayMs: null };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      previous = key;
      continue;
    }
    previous = key;
    if (!current) continue;
    if (key === "allow" || key === "disallow") current.rules.push({ allow: key === "allow", path: value });
    if (key === "crawl-delay") {
      const seconds = Number(value);
      if (Number.isFinite(seconds) && seconds >= 0) current.delayMs = Math.min(15_000, Math.round(seconds * 1000));
    }
  }
  return groups;
}

function matches(path: string, rulePath: string) {
  if (!rulePath) return false;
  if (rulePath.endsWith("$")) return path === rulePath.slice(0, -1);
  const star = rulePath.indexOf("*");
  const prefix = star === -1 ? rulePath : rulePath.slice(0, star);
  return path.startsWith(prefix);
}

function bestRule(rules: Rule[], path: string) {
  let match: Rule | null = null;
  for (const rule of rules) {
    if (!matches(path, rule.path)) continue;
    if (!match || rule.path.length > match.path.length || (rule.path.length === match.path.length && rule.allow && !match.allow)) {
      match = rule;
    }
  }
  return match;
}

export function robotsAllows(robotsTxt: string, path: string, agent = AGENT) {
  const target = path.startsWith("/") ? path.split("?")[0] || "/" : `/${path}`;
  const groups = parseGroups(robotsTxt);
  const name = agent.toLowerCase();
  const specific = groups.filter((group) => group.agents.some((item) => item !== "*" && name.startsWith(item)));
  const chosen = specific.length > 0 ? specific : groups.filter((group) => group.agents.includes("*"));
  const match = bestRule(
    chosen.flatMap((group) => group.rules),
    target,
  );
  return match ? match.allow : true;
}

export function robotsDelayMs(robotsTxt: string, agent = AGENT) {
  const name = agent.toLowerCase();
  const groups = parseGroups(robotsTxt);
  const specific = groups.find(
    (group) => group.delayMs != null && group.agents.some((item) => item !== "*" && name.startsWith(item)),
  );
  if (specific?.delayMs != null) return specific.delayMs;
  const star = groups.find((group) => group.delayMs != null && group.agents.includes("*"));
  return star?.delayMs ?? null;
}
