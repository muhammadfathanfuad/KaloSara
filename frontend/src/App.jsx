import React, { useEffect, useState } from 'react';
import { ShieldCheck, FileSignature, FlaskConical, KeyRound, RefreshCw, Copy, Check, Lock, X, Shield } from 'lucide-react';
import { certApi } from './services/api';
import IssuePage from './pages/IssuePage';
import VerifyPage from './pages/VerifyPage';
import BenchmarkPage from './pages/BenchmarkPage';

export default function App() {
    const [activeTab, setActiveTab] = useState('issue');
    const [keyInfo, setKeyInfo] = useState(null);
    const [rotating, setRotating] = useState(false);
    const [keyError, setKeyError] = useState('');
    const [rotateModalOpen, setRotateModalOpen] = useState(false);
    const [rotatePassword, setRotatePassword] = useState('');
    const [rotateModalError, setRotateModalError] = useState('');
    const [copiedPub, setCopiedPub] = useState(false);
    const [activeSpecimen, setActiveSpecimen] = useState(null);
    const [isScrolled, setIsScrolled] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 140);
        };
        handleScroll();
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const loadKeyInfo = async () => {
        try {
            const data = await certApi.getKeys();
            setKeyInfo(data);
        } catch (err) {
            console.error('Gagal memuat informasi kunci:', err);
        }
    };

    useEffect(() => {
        loadKeyInfo();
    }, []);

    const openRotateModal = () => {
        setRotatePassword('');
        setRotateModalError('');
        setRotateModalOpen(true);
    };

    const closeRotateModal = () => {
        if (rotating) return;
        setRotateModalOpen(false);
        setRotatePassword('');
        setRotateModalError('');
    };

    const handleConfirmRotateKey = async (e) => {
        e.preventDefault();
        if (!rotatePassword) {
            setRotateModalError('Masukkan sandi terlebih dahulu.');
            return;
        }
        setRotating(true);
        setRotateModalError('');
        setKeyError('');
        try {
            await certApi.rotateKeys(rotatePassword);
            await loadKeyInfo();
            setRotateModalOpen(false);
            setRotatePassword('');
        } catch (err) {
            setRotateModalError(
                err.response?.data?.detail || 'Gagal merotasi pasangan kunci Ed25519.'
            );
        } finally {
            setRotating(false);
        }
    };

    const handleCopyServerKey = async () => {
        if (!keyInfo?.public_key_b64) return;
        try {
            await navigator.clipboard.writeText(keyInfo.public_key_b64);
            setCopiedPub(true);
            setTimeout(() => setCopiedPub(false), 1800);
        } catch {
            // Abaikan jika clipboard dibatasi
        }
    };

    const tabs = [
        { id: 'issue', label: 'Terbitkan Sertifikat', icon: FileSignature },
        { id: 'verify', label: 'Verifikasi Publik', icon: ShieldCheck },
        { id: 'benchmark', label: 'Lab Pengujian', icon: FlaskConical },
    ];

    return (
        <div className="min-h-screen flex flex-col">
            {/* Topbar Ringkas Fixed (Hanya Muncul Saat Di-scroll, Tanpa Mengubah Layout) */}
            <div
                className={`fixed top-0 inset-x-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-sm transition-all duration-300 ease-out ${isScrolled
                        ? 'opacity-100 translate-y-0 pointer-events-auto'
                        : 'opacity-0 -translate-y-full pointer-events-none'
                    }`}
            >
                <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-col md:grid md:grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <div className="justify-self-start flex items-center">
                        <span className="text-xl font-extrabold tracking-tight text-slate-900">
                            Kalo<span className="text-teal-600">Sara</span>
                        </span>
                    </div>

                    <nav className="justify-self-center inline-flex flex-wrap justify-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${isActive
                                            ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                                        }`}
                                >
                                    <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-teal-600' : 'text-slate-400'}`} />
                                    <span>{tab.label}</span>
                                </button>
                            );
                        })}
                    </nav>

                    <div className="hidden md:flex justify-self-end items-center">
                        <span className="text-[11px] font-mono text-slate-400">
                            Ed25519 • 2D-DCT
                        </span>
                    </div>
                </div>
            </div>

            {/* Header Terpusat Statis (Tidak Berubah Tinggi Saat Scroll -> Bebas Glitch) */}
            <header className="bg-white/80 backdrop-blur-md border-b border-slate-200/80">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-5 text-center">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-teal-700 text-[11px] font-mono font-medium mb-2.5">
                        <Shield className="w-3.5 h-3.5" />
                        <span>Ed25519 Digital Signature • 2D-DCT Blind Watermark</span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                        Kalo<span className="text-teal-600">Sara</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-xl mx-auto">
                        Penerbitan, tanda tangan kriptografi Ed25519 &amp; audit watermark 2D-DCT anti-pemalsuan.
                    </p>

                    <nav className="mt-4 inline-flex flex-wrap justify-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all ${isActive
                                            ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                                        }`}
                                >
                                    <Icon className={`w-4 h-4 ${isActive ? 'text-teal-600' : 'text-slate-400'}`} />
                                    <span>{tab.label}</span>
                                </button>
                            );
                        })}
                    </nav>
                </div>
            </header>

            {/* Konten Utama */}
            <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
                {keyError && (
                    <div className="mb-6 p-3.5 rounded-xl text-xs bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-between">
                        <span>{keyError}</span>
                        <button
                            onClick={() => setKeyError('')}
                            className="font-semibold text-rose-800 hover:underline ml-4"
                        >
                            Tutup
                        </button>
                    </div>
                )}

                {activeTab === 'issue' && (
                    <IssuePage
                        onIssued={(result) => setActiveSpecimen(result)}
                        onJumpToVerify={() => setActiveTab('verify')}
                        onJumpToBenchmark={() => setActiveTab('benchmark')}
                    />
                )}
                {activeTab === 'verify' && <VerifyPage activeSpecimen={activeSpecimen} />}
                {activeTab === 'benchmark' && <BenchmarkPage activeSpecimen={activeSpecimen} />}
            </main>

            {/* Kotak Public Key Server di Bawah */}
            <section className="max-w-6xl w-full mx-auto px-4 sm:px-6 pb-8">
                <div className="studio-card px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                            <span className="w-6 h-6 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                                <KeyRound className="w-3.5 h-3.5" />
                            </span>
                            <span>Server Public Key (Ed25519)</span>
                        </div>
                        <p className="font-mono text-xs text-slate-800 break-all sm:truncate mt-1.5 pl-8">
                            {keyInfo ? keyInfo.public_key_b64 : 'Memuat kunci...'}
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                        <button
                            onClick={handleCopyServerKey}
                            disabled={!keyInfo}
                            className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                            {copiedPub ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedPub ? 'Disalin' : 'Salin'}</span>
                        </button>
                        <button
                            onClick={openRotateModal}
                            disabled={rotating}
                            className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
                            <span>Rotasi</span>
                        </button>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="border-t border-slate-200 bg-white py-4 px-4 sm:px-6 text-xs text-slate-500">
                <div className="max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
                    <span>KaloSara — Hybrid Ed25519 Digital Signature &amp; 2D-DCT Watermarking</span>
                    <span className="font-mono text-[11px] text-slate-400">
                        {keyInfo ? `DCT Q=${keyInfo.dct_strength} • Rep=${keyInfo.dct_repetition}x` : 'Blind Extraction Ready'}
                    </span>
                </div>
            </footer>

            {/* Popup Sandi Rotasi Kunci */}
            {rotateModalOpen && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={closeRotateModal}
                    onKeyDown={(e) => e.key === 'Escape' && closeRotateModal()}
                >
                    <div
                        className="studio-card w-full max-w-md p-6"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-2.5">
                                <span className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                                    <Lock className="w-4 h-4" />
                                </span>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">Konfirmasi Rotasi Kunci</h3>
                                    <p className="text-[11px] text-slate-500">Otorisasi admin diperlukan</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={closeRotateModal}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                aria-label="Tutup"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                            Merotasi pasangan kunci Ed25519 akan membuat sertifikat lama yang ditandatangani kunci server sebelumnya tidak cocok lagi. Masukkan sandi untuk melanjutkan.
                        </p>

                        <form onSubmit={handleConfirmRotateKey} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Sandi Otorisasi
                                </label>
                                <input
                                    type="password"
                                    autoFocus
                                    placeholder="Masukkan sandi rotasi..."
                                    value={rotatePassword}
                                    onChange={(e) => setRotatePassword(e.target.value)}
                                    className="studio-input font-mono"
                                />
                            </div>

                            {rotateModalError && (
                                <div className="p-2.5 rounded-lg text-xs bg-rose-50 border border-rose-200 text-rose-700">
                                    {rotateModalError}
                                </div>
                            )}

                            <div className="flex justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={closeRotateModal}
                                    disabled={rotating}
                                    className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={rotating}
                                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-teal-700 text-white flex items-center gap-1.5 transition-colors disabled:opacity-50"
                                >
                                    <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
                                    <span>{rotating ? 'Memproses...' : 'Rotasi Kunci'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
