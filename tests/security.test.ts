import { describe, expect, it } from "vitest";
import { cols } from "@/lib/db";
import { createTenant, createUser, listTenants, listUsers, savePolicy, updateMaster, updateUser } from "@/lib/services/admin";
import { changePassword, issueResetCode, login, resetPassword, resolveSession } from "@/lib/services/auth";
import { checkout, getLoan, returnCopy } from "@/lib/services/circulation";
import { createBib, createCopies, updateBib } from "@/lib/services/catalog";
import { createMember, createMemberAccount, getMember, memberAccountAction, updateMember } from "@/lib/services/members";
import { exportReport } from "@/lib/services/reports";
import { bibCreate, bibUpdate, copyCreate, memberCreate, policySchema, userCreate } from "@/lib/services/schemas";
import { code, makeWorld, PASSWORD, setupDb } from "./helpers";

setupDb();
const ip = { ip: "10.0.0.1" };

describe("isolasi institusi", () => {
  it("institusi lain tidak dapat membaca, mengubah, atau merujuk data", async () => {
    const [w, x] = [await makeWorld(), await makeWorld()];
    await w.policy({}); await x.policy({});
    const [m, b, xm, xb] = [await w.member(), await w.book(2), await x.member(), await x.book()];
    const { loan } = await checkout(w.admin, { memberId: m._id, codes: [b.copies[0].inventoryCode], draft: false });
    const nf = { status: 404 };
    await expect(getLoan(x.admin, loan._id)).rejects.toMatchObject(nf);
    await expect(getMember(x.admin, m._id)).rejects.toMatchObject(nf);
    await expect(updateMember(x.admin, m._id, { name: "X" })).rejects.toMatchObject(nf);
    await expect(updateBib(x.admin, b.bib._id, bibUpdate.parse({ title: "X" }))).rejects.toMatchObject(nf);
    await expect(updateMaster(x.admin, "categories", w.catA._id, { name: "X" })).rejects.toMatchObject(nf);
    await expect(checkout(x.admin, { memberId: m._id, codes: [xb.copies[0].inventoryCode], draft: false })).rejects.toMatchObject(nf);
    await expect(createCopies(x.admin, copyCreate.parse({ bibId: xb.bib._id, branchId: w.branchA._id }))).rejects.toMatchObject(nf);
    await expect(createBib(x.admin, bibCreate.parse({ title: "X", categoryId: w.catA._id }))).rejects.toMatchObject(nf);
    await expect(createMember(x.admin, memberCreate.parse({ name: "X", memberTypeId: w.typeA._id }))).rejects.toMatchObject(nf);
    await expect(savePolicy(x.admin, policySchema.parse({ memberTypeId: w.typeA._id, maxLoans: 1, loanDays: 1, maxRenewals: 0, graceDays: 0, reason: "alasan" }))).rejects.toMatchObject(nf);
    await expect(createUser(x.admin, userCreate.parse({ username: "abc", name: "A", roles: ["PUSTAKAWAN"], branchIds: [w.branchA._id] }))).rejects.toMatchObject(nf);
    expect(xm.tenantId).toBe(x.tenant._id);
    // Kode inventaris yang sama di dua institusi tidak saling memengaruhi.
    await expect(returnCopy(x.admin, { code: xb.copies[0].inventoryCode, condition: "BAIK", note: null })).rejects.toMatchObject({ status: 409 });
  });
});

describe("peran", () => {
  it("menolak tindakan di luar peran", async () => {
    const w = await makeWorld();
    const p = policySchema.parse({ maxLoans: 1, loanDays: 1, maxRenewals: 0, graceDays: 0, reason: "alasan" });
    for (const r of ["PUSTAKAWAN", "KEPALA", "AUDITOR", "INVENTARIS", "ANGGOTA"] as const) {
      const a = await w.staff([r]);
      await expect(savePolicy(a, p)).rejects.toMatchObject({ status: 403 });
      await expect(listUsers(a)).rejects.toMatchObject({ status: 403 });
    }
    const aud = await w.staff(["AUDITOR"]);
    await expect(createMember(aud, memberCreate.parse({ name: "X", memberTypeId: w.typeA._id }))).rejects.toMatchObject({ status: 403 });
    expect(userCreate.safeParse({ username: "abc", name: "A", roles: ["SUPER_ADMIN"], allBranches: true }).success).toBe(false);
    await expect(updateUser(w.admin, w.admin.userId, { roles: ["KEPALA"] })).rejects.toMatchObject({ status: 403 });
    await expect(listTenants(w.admin)).rejects.toMatchObject({ status: 403 });
  });
  it("super admin membuat institusi beserta admin pertamanya", async () => {
    const sa = { userId: "sa", name: "SA", tenantId: null, roles: ["SUPER_ADMIN" as const], branchIds: null, memberId: null, mustChangePassword: false };
    const t = await createTenant(sa, { slug: "sd-baru", name: "SD Baru", type: "SD", branchName: "Pusat", adminName: "Admin", adminUsername: "admin" });
    const s = await login({ tenant: "sd-baru", identifier: "admin", password: t.temporaryPassword }, ip);
    expect((await resolveSession(s.token))!.mustChangePassword).toBe(true);
  });
});

describe("akun", () => {
  it("login, sesi, ganti sandi, kunci akun, dan reset terverifikasi", async () => {
    const w = await makeWorld();
    const m = await w.member();
    const acc = await createMemberAccount(w.admin, m._id);
    const slug = w.tenant.slug;
    const s = await login({ tenant: slug, identifier: m.memberNumber, password: acc.temporaryPassword }, ip);
    const me = (await resolveSession(s.token))!;
    expect(me).toMatchObject({ memberId: m._id, roles: ["ANGGOTA"] });
    expect(JSON.stringify(await (await cols()).sessions.find().toArray())).not.toContain(s.token);
    await expect(changePassword(me, { currentPassword: "salah", newPassword: PASSWORD })).rejects.toMatchObject({ status: 400 });
    await changePassword(me, { currentPassword: acc.temporaryPassword, newPassword: PASSWORD });
    expect(await resolveSession(s.token)).toBeNull();
    const s2 = await login({ tenant: slug, identifier: m.memberNumber, password: PASSWORD }, ip);
    await memberAccountAction(w.admin, m._id, "lock");
    expect(await resolveSession(s2.token)).toBeNull();
    await expect(login({ tenant: slug, identifier: m.memberNumber, password: PASSWORD }, ip)).rejects.toMatchObject(code("AKUN_NONAKTIF"));
    await memberAccountAction(w.admin, m._id, "unlock");
    const { code: reset } = await issueResetCode(w.admin, me.userId);
    const body = { tenant: slug, identifier: m.memberNumber, newPassword: "Sandi-baru-98765" };
    await expect(resetPassword({ ...body, code: "salah" }, "1")).rejects.toMatchObject({ status: 401 });
    await resetPassword({ ...body, code: reset }, "1");
    await expect(resetPassword({ ...body, code: reset }, "1")).rejects.toMatchObject({ status: 401 }); // sekali pakai
    await login({ tenant: slug, identifier: m.memberNumber, password: body.newPassword }, ip);
  });
  it("membatasi percobaan login", async () => {
    const w = await makeWorld();
    const u = (await w.c.users.findOne({ _id: w.admin.userId }))!;
    const go = (password: string) => login({ tenant: w.tenant.slug, identifier: u.username, password }, { ip: "10.0.0.2" });
    for (let i = 0; i < 5; i++) await expect(go("salah")).rejects.toMatchObject({ status: 401 });
    await expect(go(PASSWORD)).rejects.toMatchObject({ status: 429 });
  });
});

it("ekspor CSV dicatat di audit dan menetralkan rumus", async () => {
  const w = await makeWorld();
  await w.policy({});
  const [m, b] = [await w.member(), await w.book(1, { title: '=HYPERLINK("x")' })];
  await checkout(w.admin, { memberId: m._id, codes: [b.copies[0].inventoryCode], draft: false });
  const f = await exportReport(w.admin, "populer", {});
  expect(f.body).toContain(`"'=HYPERLINK(""x"")"`);
  expect(await w.c.audit.countDocuments({ tenantId: w.tenant._id, action: "EKSPOR_LAPORAN" })).toBe(1);
});
