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
            setError('Terbitkan sertifikat di tab pertama atau unggah file sertifikat terlebih dahulu.');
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
            setError('Terbitkan sertifikat di tab pertama atau unggah file sertifikat terlebih dahulu.');
            return;
        }
        setError('');
        setBenchRows([]);
        for (const preset of ATTACK_PRESETS) {
            const ok = await runSingleTest(preset);
            if (!ok) break;
        }
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Konfigurasi Skenario Uji (5 kolom) */}
                <section className="lg:col-span-5 studio-card p-6 space-y-4">
                    <div className="border-b border-slate-100 pb-4">
                        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-teal-600">
                            Robustness Lab
                        </span>
                        <h2 className="text-xl font-bold text-slate-900 mt-1">
                            Simulator Serangan Citra
                        </h2>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Sumber Spesimen Uji
                        </label>
                        <input
                            type="file"
                            accept="image/png"
                            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-slate-200 file:bg-slate-50 file:text-slate-700 file:font-semibold file:cursor-pointer hover:file:bg-slate-100"
                        />
                        {!selectedFile && activeSpecimen && (
                            <p className="text-xs font-mono font-medium bg-teal-50 text-teal-800 border border-teal-200 rounded-lg px-2.5 py-1 mt-2 inline-block">
                                Aktif: {activeSpecimen.certificate.cert_id}
                            </p>
                        )}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Pilih Skenario Serangan
                        </label>
                        <select
                            value={selectedPreset.id}
                            onChange={(e) =>
                                setSelectedPreset(ATTACK_PRESETS.find((p) => p.id === e.target.value))
                            }
                            className="studio-input font-medium"
                        >
                            {ATTACK_PRESETS.map((preset) => (
                                <option key={preset.id} value={preset.id}>
                                    {preset.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {error && (
                        <div className="p-3 rounded-xl text-xs bg-rose-50 border border-rose-200 text-rose-700">
                            {error}
                        </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                        <button
                            onClick={() => runSingleTest(selectedPreset)}
                            disabled={loading}
                            className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-teal-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                            <Play className="w-3.5 h-3.5 text-teal-300" />
                            <span>Jalankan 1 Skenario</span>
                        </button>
                        <button
                            onClick={runFullBatch}
                            disabled={loading}
                            className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                            <FlaskConical className="w-3.5 h-3.5 text-teal-600" />
                            <span>Uji Semua (7 Skenario)</span>
                        </button>
                    </div>
                </section>

                {/* Pratinjau Visual Pasca-Serangan (7 kolom) */}
                <section className="lg:col-span-7 studio-card p-6">
                    <div className="border-b border-slate-100 pb-4 mb-4">
                        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-teal-600">
                            Visual Inspection
                        </span>
                        <h2 className="text-xl font-bold text-slate-900 mt-1">
                            Citra Setelah Gangguan
                        </h2>
                    </div>

                    {!latestAttackImg ? (
                        <div className="h-64 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 flex flex-col items-center justify-center text-xs text-slate-500 p-6 text-center">
                            <span className="px-3 py-1 rounded-full text-[11px] font-mono font-medium bg-white border border-slate-200 text-slate-500 mb-2">
                                Belum Ada Hasil
                            </span>
                            Jalankan simulasi serangan untuk melihat dampak visual dan ketahanan ekstraksi watermark.
                        </div>
                    ) : (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                            <img
                                src={`data:image/png;base64,${latestAttackImg}`}
                                alt="Citra Pasca Serangan"
                                className="w-full h-auto block rounded-lg"
                            />
                        </div>
                    )}
                </section>
            </div>

            {/* Tabel Hasil Pengujian Kuantitatif */}
            {benchRows.length > 0 && (
                <section className="studio-card p-6">
                    <div className="border-b border-slate-100 pb-3.5 mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 className="text-base font-bold text-slate-900">
                                Matriks Ketahanan (BER &amp; Ed25519)
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Data empiris uji ketahanan terhadap kompresi, noise, resizing, dan manipulasi visual.
                            </p>
                        </div>
                        <span className="font-mono text-xs font-medium bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full">
                            {benchRows.length} skenario
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                                    <th className="py-2.5 px-3">Skenario Pengujian</th>
                                    <th className="py-2.5 px-3 text-right">PSNR (dB)</th>
                                    <th className="py-2.5 px-3 text-right">SSIM</th>
                                    <th className="py-2.5 px-3 text-right">BER (%)</th>
                                    <th className="py-2.5 px-3 text-right">Bit Error</th>
                                    <th className="py-2.5 px-3">Status Ed25519</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {benchRows.map((row) => (
                                    <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                                        <td className="py-2.5 px-3 font-semibold text-slate-800">{row.scenario}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-700">
                                            {Number.isFinite(row.psnr) ? row.psnr : 'Inf'}
                                        </td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-700">{row.ssim}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right font-semibold text-slate-900">
                                            {row.ber}%
                                        </td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-500">
                                            {row.bitErrors}
                                        </td>
                                        <td className="py-2.5 px-3">
                                            {row.valid ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-[11px]">
                                                    <ShieldCheck className="w-3.5 h-3.5" /> Valid
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-semibold text-[11px]">
                                                    <ShieldX className="w-3.5 h-3.5" /> Ditolak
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
