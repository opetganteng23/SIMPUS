import { api } from "@/lib/http";
import { updateOwnProfile } from "@/lib/services/members";
import { profileUpdate } from "@/lib/services/schemas";

export const GET = api("session", null, async ({ actor }) => ({ id: actor.userId, name: actor.name, roles: actor.roles, branchIds: actor.branchIds, memberId: actor.memberId, mustChangePassword: actor.mustChangePassword }), { allowPasswordChange: true });
export const PATCH = api("tenant", profileUpdate, ({ actor, body }) => updateOwnProfile(actor, body));
