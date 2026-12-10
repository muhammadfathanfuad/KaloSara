import React, { useEffect, useState } from 'react';
import { ShieldCheck, FileSignature, FlaskConical, KeyRound, RefreshCw } from 'lucide-react';
import { certApi } from './services/api';
import IssuePage from './pages/IssuePage';
import VerifyPage from './pages/VerifyPage';
import BenchmarkPage from './pages/BenchmarkPage';

export default function App() {
    const [activeTab, setActiveTab] = useState('issue');
    const [keyInfo, setKeyInfo] = useState(null);
    const [rotating, setRotating] = useState(false);
    const [keyError, setKeyError] = useState('');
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

    const handleRotateKey = async () => {
        if (!window.confirm('Perbarui pasangan kunci Ed25519? Sertifikat lama akan terdeteksi tidak cocok dengan kunci baru.')) {
            return;
        }
        setRotating(true);
        setKeyError('');
        try {
            await certApi.rotateKeys();
            await loadKeyInfo();
        } catch (err) {
            setKeyError(err.response?.data?.detail || 'Gagal merotasi pasangan kunci Ed25519.');
        } finally {
            setRotating(false);
        }
    };

    const tabs = [
        { id: 'issue', label: '01. Penerbitan Sertifikat', icon: FileSignature },
        { id: 'verify', label: '02. Verifikasi Publik', icon: ShieldCheck },
        { id: 'benchmark', label: '03. Lab Pengujian & Serangan', icon: FlaskConical },
    ];

    return (
        <div className="min-h-screen flex flex-col">
            {/* Masthead Atas */}
            <header className="bg-white border-b border-stone-300">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-stone-500">
                            <span>SISTEM AUTENTIKASI DOKUMEN DIGITAL</span>
                            <span>•</span>
                            <span>ED25519 + 2D-DCT</span>
                        </div>
                        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink mt-0.5">
                            Otoritas Penerbit & Verifikator Sertifikat
                        </h1>
                    </div>

                    {/* Status Public Key Ed25519 */}
                    <div className="bg-paper border border-stone-300 px-3.5 py-2.5 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-stone-500">
                                <KeyRound className="w-3.5 h-3.5 text-navy" />
                                <span>Ed25519 Public Key (Base64)</span>
                            </div>
                            <p className="font-mono text-xs text-ink truncate max-w-[260px] sm:max-w-[340px] mt-0.5">
                                {keyInfo ? keyInfo.public_key_b64 : 'Memuat kunci...'}
                            </p>
                        </div>
                        <button
                            onClick={handleRotateKey}
                            disabled={rotating}
                            title="Rotasi Pasangan Kunci Ed25519"
                            className="px-2.5 py-1.5 text-xs font-medium border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 flex items-center gap-1.5 shrink-0 transition-colors"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
                            <span>Rotasi</span>
                        </button>
                    </div>
                </div>

                {/* Navigasi Tab Tegas */}
                <nav className="max-w-7xl mx-auto px-4 sm:px-6 flex overflow-x-auto border-t border-stone-200">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`px-5 py-3 text-sm font-medium flex items-center gap-2 border-b-2 whitespace-nowrap transition-colors ${isActive
                                        ? 'border-navy text-navy bg-paper/60'
                                        : 'border-transparent text-stone-600 hover:text-ink hover:bg-stone-50'
                                    }`}
                            >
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
                    <div className="mb-6 p-3 text-xs bg-red-50 border border-red-300 text-red-800 flex items-center justify-between">
                        <span>{keyError}</span>
                        <button
                            onClick={() => setKeyError('')}
                            className="font-mono text-red-700 hover:underline ml-4"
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

            {/* Footer Akademik */}
            <footer className="border-t border-stone-300 bg-white py-4 px-4 sm:px-6 text-xs text-stone-500">
                <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between gap-2">
                    <span>Tugas Besar Kriptografi — Hybrid Digital Signature (Ed25519) & Frequency-Domain Watermarking (2D-DCT)</span>
                    <span className="font-mono">
                        {keyInfo ? `DCT Strength Q=${keyInfo.dct_strength} | Repetition=${keyInfo.dct_repetition}x` : ''}
                    </span>
                </div>
            </footer>
        </div>
    );
}