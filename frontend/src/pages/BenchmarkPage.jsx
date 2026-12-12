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
            const ok = await runSingleTest(preset);
            if (!ok) break;
        }
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Konfigurasi Skenario Uji (5 kolom) */}
                <section className="lg:col-span-5 brutal-card p-6 space-y-4">
                    <div className="border-b-2 border-ink pb-4">
                        <span className="text-[11px] font-mono font-bold uppercase tracking-wider bg-ink text-white px-2 py-0.5">
                            ROBUSTNESS LAB
                        </span>
                        <h2 className="text-2xl font-bold tracking-tight text-ink mt-2">
                            Simulator <span className="font-serif italic font-normal text-cobalt">Serangan</span>
                        </h2>
                    </div>

                    <div>
                        <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-700 mb-1.5">
                            Sumber Spesimen Uji
                        </label>
                        <input
                            type="file"
                            accept="image/png"
                            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                            className="block w-full text-xs text-ink file:mr-3 file:py-2 file:px-3 file:border-2 file:border-ink file:bg-bone file:text-ink file:font-bold file:cursor-pointer hover:file:bg-acid"
                        />
                        {!selectedFile && activeSpecimen && (
                            <p className="text-xs font-mono font-bold bg-mint/30 border border-ink px-2 py-1 mt-2 inline-block">
                                AKTIF // {activeSpecimen.certificate.cert_id}
                            </p>
                        )}
                    </div>

                    <div>
                        <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-700 mb-1.5">
                            Pilih Skenario Serangan
                        </label>
                        <select
                            value={selectedPreset.id}
                            onChange={(e) =>
                                setSelectedPreset(ATTACK_PRESETS.find((p) => p.id === e.target.value))
                            }
                            className="brutal-input font-medium"
                        >
                            {ATTACK_PRESETS.map((preset) => (
                                <option key={preset.id} value={preset.id}>
                                    {preset.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {error && (
                        <div className="p-3 text-xs font-mono bg-coral text-white border-2 border-ink">
                            {error}
                        </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                        <button
                            onClick={() => runSingleTest(selectedPreset)}
                            disabled={loading}
                            className="brutal-btn flex-1 py-2.5 px-4 bg-ink hover:bg-cobalt text-white text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                            <Play className="w-3.5 h-3.5 text-acid" />
                            <span>Jalankan 1 Skenario</span>
                        </button>
                        <button
                            onClick={runFullBatch}
                            disabled={loading}
                            className="brutal-btn flex-1 py-2.5 px-4 bg-acid hover:bg-mint text-ink text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                            <FlaskConical className="w-3.5 h-3.5" />
                            <span>Uji Semua (7 Skenario)</span>
                        </button>
                    </div>
                </section>

                {/* Pratinjau Visual Pasca-Serangan (7 kolom) */}
                <section className="lg:col-span-7 brutal-card p-6">
                    <div className="border-b-2 border-ink pb-4 mb-4">
                        <span className="text-[11px] font-mono font-bold uppercase tracking-wider bg-acid text-ink border border-ink px-2 py-0.5">
                            VISUAL INSPECTION
                        </span>
                        <h2 className="text-2xl font-bold tracking-tight text-ink mt-2">
                            Citra Setelah <span className="font-serif italic font-normal text-cobalt">Gangguan</span>
                        </h2>
                    </div>

                    {!latestAttackImg ? (
                        <div className="h-64 border-2 border-dashed border-ink bg-bone flex flex-col items-center justify-center text-xs text-stone-600 p-6 text-center">
                            <span className="font-mono font-bold uppercase px-2 py-0.5 bg-white border border-ink mb-2">
                                NO DATA YET
                            </span>
                            Jalankan simulasi serangan untuk melihat dampak visual dan ketahanan ekstraksi watermark.
                        </div>
                    ) : (
                        <div className="border-2 border-ink bg-bone p-2.5 shadow-brutal-sm">
                            <img
                                src={`data:image/png;base64,${latestAttackImg}`}
                                alt="Citra Pasca Serangan"
                                className="w-full h-auto block border border-ink"
                            />
                        </div>
                    )}
                </section>
            </div>

            {/* Tabel Hasil Pengujian Kuantitatif */}
            {benchRows.length > 0 && (
                <section className="brutal-card p-6">
                    <div className="border-b-2 border-ink pb-3 mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 className="text-xl font-bold tracking-tight text-ink">
                                Matriks Ketahanan <span className="font-serif italic font-normal text-cobalt">(BER &amp; Ed25519)</span>
                            </h3>
                            <p className="text-xs text-stone-600 mt-0.5">
                                Data empiris uji ketahanan terhadap kompresi, noise, resizing, dan manipulasi visual.
                            </p>
                        </div>
                        <span className="font-mono text-xs font-bold bg-acid border border-ink px-2 py-0.5">
                            {benchRows.length} SKENARIO
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b-2 border-ink bg-bone font-mono text-[11px] uppercase tracking-wider text-ink">
                                    <th className="py-2.5 px-3">Skenario Pengujian</th>
                                    <th className="py-2.5 px-3 text-right">PSNR (dB)</th>
                                    <th className="py-2.5 px-3 text-right">SSIM</th>
                                    <th className="py-2.5 px-3 text-right">BER (%)</th>
                                    <th className="py-2.5 px-3 text-right">Bit Error</th>
                                    <th className="py-2.5 px-3">Status Ed25519</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-300">
                                {benchRows.map((row) => (
                                    <tr key={row.id} className="hover:bg-acid/20 transition-colors">
                                        <td className="py-2.5 px-3 font-bold text-ink">{row.scenario}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                                            {Number.isFinite(row.psnr) ? row.psnr : 'Inf'}
                                        </td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right">{row.ssim}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right font-bold">
                                            {row.ber}%
                                        </td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-stone-600">
                                            {row.bitErrors}
                                        </td>
                                        <td className="py-2.5 px-3">
                                            {row.valid ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-mint/40 border border-ink font-mono font-bold text-[11px]">
                                                    <ShieldCheck className="w-3.5 h-3.5" /> VALID
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-coral text-white border border-ink font-mono font-bold text-[11px]">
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
