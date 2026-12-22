import { api } from "@/lib/http";
import { returnCopy } from "@/lib/services/circulation";
import { returnSchema } from "@/lib/services/schemas";

/** Pengembalian cepat lewat pindai barcode tanpa mengetahui nomor transaksi. */
export const POST = api("tenant", returnSchema, ({ actor, body }) => returnCopy(actor, body));
