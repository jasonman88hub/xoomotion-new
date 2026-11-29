/**
 * Showcase mode keeps purchasing and generation off. Password login and the
 * admin APIs stay open so an existing admin can sign in. Magic-link and
 * signup routes stay closed: the magic flow can print a login link on screen.
 */
const PASSWORD_AUTH_PATHS = [
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/session",
  "/api/auth/forgot",
  "/api/auth/reset",
  "/api/account/password",
] as const;

function matchesPath(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function isShowcaseApiAllowed(pathname: string) {
  if (matchesPath(pathname, "/api/locale")) return true;
  if (matchesPath(pathname, "/api/admin")) return true;
  if (matchesPath(pathname, "/api/social/drafts")) return true;
  if (matchesPath(pathname, "/api/voices/sample")) return true;
  if (matchesPath(pathname, "/api/music/preview")) return true;
  if (matchesPath(pathname, "/api/support")) return true;
  return PASSWORD_AUTH_PATHS.some((path) => matchesPath(pathname, path));
}

export function showcaseBlocksApi(pathname: string, showcase: boolean) {
  return showcase && pathname.startsWith("/api/") && !isShowcaseApiAllowed(pathname);
}
