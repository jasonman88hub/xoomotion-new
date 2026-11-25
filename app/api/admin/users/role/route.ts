import { currentUser } from "@/lib/auth";
import { changeUserRole, roleChangeResponse } from "@/lib/roles";

export async function POST(request: Request) {
  const form = await request.formData();
  const actor = await currentUser();
  const result = await changeUserRole({
    actor,
    userId: String(form.get("userId") ?? ""),
    role: String(form.get("role") ?? ""),
  });
  return roleChangeResponse(result, form);
}
