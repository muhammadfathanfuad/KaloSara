import React, { useEffect, useState } from 'react';
import { Upload, ShieldCheck, ShieldAlert, FileCheck2 } from 'lucide-react';
import { certApi, base64PngToFile } from '../services/api';

export default function VerifyPage({ activeSpecimen }) {
    const [previewUrl, setPreviewUrl] = useState(null);
    const [publicKeyB64, setPublicKeyB64] = useState('');
    const [loading, setLoading] = useState(false);
    const [verifyResult, setVerifyResult] = useState(null);

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const runVerification = async (file, overridePubKey = null) => {
        setLoading(true);
        setVerifyResult(null);
        setPreviewUrl(URL.createObjectURL(file));
        const keyToUse = overridePubKey !== null ? overridePubKey : publicKeyB64;
        try {
            const res = await certApi.verifyCertificate(file, keyToUse);
            setVerifyResult(res);
        } catch (err) {
            setVerifyResult({
                is_valid: false,
                reason: err.response?.data?.detail || 'Gagal memproses berkas gambar.',
                extracted_data: null,
            });
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) runVerification(file);
    };

    const handleUseLatestSpecimen = () => {
        if (!activeSpecimen) return;
        const specPubKey = activeSpecimen.cryptography?.public_key_b64 || '';
        setPublicKeyB64(specPubKey);
        const file = base64PngToFile(activeSpecimen.image_base64, activeSpecimen.filename);
        runVerification(file, specPubKey);
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Panel Unggah Spesimen (5 kolom) */}
            <section className="lg:col-span-5 brutal-card p-6 space-y-5">
                <div className="border-b-2 border-ink pb-4">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider bg-ink text-white px-2 py-0.5">
                        BLIND EXTRACTION
                    </span>
                    <h2 className="text-2xl font-bold tracking-tight text-ink mt-2">
                        Audit <span className="font-serif italic font-normal text-cobalt">Sertifikat</span>
                    </h2>
                </div>

                <label className="block border-2 border-dashed border-ink bg-bone hover:bg-acid/40 p-8 text-center cursor-pointer transition-colors">
                    <div className="w-12 h-12 mx-auto mb-3 bg-white border-2 border-ink shadow-brutal-sm flex items-center justify-center">
                        <Upload className="w-6 h-6 text-ink" />
                    </div>
                    <span className="block text-sm font-bold text-ink">
                        Pilih File Sertifikat (PNG / JPG)
                    </span>
                    <span className="block text-xs text-stone-600 mt-1">
                        Ekstraksi koefisien 2D-DCT secara blind tanpa file pembanding
                    </span>
                    <input type="file" accept="image/png,image/jpeg" onChange={handleFileChange} className="hidden" />
                </label>

                <div>
                    <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-700 mb-1.5">
                        Public Key Ed25519 Penerbit (Opsional)
                    </label>
                    <input
                        type="text"
                        placeholder="Kosongkan untuk memakai Public Key server"
                        value={publicKeyB64}
                        onChange={(e) => setPublicKeyB64(e.target.value)}
                        className="brutal-input font-mono text-xs"
                    />
                </div>

                {activeSpecimen && (
                    <div className="pt-3 border-t-2 border-ink">
                        <button
                            onClick={handleUseLatestSpecimen}
                            className="brutal-btn w-full py-2.5 px-3 text-xs font-bold bg-acid hover:bg-mint text-ink flex items-center justify-center gap-2"
                        >
                            <FileCheck2 className="w-4 h-4" />
                            <span>Uji Spesimen Terakhir ({activeSpecimen.certificate.cert_id})</span>
                        </button>
                    </div>
                )}

                {previewUrl && (
                    <div className="border-2 border-ink p-2 bg-bone">
                        <img src={previewUrl} alt="Pratinjau Verifikasi" className="w-full h-auto block border border-ink" />
                    </div>
                )}
            </section>

            {/* Panel Hasil Audit Kriptografi (7 kolom) */}
            <section className="lg:col-span-7 brutal-card p-6">
                <div className="border-b-2 border-ink pb-4 mb-5">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider bg-acid text-ink border border-ink px-2 py-0.5">
                        CRYPTOGRAPHIC AUDIT
                    </span>
                    <h2 className="text-2xl font-bold tracking-tight text-ink mt-2">
                        Hasil Verifikasi <span className="font-serif italic font-normal text-cobalt">Ed25519</span>
                    </h2>
                </div>

                {loading && (
                    <div className="p-10 border-2 border-ink bg-bone text-center text-sm font-mono font-bold text-ink">
                        Mengekstrak bit domain frekuensi &amp; memverifikasi signature Ed25519...
                    </div>
                )}

                {!loading && !verifyResult && (
                    <div className="p-12 border-2 border-dashed border-ink bg-bone text-center">
                        <span className="font-mono text-xs font-bold uppercase px-2.5 py-1 bg-white border-2 border-ink">
                            STANDBY
                        </span>
                        <p className="text-xs text-stone-600 mt-3">
                            Unggah berkas sertifikat di sebelah kiri untuk memulai proses audit integritas.
                        </p>
                    </div>
                )}

                {!loading && verifyResult && (
                    <div className="space-y-5">
                        {/* Banner Status Tegas */}
                        <div
                            className={`p-4 border-2 border-ink shadow-brutal-sm flex items-start gap-3.5 ${verifyResult.is_valid
                                    ? 'bg-mint text-ink'
                                    : 'bg-coral text-white'
                                }`}
                        >
                            {verifyResult.is_valid ? (
                                <ShieldCheck className="w-7 h-7 shrink-0 mt-0.5" />
                            ) : (
                                <ShieldAlert className="w-7 h-7 shrink-0 mt-0.5" />
                            )}
                            <div>
                                <div className="font-mono text-xs font-bold uppercase tracking-wider opacity-80">
                                    {verifyResult.is_valid ? 'STATUS // VALID' : 'STATUS // REJECTED'}
                                </div>
                                <div className="text-lg font-bold leading-tight mt-0.5">
                                    {verifyResult.is_valid ? 'DOKUMEN ASLI & TERVERIFIKASI' : 'VERIFIKASI GAGAL / DOKUMEN TIDAK SAH'}
                                </div>
                                <p className="text-xs mt-1.5 font-medium leading-relaxed">{verifyResult.reason}</p>
                            </div>
                        </div>

                        {/* Metadata Hasil Ekstraksi DCT */}
                        {verifyResult.extracted_data && (
                            <div className="border-2 border-ink divide-y-2 divide-ink text-sm">
                                <div className="px-4 py-2.5 bg-acid text-xs font-mono font-bold uppercase tracking-wider text-ink">
                                    Payload Terdekode dari Watermark 2D-DCT
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2 bg-white">
                                    <span className="font-mono text-stone-600 text-xs uppercase">No. Sertifikat</span>
                                    <span className="col-span-2 font-mono font-bold">{verifyResult.extracted_data.cert_id}</span>
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2 bg-bone">
                                    <span className="font-mono text-stone-600 text-xs uppercase">Penerima</span>
                                    <span className="col-span-2 font-bold">{verifyResult.extracted_data.recipient}</span>
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2 bg-white">
                                    <span className="font-mono text-stone-600 text-xs uppercase">Program</span>
                                    <span className="col-span-2 font-medium">{verifyResult.extracted_data.course}</span>
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2 bg-bone">
                                    <span className="font-mono text-stone-600 text-xs uppercase">Tanggal Terbit</span>
                                    <span className="col-span-2 font-medium">{verifyResult.extracted_data.issued_date}</span>
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2 bg-white">
                                    <span className="font-mono text-stone-600 text-xs uppercase">Waktu Audit</span>
                                    <span className="col-span-2 font-mono font-bold tabular-nums">{verifyResult.verify_time_ms} ms</span>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </section>
        </div>
    );
}
