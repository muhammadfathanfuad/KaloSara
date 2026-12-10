import React, { useEffect, useState } from 'react';
import { Upload, ShieldCheck, ShieldAlert, FileCheck2 } from 'lucide-react';
import { certApi, base64PngToFile } from '../services/api';

export default function VerifyPage({ activeSpecimen }) {
    const [previewUrl, setPreviewUrl] = useState(null);
    const [loading, setLoading] = useState(false);
    const [verifyResult, setVerifyResult] = useState(null);

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    const runVerification = async (file) => {
        setLoading(true);
        setVerifyResult(null);
        setPreviewUrl(URL.createObjectURL(file));
        try {
            const res = await certApi.verifyCertificate(file);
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
        const file = base64PngToFile(activeSpecimen.image_base64, activeSpecimen.filename);
        runVerification(file);
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Panel Unggah Spesimen (5 kolom) */}
            <section className="lg:col-span-5 bg-white border border-stone-300 p-6 space-y-5">
                <div className="border-b border-stone-200 pb-4">
                    <span className="text-xs font-mono uppercase tracking-wider text-stone-500">
                        Blind Extraction & Ed25519 Verify
                    </span>
                    <h2 className="font-serif text-xl font-bold text-ink mt-1">
                        Unggah Berkas Sertifikat
                    </h2>
                </div>

                <label className="block border border-dashed border-stone-400 bg-paper hover:bg-stone-100 p-8 text-center cursor-pointer transition-colors">
                    <Upload className="w-7 h-7 text-navy mx-auto mb-2" />
                    <span className="block text-sm font-medium text-ink">
                        Pilih file gambar sertifikat (PNG / JPG)
                    </span>
                    <span className="block text-xs text-stone-500 mt-1">
                        Sistem akan mengekstrak koefisien 2D-DCT secara blind tanpa file pembanding
                    </span>
                    <input type="file" accept="image/png,image/jpeg" onChange={handleFileChange} className="hidden" />
                </label>

                {activeSpecimen && (
                    <div className="pt-2 border-t border-stone-200">
                        <button
                            onClick={handleUseLatestSpecimen}
                            className="w-full py-2.5 px-3 text-xs font-medium border border-navy text-navy hover:bg-navy hover:text-white flex items-center justify-center gap-2 transition-colors"
                        >
                            <FileCheck2 className="w-4 h-4" />
                            <span>Verifikasi Spesimen Terakhir ({activeSpecimen.certificate.cert_id})</span>
                        </button>
                    </div>
                )}

                {previewUrl && (
                    <div className="border border-stone-300 p-2 bg-stone-100">
                        <img src={previewUrl} alt="Pratinjau Verifikasi" className="w-full h-auto block" />
                    </div>
                )}
            </section>

            {/* Panel Hasil Audit Kriptografi (7 kolom) */}
            <section className="lg:col-span-7 bg-white border border-stone-300 p-6">
                <div className="border-b border-stone-200 pb-4 mb-5">
                    <span className="text-xs font-mono uppercase tracking-wider text-stone-500">
                        Laporan Audit Integritas
                    </span>
                    <h2 className="font-serif text-xl font-bold text-ink mt-1">
                        Hasil Verifikasi Tanda Tangan Digital
                    </h2>
                </div>

                {loading && (
                    <div className="p-10 text-center text-sm font-mono text-stone-600">
                        Mengekstrak bit domain frekuensi & memverifikasi signature Ed25519...
                    </div>
                )}

                {!loading && !verifyResult && (
                    <div className="p-10 border border-dashed border-stone-300 bg-paper text-center text-xs text-stone-500">
                        Menunggu berkas sertifikat untuk diaudit.
                    </div>
                )}

                {!loading && verifyResult && (
                    <div className="space-y-5">
                        {/* Banner Status Tegas */}
                        <div
                            className={`p-4 border flex items-start gap-3.5 ${verifyResult.is_valid
                                    ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                                    : 'bg-red-50 border-red-600 text-red-950'
                                }`}
                        >
                            {verifyResult.is_valid ? (
                                <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                            ) : (
                                <ShieldAlert className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
                            )}
                            <div>
                                <div className="font-serif text-lg font-bold">
                                    {verifyResult.is_valid ? 'DOKUMEN ASLI & TERVERIFIKASI' : 'VERIFIKASI GAGAL / DOKUMEN TIDAK SAH'}
                                </div>
                                <p className="text-xs mt-1 leading-relaxed">{verifyResult.reason}</p>
                            </div>
                        </div>

                        {/* Metadata Hasil Ekstraksi DCT */}
                        {verifyResult.extracted_data && (
                            <div className="border border-stone-300 divide-y divide-stone-200 text-sm">
                                <div className="px-4 py-2.5 bg-paper text-xs font-semibold uppercase tracking-wider text-stone-600">
                                    Payload Terdekode dari Watermark 2D-DCT
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2">
                                    <span className="text-stone-500 text-xs">Nomor Sertifikat</span>
                                    <span className="col-span-2 font-mono font-medium">{verifyResult.extracted_data.cert_id}</span>
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2">
                                    <span className="text-stone-500 text-xs">Nama Penerima</span>
                                    <span className="col-span-2 font-semibold">{verifyResult.extracted_data.recipient}</span>
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2">
                                    <span className="text-stone-500 text-xs">Program</span>
                                    <span className="col-span-2">{verifyResult.extracted_data.course}</span>
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2">
                                    <span className="text-stone-500 text-xs">Tanggal Terbit</span>
                                    <span className="col-span-2">{verifyResult.extracted_data.issued_date}</span>
                                </div>
                                <div className="px-4 py-3 grid grid-cols-3 gap-2">
                                    <span className="text-stone-500 text-xs">Waktu Audit</span>
                                    <span className="col-span-2 font-mono tabular-nums">{verifyResult.verify_time_ms} ms</span>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </section>
        </div>
    );
}