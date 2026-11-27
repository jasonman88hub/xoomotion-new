/**
 * Ask the writer again with the exact validator issues. Two retries, then the
 * caller fails. Duration estimates are not issues: real audio fitting handles length.
 */
export async function writeWithRepairs(
  write: (problems: string[]) => Promise<string[]>,
  judge: (lines: string[]) => string[],
  retries = 2,
) {
  let problems: string[] = [];
  let lines: string[] = [];
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    lines = await write(problems);
    problems = judge(lines);
    if (problems.length === 0) return { lines, problems };
  }
  return { lines, problems };
}
