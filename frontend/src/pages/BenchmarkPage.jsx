import React, { useState } from 'react';
import { FlaskConical, Play, ShieldCheck, ShieldX } from 'lucide-react';
import { certApi, base64PngToFile } from '../services/api';

const ATTACK_PRESETS = [
    { id: 'none', label: 'Tanpa Serangan (Baseline)', type: 'none', param: 0 },
    { id: 'jpeg_90', label: 'Kompresi JPEG (Quality 90%)', type: 'jpeg', param: 90 },
    { id: 'jpeg_75', label: 'Kompresi JPEG (Quality 75%)', type: 'jpeg', param: 75 },
    { id: 'jpeg_50', label: 'Kompresi JPEG (Quality 50%)', type: 'jpeg', param: 50 },
    { id: 'noise_3', label: 'Gaussian Noise (sigma = 3.0)', type: 'gaussian_noise', param: 3.0 },
    { id: 'resize_75', label: 'Resizing (75% -> 100%)', type: 'resize', param: 0.75 },
    { id: 'tamper', label: 'Pemalsuan Visual (Timpa Nama)', type: 'tamper_visual', param: 0 },
];

export default function BenchmarkPage({ activeSpecimen }) {
    const [selectedFile, setSelectedFile] = useState(null);
    const [selectedPreset, setSelectedPreset] = useState(ATTACK_PRESETS[1]);
    const [loading, setLoading] = useState(false);
    const [benchRows, setBenchRows] = useState([]);
    const [latestAttackImg, setLatestAttackImg] = useState(null);
    const [error, setError] = useState('');

    const getTargetFile = () => {
        if (selectedFile) return selectedFile;
        if (activeSpecimen) {
            return base64PngToFile(activeSpecimen.image_base64, activeSpecimen.filename);
        }
        return null;
    };

    const runSingleTest = async (preset) => {
        const targetFile = getTargetFile();
        if (!targetFile) {
            setError('Terbitkan sertifikat di Tab 01 atau unggah file sertifikat terlebih dahulu.');
            return false;
        }

        setLoading(true);
        setError('');
        try {
            const res = await certApi.simulateAttack(targetFile, preset.type, preset.param);
            setLatestAttackImg(res.attacked_image_base64);
            setBenchRows((prev) => [
                ...prev,
                {
                    id: `${preset.id}-${Date.now()}`,
                    scenario: res.attack_label,
                    psnr: res.visual_degradation.psnr_db,
                    ssim: res.visual_degradation.ssim,
                    ber: res.ber_metrics.ber_percent,
                    bitErrors: `${res.ber_metrics.bit_errors}/${res.ber_metrics.total_bits}`,
                    valid: res.verification_after_attack.is_valid,
                    reason: res.verification_after_attack.reason,
                },
            ]);
            return true;
        } catch (err) {
            setError(
                err.response?.data?.detail || `Gagal menjalankan simulasi (${preset.label}).`
            );
            return false;
        } finally {
            setLoading(false);
        }
    };

    const runFullBatch = async () => {
        const targetFile = getTargetFile();
        if (!targetFile) {
            setError('Terbitkan sertifikat di Tab 01 atau unggah file sertifikat terlebih dahulu.');
            return;
        }
        setError('');
        setBenchRows([]);
        for (const preset of ATTACK_PRESETS) {
            // Eksekusi berurutan agar tabel tersusun rapi sesuai urutan skenario
            const ok = await runSingleTest(preset);
            if (!ok) break;
        }
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Konfigurasi Skenario Uji (5 kolom) */}
                <section className="lg:col-span-5 bg-white border border-stone-300 p-6 space-y-4">
                    <div className="border-b border-stone-200 pb-4">
                        <span className="text-xs font-mono uppercase tracking-wider text-stone-500">
                            Eksperimen Robustness & Tamper
                        </span>
                        <h2 className="font-serif text-xl font-bold text-ink mt-1">
                            Simulator Serangan Citra
                        </h2>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                            Sumber Spesimen Uji
                        </label>
                        <input
                            type="file"
                            accept="image/png"
                            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                            className="block w-full text-xs text-stone-600 file:mr-3 file:py-2 file:px-3 file:border file:border-stone-300 file:bg-paper file:text-ink file:font-medium"
                        />
                        {!selectedFile && activeSpecimen && (
                            <p className="text-xs text-emerald-800 mt-1.5 font-mono">
                                Aktif: Spesimen {activeSpecimen.certificate.cert_id}
                            </p>
                        )}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                            Pilih Skenario Serangan
                        </label>
                        <select
                            value={selectedPreset.id}
                            onChange={(e) =>
                                setSelectedPreset(ATTACK_PRESETS.find((p) => p.id === e.target.value))
                            }
                            className="w-full px-3 py-2 text-sm border border-stone-300 bg-paper focus:bg-white focus:border-navy focus:outline-none"
                        >
                            {ATTACK_PRESETS.map((preset) => (
                                <option key={preset.id} value={preset.id}>
                                    {preset.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {error && (
                        <div className="p-3 text-xs bg-red-50 border border-red-300 text-red-800">
                            {error}
                        </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                        <button
                            onClick={() => runSingleTest(selectedPreset)}
                            disabled={loading}
                            className="flex-1 py-2.5 px-4 bg-navy hover:bg-slate-800 text-white text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                            <Play className="w-3.5 h-3.5" />
                            <span>Jalankan 1 Skenario</span>
                        </button>
                        <button
                            onClick={runFullBatch}
                            disabled={loading}
                            className="flex-1 py-2.5 px-4 border border-ink text-ink hover:bg-ink hover:text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                            <FlaskConical className="w-3.5 h-3.5" />
                            <span>Uji Semua (7 Skenario)</span>
                        </button>
                    </div>
                </section>

                {/* Pratinjau Visual Pasca-Serangan (7 kolom) */}
                <section className="lg:col-span-7 bg-white border border-stone-300 p-6">
                    <div className="border-b border-stone-200 pb-4 mb-4">
                        <span className="text-xs font-mono uppercase tracking-wider text-stone-500">
                            Inspeksi Visual Spesimen
                        </span>
                        <h2 className="font-serif text-xl font-bold text-ink mt-1">
                            Citra Setelah Diberi Gangguan
                        </h2>
                    </div>

                    {!latestAttackImg ? (
                        <div className="h-64 border border-dashed border-stone-300 bg-paper flex items-center justify-center text-xs text-stone-500 p-6 text-center">
                            Jalankan simulasi serangan untuk melihat dampak visual maupun efek pemalsuan teks terhadap ekstraksi watermark.
                        </div>
                    ) : (
                        <div className="border border-stone-300 bg-stone-100 p-2">
                            <img
                                src={`data:image/png;base64,${latestAttackImg}`}
                                alt="Citra Pasca Serangan"
                                className="w-full h-auto block"
                            />
                        </div>
                    )}
                </section>
            </div>

            {/* Tabel Hasil Pengujian Kuantitatif */}
            {benchRows.length > 0 && (
                <section className="bg-white border border-stone-300 p-6">
                    <div className="border-b border-stone-200 pb-3 mb-4 flex items-center justify-between">
                        <div>
                            <h3 className="font-serif text-lg font-bold text-ink">
                                Tabel Matriks Pengujian Ketahanan (BER & Ed25519 Verification)
                            </h3>
                            <p className="text-xs text-stone-500 mt-0.5">
                                Siap disalin sebagai data empiris Bab IV (Implementasi & Pengujian).
                            </p>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-stone-300 text-stone-500 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">Skenario Pengujian</th>
                                    <th className="py-2.5 px-3 text-right">PSNR (dB)</th>
                                    <th className="py-2.5 px-3 text-right">SSIM</th>
                                    <th className="py-2.5 px-3 text-right">BER (%)</th>
                                    <th className="py-2.5 px-3 text-right">Bit Error</th>
                                    <th className="py-2.5 px-3">Status Ed25519</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-200">
                                {benchRows.map((row) => (
                                    <tr key={row.id} className="hover:bg-paper">
                                        <td className="py-2.5 px-3 font-medium text-ink">{row.scenario}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                                            {Number.isFinite(row.psnr) ? row.psnr : 'Inf'}
                                        </td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right">{row.ssim}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right font-semibold">
                                            {row.ber}%
                                        </td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-stone-600">
                                            {row.bitErrors}
                                        </td>
                                        <td className="py-2.5 px-3">
                                            {row.valid ? (
                                                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                                    <ShieldCheck className="w-3.5 h-3.5" /> VALID
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                                                    <ShieldX className="w-3.5 h-3.5" /> DITOLAK
                                                </span>
                                            )}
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