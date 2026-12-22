"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main id="isi" className="mx-auto max-w-lg px-4 py-20"><h1 className="text-2xl font-bold">Halaman gagal dimuat</h1><p className="mt-2 text-soft">Server tidak dapat memproses permintaan ini. Coba lagi. Bila berulang, hubungi admin.</p><button className="btn btn-primary mt-6" onClick={reset}>Coba lagi</button></main>;
}
