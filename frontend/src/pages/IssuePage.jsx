import React, { useEffect, useState } from 'react';
import { Download, ArrowRight, CheckCircle2 } from 'lucide-react';
import { certApi } from '../services/api';

export default function IssuePage({ onIssued, onJumpToVerify, onJumpToBenchmark }) {
    const [form, setForm] = useState({
        cert_id: 'CERT/2026/KRIPTO-001',
        recipient: 'Muhammad Fathan Fuad',
        course: 'Keamanan Informasi & Kriptografi Terapan',
        issued_date: '10 Desember 2026',
    });
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [history, setHistory] = useState([]);
    const [error, setError] = useState('');

    const loadHistory = async () => {
        try {
            const data = await certApi.getHistory();
            setHistory(data.items || []);
        } catch {
            // Abaikan jika tabel masih kosong
        }
    };

    useEffect(() => {
        loadHistory();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const res = await certApi.issueCertificate(form);
            setResult(res);
            onIssued(res);
            await loadHistory();
        } catch (err) {
            setError(err.response?.data?.detail || 'Terjadi kesalahan saat menerbitkan sertifikat.');
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = () => {
        if (!result) return;
        const link = document.createElement('a');
        link.href = `data:image/png;base64,${result.image_base64}`;
        link.download = result.filename;
        link.click();
    };

    return (
        <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Kolom Kiri: Formulir Penerbitan (5 kolom) */}
                <section className="lg:col-span-5 bg-white border border-stone-300 p-6">
                    <div className="border-b border-stone-200 pb-4 mb-5">
                        <span className="text-xs font-mono uppercase tracking-wider text-stone-500">
                            Modul Penerbit (Issuer)
                        </span>
                        <h2 className="font-serif text-xl font-bold text-ink mt-1">
                            Parameter Sertifikat Baru
                        </h2>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                                Nomor Registrasi Sertifikat
                            </label>
                            <input
                                type="text"
                                required
                                value={form.cert_id}
                                onChange={(e) => setForm({ ...form, cert_id: e.target.value })}
                                className="w-full px-3 py-2 text-sm font-mono border border-stone-300 bg-paper focus:bg-white focus:border-navy focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                                Nama Lengkap Penerima
                            </label>
                            <input
                                type="text"
                                required
                                value={form.recipient}
                                onChange={(e) => setForm({ ...form, recipient: e.target.value })}
                                className="w-full px-3 py-2 text-sm border border-stone-300 bg-paper focus:bg-white focus:border-navy focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                                Judul Program / Kegiatan
                            </label>
                            <input
                                type="text"
                                required
                                value={form.course}
                                onChange={(e) => setForm({ ...form, course: e.target.value })}
                                className="w-full px-3 py-2 text-sm border border-stone-300 bg-paper focus:bg-white focus:border-navy focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                                Tanggal Terbit
                            </label>
                            <input
                                type="text"
                                required
                                value={form.issued_date}
                                onChange={(e) => setForm({ ...form, issued_date: e.target.value })}
                                className="w-full px-3 py-2 text-sm border border-stone-300 bg-paper focus:bg-white focus:border-navy focus:outline-none"
                            />
                        </div>

                        {error && (
                            <div className="p-3 text-xs bg-red-50 border border-red-300 text-red-800">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-2.5 px-4 bg-navy hover:bg-slate-800 text-white text-sm font-medium transition-colors disabled:opacity-50"
                        >
                            {loading ? 'Menandatangani & Menyisipkan Watermark...' : 'Terbitkan & Sisipkan Watermark DCT'}
                        </button>
                    </form>
                </section>

                {/* Kolom Kanan: Spesimen Hasil & Metrik Kuantitatif (7 kolom) */}
                <section className="lg:col-span-7 bg-white border border-stone-300 p-6">
                    <div className="border-b border-stone-200 pb-4 mb-5 flex items-center justify-between">
                        <div>
                            <span className="text-xs font-mono uppercase tracking-wider text-stone-500">
                                Spesimen Output & Telemetri
                            </span>
                            <h2 className="font-serif text-xl font-bold text-ink mt-1">
                                Sertifikat Terproteksi
                            </h2>
                        </div>

                        {result && (
                            <button
                                onClick={handleDownload}
                                className="px-3.5 py-2 text-xs font-medium bg-ink text-white hover:bg-stone-800 flex items-center gap-1.5"
                            >
                                <Download className="w-3.5 h-3.5" />
                                <span>Unduh PNG</span>
                            </button>
                        )}
                    </div>

                    {!result ? (
                        <div className="h-80 border border-dashed border-stone-300 bg-paper flex flex-col items-center justify-center text-center p-6">
                            <p className="font-serif text-lg text-stone-700">Belum Ada Spesimen Diterbitkan</p>
                            <p className="text-xs text-stone-500 max-w-md mt-1">
                                Isi formulir di sebelah kiri untuk membangkitkan tanda tangan digital Ed25519 dan menyisipkannya ke koefisien frekuensi 2D-DCT.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-5">
                            {/* Pratinjau Citra */}
                            <div className="border border-stone-300 bg-stone-100 p-2">
                                <img
                                    src={`data:image/png;base64,${result.image_base64}`}
                                    alt="Sertifikat Ber-watermark"
                                    className="w-full h-auto block"
                                />
                            </div>

                            {/* Grid Metrik Kuantitatif */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="border border-stone-200 bg-paper p-3">
                                    <div className="text-[11px] uppercase tracking-wider text-stone-500">PSNR (Kualitas)</div>
                                    <div className="font-mono text-lg font-semibold text-ink tabular-nums mt-0.5">
                                        {result.metrics.psnr_db} dB
                                    </div>
                                </div>
                                <div className="border border-stone-200 bg-paper p-3">
                                    <div className="text-[11px] uppercase tracking-wider text-stone-500">SSIM Index</div>
                                    <div className="font-mono text-lg font-semibold text-ink tabular-nums mt-0.5">
                                        {result.metrics.ssim}
                                    </div>
                                </div>
                                <div className="border border-stone-200 bg-paper p-3">
                                    <div className="text-[11px] uppercase tracking-wider text-stone-500">Kapasitas Blok</div>
                                    <div className="font-mono text-lg font-semibold text-ink tabular-nums mt-0.5">
                                        {result.watermark_stats.capacity_usage_percent}%
                                    </div>
                                </div>
                                <div className="border border-stone-200 bg-paper p-3">
                                    <div className="text-[11px] uppercase tracking-wider text-stone-500">Waktu Total</div>
                                    <div className="font-mono text-lg font-semibold text-ink tabular-nums mt-0.5">
                                        {result.metrics.total_time_ms} ms
                                    </div>
                                </div>
                            </div>

                            {/* Detail Kriptografi */}
                            <div className="border border-stone-200 bg-paper p-3.5 space-y-2 text-xs">
                                <div>
                                    <span className="font-semibold text-stone-600">SHA-256 Digest: </span>
                                    <span className="font-mono text-ink break-all">{result.cryptography.sha256_hex}</span>
                                </div>
                                <div>
                                    <span className="font-semibold text-stone-600">Ed25519 Signature (64B): </span>
                                    <span className="font-mono text-ink break-all">{result.cryptography.signature_b64}</span>
                                </div>
                            </div>

                            {/* Aksi Lanjutan */}
                            <div className="flex flex-wrap gap-3 pt-1">
                                <button
                                    onClick={onJumpToVerify}
                                    className="px-4 py-2 text-xs font-medium border border-navy text-navy hover:bg-navy hover:text-white flex items-center gap-1.5 transition-colors"
                                >
                                    <span>Uji di Verifikasi Publik</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    onClick={onJumpToBenchmark}
                                    className="px-4 py-2 text-xs font-medium border border-stone-300 text-stone-700 hover:bg-stone-100 flex items-center gap-1.5 transition-colors"
                                >
                                    <span>Simulasikan Serangan (Kompresi / Tamper)</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    )}
                </section>
            </div>

            {/* Tabel Log Penerbitan */}
            {history.length > 0 && (
                <section className="bg-white border border-stone-300 p-6">
                    <div className="flex items-center justify-between border-b border-stone-200 pb-3 mb-4">
                        <h3 className="font-serif text-lg font-bold text-ink">
                            Catatan Log Penerbitan (Untuk Rekapitulasi Bab IV)
                        </h3>
                        <span className="text-xs font-mono text-stone-500">{history.length} entri tersimpan</span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-stone-300 text-stone-500 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">ID Sertifikat</th>
                                    <th className="py-2.5 px-3">Penerima</th>
                                    <th className="py-2.5 px-3 text-right">PSNR (dB)</th>
                                    <th className="py-2.5 px-3 text-right">SSIM</th>
                                    <th className="py-2.5 px-3 text-right">Waktu (ms)</th>
                                    <th className="py-2.5 px-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-200">
                                {history.map((row) => (
                                    <tr key={row.id} className="hover:bg-paper">
                                        <td className="py-2.5 px-3 font-mono font-medium">{row.cert_id}</td>
                                        <td className="py-2.5 px-3">{row.recipient}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right">{row.psnr_db}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right">{row.ssim}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right">{row.exec_time_ms}</td>
                                        <td className="py-2.5 px-3 text-emerald-700 font-medium">
                                            <span className="inline-flex items-center gap-1">
                                                <CheckCircle2 className="w-3.5 h-3.5" /> Signed
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </div>
    );
}