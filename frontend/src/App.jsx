import React, { useEffect, useState } from 'react';
import { ShieldCheck, FileSignature, FlaskConical, KeyRound, RefreshCw, Copy, Check, Lock, X } from 'lucide-react';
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
        { id: 'issue', num: '01', label: 'Terbitkan', icon: FileSignature },
        { id: 'verify', num: '02', label: 'Verifikasi', icon: ShieldCheck },
        { id: 'benchmark', num: '03', label: 'Lab Serangan', icon: FlaskConical },
    ];

    return (
        <div className="min-h-screen flex flex-col">
            {/* Ticker Spesifikasi Teknis */}
            <div className="bg-ink text-bone border-b-2 border-ink py-1.5 px-4 text-[11px] font-mono tracking-wider">
                <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5">
                            <span className="w-2 h-2 bg-acid inline-block" />
                            <strong className="text-acid">KALOSARA // CRYPTO-DCT</strong>
                        </span>
                        <span className="hidden sm:inline text-stone-400">ED25519 SIGNATURE</span>
                        <span className="hidden md:inline text-stone-400">• 2D-DCT 8x8 BLIND WATERMARK</span>
                    </div>
                    <span className="text-stone-300">
                        {keyInfo ? `Q=${keyInfo.dct_strength} | REP=${keyInfo.dct_repetition}x` : 'INITIALIZING...'}
                    </span>
                </div>
            </div>

            {/* Masthead Utama */}
            <header className="bg-white border-b-2 border-ink">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-4 text-center">
                    <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-ink leading-none">
                        Kalo<span className="font-serif italic font-normal text-cobalt px-0.5">Sara</span>
                        <span className="ml-2 inline-block align-middle text-[11px] font-mono font-bold uppercase bg-acid border-2 border-ink px-2 py-0.5 shadow-brutal-sm">
                            v1.0
                        </span>
                    </h1>
                    <p className="text-xs sm:text-sm text-stone-600 mt-2 font-medium max-w-xl mx-auto">
                        Penerbitan, tanda tangan kriptografi Ed25519 &amp; audit watermark 2D-DCT anti-pemalsuan.
                    </p>
                </div>

                {/* Tab Navigasi Chunky */}
                <nav className="max-w-7xl mx-auto px-4 sm:px-6 pb-5 flex flex-wrap justify-center gap-2.5">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`brutal-btn px-4 py-2 text-xs sm:text-sm font-bold flex items-center gap-2 ${isActive
                                        ? 'bg-acid text-ink'
                                        : 'bg-white text-ink hover:bg-bone'
                                    }`}
                            >
                                <span className="font-mono text-[11px] px-1.5 py-0.5 bg-ink text-white">
                                    {tab.num}
                                </span>
                                <Icon className="w-4 h-4" />
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}
                </nav>
            </header>

            {/* Konten Utama */}
            <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
                {keyError && (
                    <div className="mb-6 p-3.5 text-xs font-mono bg-coral text-white border-2 border-ink shadow-brutal-sm flex items-center justify-between">
                        <span>ERROR // {keyError}</span>
                        <button
                            onClick={() => setKeyError('')}
                            className="bg-ink text-white px-2 py-0.5 font-bold ml-4"
                        >
                            TUTUP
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
            <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-8">
                <div className="bg-white border-2 border-ink shadow-brutal-sm px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-stone-600">
                            <KeyRound className="w-3.5 h-3.5 text-cobalt" />
                            <span>Server Public Key (Ed25519)</span>
                        </div>
                        <p className="font-mono text-xs font-medium text-ink break-all sm:truncate mt-0.5">
                            {keyInfo ? keyInfo.public_key_b64 : 'Memuat kunci...'}
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            onClick={handleCopyServerKey}
                            disabled={!keyInfo}
                            title="Salin Public Key"
                            className="brutal-btn bg-bone hover:bg-acid px-3 py-1.5 text-xs font-bold flex items-center gap-1.5"
                        >
                            {copiedPub ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedPub ? 'Disalin' : 'Salin'}</span>
                        </button>
                        <button
                            onClick={openRotateModal}
                            disabled={rotating}
                            title="Rotasi Pasangan Kunci Ed25519"
                            className="brutal-btn bg-bone hover:bg-acid px-3 py-1.5 text-xs font-bold flex items-center gap-1.5"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
                            <span>Rotasi</span>
                        </button>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="border-t-2 border-ink bg-white py-4 px-4 sm:px-6 text-xs font-mono text-stone-600">
                <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                    <span>KALOSARA — HYBRID ED25519 DIGITAL SIGNATURE &amp; 2D-DCT WATERMARKING</span>
                    <span className="bg-bone border border-ink px-2 py-0.5 text-ink font-bold">
                        BLIND EXTRACTION READY
                    </span>
                </div>
            </footer>

            {/* Popup Sandi Rotasi Kunci */}
            {rotateModalOpen && (
                <div
                    className="fixed inset-0 z-50 bg-ink/60 flex items-center justify-center p-4"
                    onClick={closeRotateModal}
                    onKeyDown={(e) => e.key === 'Escape' && closeRotateModal()}
                >
                    <div
                        className="brutal-card w-full max-w-md p-6 bg-white"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between border-b-2 border-ink pb-3 mb-4">
                            <div>
                                <span className="text-[10px] font-mono font-bold uppercase tracking-wider bg-acid border border-ink px-2 py-0.5">
                                    OTORISASI ADMIN
                                </span>
                                <h3 className="text-xl font-bold text-ink mt-1.5 flex items-center gap-2">
                                    <Lock className="w-5 h-5 text-cobalt" />
                                    <span>Konfirmasi Rotasi Kunci</span>
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={closeRotateModal}
                                className="brutal-btn bg-bone hover:bg-coral hover:text-white p-1"
                                aria-label="Tutup"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <p className="text-xs text-stone-600 mb-4 leading-relaxed">
                            Merotasi pasangan kunci Ed25519 akan membuat sertifikat lama yang ditandatangani kunci server sebelumnya tidak cocok lagi. Masukkan sandi admin untuk melanjutkan.
                        </p>

                        <form onSubmit={handleConfirmRotateKey} className="space-y-4">
                            <div>
                                <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-ink mb-1">
                                    Sandi Otorisasi
                                </label>
                                <input
                                    type="password"
                                    autoFocus
                                    placeholder="Masukkan sandi rotasi..."
                                    value={rotatePassword}
                                    onChange={(e) => setRotatePassword(e.target.value)}
                                    className="brutal-input font-mono"
                                />
                            </div>

                            {rotateModalError && (
                                <div className="p-2.5 text-xs font-mono bg-coral text-white border-2 border-ink">
                                    {rotateModalError}
                                </div>
                            )}

                            <div className="flex justify-end gap-2.5 pt-1">
                                <button
                                    type="button"
                                    onClick={closeRotateModal}
                                    disabled={rotating}
                                    className="brutal-btn bg-bone hover:bg-white px-4 py-2 text-xs font-bold"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={rotating}
                                    className="brutal-btn bg-ink hover:bg-cobalt text-white px-4 py-2 text-xs font-bold flex items-center gap-1.5"
                                >
                                    <RefreshCw className={`w-3.5 h-3.5 text-acid ${rotating ? 'animate-spin' : ''}`} />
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
