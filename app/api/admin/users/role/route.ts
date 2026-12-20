import { currentUser } from "@/lib/auth";
import { assignedPasswordRedirect } from "@/lib/password-change";
import { changeUserRole, roleChangeResponse } from "@/lib/roles";
import { localeFromForm } from "@/lib/redirects";

export async function POST(request: Request) {
  const form = await request.formData();
  const actor = await currentUser();
  const blocked = assignedPasswordRedirect(actor, localeFromForm(form.get("locale")));
  if (blocked) return blocked;
  const result = await changeUserRole({
    actor,
    userId: String(form.get("userId") ?? ""),
    role: String(form.get("role") ?? ""),
  });
  return roleChangeResponse(result, form);
}
