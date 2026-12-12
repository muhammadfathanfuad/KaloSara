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
            <section className="lg:col-span-5 studio-card p-6 space-y-5">
                <div className="border-b border-slate-100 pb-4">
                    <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-teal-600">
                        Blind Extraction
                    </span>
                    <h2 className="text-xl font-bold text-slate-900 mt-1">
                        Audit Sertifikat
                    </h2>
                </div>

                <label className="block rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-teal-50/40 hover:border-teal-400 p-8 text-center cursor-pointer transition-colors">
                    <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center">
                        <Upload className="w-5 h-5 text-teal-600" />
                    </div>
                    <span className="block text-sm font-semibold text-slate-800">
                        Pilih File Sertifikat (PNG / JPG)
                    </span>
                    <span className="block text-xs text-slate-500 mt-1">
                        Ekstraksi koefisien 2D-DCT secara blind tanpa file pembanding
                    </span>
                    <input type="file" accept="image/png,image/jpeg" onChange={handleFileChange} className="hidden" />
                </label>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Public Key Ed25519 Penerbit (Opsional)
                    </label>
                    <input
                        type="text"
                        placeholder="Kosongkan untuk memakai Public Key server"
                        value={publicKeyB64}
                        onChange={(e) => setPublicKeyB64(e.target.value)}
                        className="studio-input font-mono text-xs"
                    />
                </div>

                {activeSpecimen && (
                    <div className="pt-3 border-t border-slate-100">
                        <button
                            onClick={handleUseLatestSpecimen}
                            className="w-full py-2.5 px-3 rounded-xl text-xs font-semibold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 flex items-center justify-center gap-2 transition-colors"
                        >
                            <FileCheck2 className="w-4 h-4" />
                            <span>Uji Spesimen Terakhir ({activeSpecimen.certificate.cert_id})</span>
                        </button>
                    </div>
                )}

                {previewUrl && (
                    <div className="rounded-xl border border-slate-200 p-2 bg-slate-50">
                        <img src={previewUrl} alt="Pratinjau Verifikasi" className="w-full h-auto block rounded-lg" />
                    </div>
                )}
            </section>

            {/* Panel Hasil Audit Kriptografi (7 kolom) */}
            <section className="lg:col-span-7 studio-card p-6">
                <div className="border-b border-slate-100 pb-4 mb-5">
                    <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-teal-600">
                        Cryptographic Audit
                    </span>
                    <h2 className="text-xl font-bold text-slate-900 mt-1">
                        Hasil Verifikasi Ed25519
                    </h2>
                </div>

                {loading && (
                    <div className="p-10 rounded-xl border border-slate-200 bg-slate-50 text-center text-sm font-medium text-slate-600">
                        Mengekstrak bit domain frekuensi &amp; memverifikasi signature Ed25519...
                    </div>
                )}

                {!loading && !verifyResult && (
                    <div className="p-12 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 text-center">
                        <span className="px-3 py-1 rounded-full text-[11px] font-mono font-medium bg-white border border-slate-200 text-slate-500">
                            Menunggu Berkas
                        </span>
                        <p className="text-xs text-slate-500 mt-3">
                            Unggah berkas sertifikat di sebelah kiri untuk memulai proses audit integritas.
                        </p>
                    </div>
                )}

                {!loading && verifyResult && (
                    <div className="space-y-5">
                        {/* Banner Status */}
                        <div
                            className={`p-4 rounded-xl border flex items-start gap-3.5 ${verifyResult.is_valid
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                                    : 'bg-rose-50 border-rose-200 text-rose-950'
                                }`}
                        >
                            {verifyResult.is_valid ? (
                                <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                                <ShieldAlert className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                            )}
                            <div>
                                <div className="text-base font-bold">
                                    {verifyResult.is_valid ? 'Dokumen Asli & Terverifikasi' : 'Verifikasi Gagal / Dokumen Tidak Sah'}
                                </div>
                                <p className="text-xs mt-1 leading-relaxed opacity-90">{verifyResult.reason}</p>
                            </div>
                        </div>

                        {/* Metadata Hasil Ekstraksi DCT */}
                        {verifyResult.extracted_data && (
                            <div className="rounded-xl border border-slate-200 overflow-hidden divide-y divide-slate-100 text-sm">
                                <div className="px-4 py-2.5 bg-slate-50 text-xs font-semibold text-slate-600">
                                    Payload Terdekode dari Watermark 2D-DCT
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2 bg-white">
                                    <span className="text-slate-500 text-xs">No. Sertifikat</span>
                                    <span className="col-span-2 font-mono font-semibold text-slate-900">{verifyResult.extracted_data.cert_id}</span>
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2 bg-white">
                                    <span className="text-slate-500 text-xs">Penerima</span>
                                    <span className="col-span-2 font-semibold text-slate-900">{verifyResult.extracted_data.recipient}</span>
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2 bg-white">
                                    <span className="text-slate-500 text-xs">Program</span>
                                    <span className="col-span-2 text-slate-700">{verifyResult.extracted_data.course}</span>
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2 bg-white">
                                    <span className="text-slate-500 text-xs">Tanggal Terbit</span>
                                    <span className="col-span-2 text-slate-700">{verifyResult.extracted_data.issued_date}</span>
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2 bg-slate-50/50">
                                    <span className="text-slate-500 text-xs">Waktu Audit</span>
                                    <span className="col-span-2 font-mono font-semibold tabular-nums text-slate-900">{verifyResult.verify_time_ms} ms</span>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </section>
        </div>
    );
}
