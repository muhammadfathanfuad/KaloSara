import React, { useEffect, useRef, useState } from 'react';
import { Download, ArrowRight, CheckCircle2, KeyRound, Copy, Sparkles, Move } from 'lucide-react';
import { certApi } from '../services/api';

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

export default function IssuePage({ onIssued, onJumpToVerify, onJumpToBenchmark }) {
    const [mode, setMode] = useState('template'); // 'template' | 'custom'
    const [form, setForm] = useState({
        cert_id: 'CERT/2026/KRIPTO-001',
        recipient: 'Muhammad Fathan Fuad',
        course: 'Seminar Keamanan Informasi & Kriptografi',
        organizer: 'Salford Edukasi',
        issued_date: '10 Desember 2026',
        chairman_name: 'Benjamin Shah',
    });

    const [certFile, setCertFile] = useState(null);
    const [certPreviewUrl, setCertPreviewUrl] = useState(null);

    const [sigMode, setSigMode] = useState('none'); // 'none' | 'upload' | 'draw'
    const [sigFile, setSigFile] = useState(null);
    const [sigPreviewUrl, setSigPreviewUrl] = useState(null);
    const [hasDrawnSig, setHasDrawnSig] = useState(false);

    // Koordinat & ukuran interaktif TTD untuk mode 'custom'
    const [sigCoords, setSigCoords] = useState({ x: 0.5, y: 0.8 });
    const [sigWidth, setSigWidth] = useState(0.2);
    const placerRef = useRef(null);
    const draggingSigRef = useRef(false);

    const [keyMode, setKeyMode] = useState('server'); // 'server' | 'user'
    const [userPrivKey, setUserPrivKey] = useState('');
    const [userPubKey, setUserPubKey] = useState('');
    const [generatingKey, setGeneratingKey] = useState(false);

    const canvasRef = useRef(null);
    const drawingRef = useRef(false);

    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [history, setHistory] = useState([]);
    const [error, setError] = useState('');
    const [copiedKey, setCopiedKey] = useState(false);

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

    useEffect(() => {
        if (!certFile) {
            setCertPreviewUrl(null);
            return;
        }
        const url = URL.createObjectURL(certFile);
        setCertPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [certFile]);

    useEffect(() => {
        if (sigMode !== 'upload' || !sigFile) {
            if (sigMode !== 'draw') setSigPreviewUrl(null);
            return;
        }
        const url = URL.createObjectURL(sigFile);
        setSigPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [sigMode, sigFile]);

    const getCanvasCoords = (e) => {
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY,
        };
    };

    const startDraw = (e) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const { x, y } = getCanvasCoords(e);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        drawingRef.current = true;
        setHasDrawnSig(true);
    };

    const onDraw = (e) => {
        if (!drawingRef.current || !canvasRef.current) return;
        const ctx = canvasRef.current.getContext('2d');
        const { x, y } = getCanvasCoords(e);
        ctx.lineTo(x, y);
        ctx.stroke();
    };

    const endDraw = () => {
        if (!drawingRef.current) return;
        drawingRef.current = false;
        if (canvasRef.current) {
            setSigPreviewUrl(canvasRef.current.toDataURL('image/png'));
        }
    };

    const clearCanvas = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setHasDrawnSig(false);
        setSigPreviewUrl(null);
    };

    const canvasToBlob = () =>
        new Promise((resolve) => {
            canvasRef.current.toBlob((blob) => resolve(blob), 'image/png');
        });

    const updatePlacerCoords = (e) => {
        if (!placerRef.current) return;
        const rect = placerRef.current.getBoundingClientRect();
        const x = Math.min(0.92, Math.max(0.08, (e.clientX - rect.left) / rect.width));
        const y = Math.min(0.92, Math.max(0.08, (e.clientY - rect.top) / rect.height));
        setSigCoords({ x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) });
    };

    const handleGenerateUserKey = async () => {
        setGeneratingKey(true);
        setError('');
        try {
            const pair = await certApi.generateUserKeypair();
            setUserPrivKey(pair.private_key_b64);
            setUserPubKey(pair.public_key_b64);
        } catch (err) {
            setError(err.response?.data?.detail || 'Gagal membuat pasangan kunci Ed25519 baru.');
        } finally {
            setGeneratingKey(false);
        }
    };

    const handleCopyPubKey = async (text) => {
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            setCopiedKey(true);
            setTimeout(() => setCopiedKey(false), 2000);
        } catch {
            // Abaikan jika clipboard tidak tersedia
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            let res;
            if (mode === 'template') {
                let sigBase64 = null;
                if (sigMode === 'upload' && sigFile) {
                    sigBase64 = await fileToBase64(sigFile);
                } else if (sigMode === 'draw' && hasDrawnSig && canvasRef.current) {
                    sigBase64 = canvasRef.current.toDataURL('image/png');
                }
                res = await certApi.issueCertificate({
                    ...form,
                    signature_base64: sigBase64,
                });
            } else {
                if (!certFile) {
                    setError('Pilih file gambar sertifikat/piagam terlebih dahulu.');
                    setLoading(false);
                    return;
                }
                if (keyMode === 'user' && !userPrivKey.trim()) {
                    setError('Masukkan Private Key Ed25519 Anda atau klik "Buat Baru".');
                    setLoading(false);
                    return;
                }

                const formData = new FormData();
                formData.append('cert_id', form.cert_id);
                formData.append('recipient', form.recipient);
                formData.append('course', form.course);
                formData.append('issued_date', form.issued_date);
                formData.append('certificate_file', certFile);
                formData.append('sig_x', String(sigCoords.x));
                formData.append('sig_y', String(sigCoords.y));
                formData.append('sig_width', String(sigWidth));

                if (sigMode === 'upload' && sigFile) {
                    formData.append('signature_file', sigFile);
                } else if (sigMode === 'draw' && hasDrawnSig && canvasRef.current) {
                    const blob = await canvasToBlob();
                    if (blob) {
                        formData.append('signature_file', blob, 'signature.png');
                    }
                }

                if (keyMode === 'user' && userPrivKey.trim()) {
                    formData.append('private_key_b64', userPrivKey.trim());
                }

                res = await certApi.issueCustomCertificate(formData);
            }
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
                <section className="lg:col-span-5 studio-card p-6">
                    <div className="border-b border-slate-100 pb-4 mb-5">
                        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-teal-600">
                            Issuer Studio
                        </span>
                        <h2 className="text-xl font-bold text-slate-900 mt-1">
                            Parameter Sertifikat Baru
                        </h2>

                        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80 mt-4">
                            <button
                                type="button"
                                onClick={() => setMode('template')}
                                className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${mode === 'template'
                                        ? 'bg-white text-slate-900 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                    }`}
                            >
                                Template Geometri
                            </button>
                            <button
                                type="button"
                                onClick={() => setMode('custom')}
                                className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${mode === 'custom'
                                        ? 'bg-white text-slate-900 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                    }`}
                            >
                                Dokumen Sendiri
                            </button>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {mode === 'custom' && (
                            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/80 space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        1. File Sertifikat / Piagam (PNG / JPG)
                                    </label>
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg"
                                        onChange={(e) => setCertFile(e.target.files?.[0] || null)}
                                        className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-slate-200 file:bg-white file:text-slate-700 file:font-semibold file:cursor-pointer hover:file:bg-slate-100"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        2. Kunci Kriptografi Ed25519
                                    </label>
                                    <div className="grid grid-cols-2 gap-1.5 mb-2">
                                        <button
                                            type="button"
                                            onClick={() => setKeyMode('server')}
                                            className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors ${keyMode === 'server'
                                                    ? 'bg-slate-900 text-white border-slate-900'
                                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                                }`}
                                        >
                                            Kunci Server
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setKeyMode('user')}
                                            className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors ${keyMode === 'user'
                                                    ? 'bg-slate-900 text-white border-slate-900'
                                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                                }`}
                                        >
                                            Kunci Sendiri
                                        </button>
                                    </div>

                                    {keyMode === 'user' && (
                                        <div className="space-y-2">
                                            <div className="flex gap-1.5">
                                                <input
                                                    type="password"
                                                    placeholder="Private Key Ed25519 (Base64)"
                                                    value={userPrivKey}
                                                    onChange={(e) => {
                                                        setUserPrivKey(e.target.value);
                                                        setUserPubKey('');
                                                    }}
                                                    className="studio-input font-mono text-xs py-1.5"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={handleGenerateUserKey}
                                                    disabled={generatingKey}
                                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-1 shrink-0 transition-colors"
                                                >
                                                    <KeyRound className="w-3.5 h-3.5" />
                                                    <span>{generatingKey ? '...' : 'Buat Baru'}</span>
                                                </button>
                                            </div>
                                            {userPubKey && (
                                                <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px]">
                                                    <div className="flex items-center justify-between text-slate-600 mb-1">
                                                        <span className="font-semibold">Public Key Anda (Simpan):</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCopyPubKey(userPubKey)}
                                                            className="text-teal-600 hover:underline font-semibold flex items-center gap-1"
                                                        >
                                                            <Copy className="w-3 h-3" />
                                                            <span>{copiedKey ? 'Tersalin' : 'Salin'}</span>
                                                        </button>
                                                    </div>
                                                    <div className="font-mono break-all text-slate-800">{userPubKey}</div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Nomor Registrasi Sertifikat
                            </label>
                            <input
                                type="text"
                                required
                                value={form.cert_id}
                                onChange={(e) => setForm({ ...form, cert_id: e.target.value })}
                                className="studio-input font-mono"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Nama Lengkap Peserta
                            </label>
                            <input
                                type="text"
                                required
                                value={form.recipient}
                                onChange={(e) => setForm({ ...form, recipient: e.target.value })}
                                className="studio-input"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Judul Program / Seminar
                            </label>
                            <input
                                type="text"
                                required
                                value={form.course}
                                onChange={(e) => setForm({ ...form, course: e.target.value })}
                                className="studio-input"
                            />
                        </div>

                        {mode === 'template' && (
                            <>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Nama Penyelenggara
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.organizer}
                                        onChange={(e) => setForm({ ...form, organizer: e.target.value })}
                                        className="studio-input"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Nama Ketua Panitia
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={form.chairman_name}
                                        onChange={(e) => setForm({ ...form, chairman_name: e.target.value })}
                                        className="studio-input"
                                    />
                                </div>
                            </>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Tanggal Terbit
                            </label>
                            <input
                                type="text"
                                required
                                value={form.issued_date}
                                onChange={(e) => setForm({ ...form, issued_date: e.target.value })}
                                className="studio-input"
                            />
                        </div>

                        {/* TTD Visual (Berfungsi di Template maupun Dokumen Sendiri) */}
                        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/80 space-y-3">
                            <label className="block text-xs font-semibold text-slate-700">
                                Tanda Tangan Visual (Opsional)
                            </label>
                            <div className="grid grid-cols-3 gap-1.5">
                                {[
                                    { id: 'none', label: 'Tanpa TTD' },
                                    { id: 'upload', label: 'Unggah' },
                                    { id: 'draw', label: 'Gambar' },
                                ].map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => setSigMode(item.id)}
                                        className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors ${sigMode === item.id
                                                ? 'bg-slate-900 text-white border-slate-900'
                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                            }`}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>

                            {sigMode === 'upload' && (
                                <input
                                    type="file"
                                    accept="image/png,image/jpeg"
                                    onChange={(e) => setSigFile(e.target.files?.[0] || null)}
                                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-200 file:bg-white file:text-slate-700 file:font-semibold"
                                />
                            )}

                            {sigMode === 'draw' && (
                                <div className="space-y-1.5">
                                    <canvas
                                        ref={canvasRef}
                                        width={360}
                                        height={120}
                                        onPointerDown={startDraw}
                                        onPointerMove={onDraw}
                                        onPointerUp={endDraw}
                                        onPointerLeave={endDraw}
                                        className="w-full h-28 bg-white border border-slate-300 rounded-lg cursor-crosshair touch-none"
                                    />
                                    <div className="flex justify-between items-center text-[11px] text-slate-500">
                                        <span>Gambar tanda tangan pada kotak putih</span>
                                        <button
                                            type="button"
                                            onClick={clearCanvas}
                                            className="text-rose-600 hover:underline font-semibold"
                                        >
                                            Hapus Kanvas
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Interactive Visual Placer untuk Dokumen Sendiri */}
                            {mode === 'custom' && sigMode !== 'none' && certPreviewUrl && (
                                <div className="pt-2 border-t border-slate-200 space-y-2">
                                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                                        <span className="font-semibold flex items-center gap-1 text-teal-700">
                                            <Move className="w-3.5 h-3.5" />
                                            Klik / Geser TTD di Pratinjau
                                        </span>
                                        <span className="font-mono">
                                            X:{Math.round(sigCoords.x * 100)}% Y:{Math.round(sigCoords.y * 100)}%
                                        </span>
                                    </div>
                                    <div
                                        ref={placerRef}
                                        onPointerDown={(e) => {
                                            draggingSigRef.current = true;
                                            updatePlacerCoords(e);
                                        }}
                                        onPointerMove={(e) => {
                                            if (draggingSigRef.current) updatePlacerCoords(e);
                                        }}
                                        onPointerUp={() => {
                                            draggingSigRef.current = false;
                                        }}
                                        onPointerLeave={() => {
                                            draggingSigRef.current = false;
                                        }}
                                        className="relative w-full rounded-lg overflow-hidden border border-slate-300 cursor-crosshair select-none touch-none"
                                    >
                                        <img
                                            src={certPreviewUrl}
                                            alt="Penempatan TTD"
                                            className="w-full h-auto block pointer-events-none"
                                        />
                                        <div
                                            style={{
                                                left: `${sigCoords.x * 100}%`,
                                                top: `${sigCoords.y * 100}%`,
                                                width: `${sigWidth * 100}%`,
                                                transform: 'translate(-50%, -50%)',
                                            }}
                                            className="absolute border-2 border-dashed border-teal-600 bg-teal-500/10 rounded p-1 pointer-events-none flex items-center justify-center"
                                        >
                                            {sigPreviewUrl ? (
                                                <img
                                                    src={sigPreviewUrl}
                                                    alt="Preview TTD"
                                                    className="w-full h-auto object-contain"
                                                />
                                            ) : (
                                                <span className="text-[10px] font-mono font-semibold text-teal-800 py-2">
                                                    AREA TTD
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                                            <span>Ukuran TTD</span>
                                            <span className="font-mono">{Math.round(sigWidth * 100)}%</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="0.10"
                                            max="0.40"
                                            step="0.01"
                                            value={sigWidth}
                                            onChange={(e) => setSigWidth( parseFloat(e.target.value) )}
                                            className="w-full accent-teal-600"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        {error && (
                            <div className="p-3 rounded-xl text-xs bg-rose-50 border border-rose-200 text-rose-700">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-teal-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                        >
                            <Sparkles className="w-4 h-4 text-teal-300" />
                            <span>
                                {loading
                                    ? 'Menandatangani & Menyisipkan DCT...'
                                    : 'Terbitkan & Sisipkan Watermark DCT'}
                            </span>
                        </button>
                    </form>
                </section>

                {/* Kolom Kanan: Spesimen Hasil & Metrik (7 kolom) */}
                <section className="lg:col-span-7 studio-card p-6">
                    <div className="border-b border-slate-100 pb-4 mb-5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-teal-600">
                                Specimen Output
                            </span>
                            <h2 className="text-xl font-bold text-slate-900 mt-1">
                                Sertifikat Terproteksi
                            </h2>
                        </div>

                        {result && (
                            <button
                                onClick={handleDownload}
                                className="px-4 py-2 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-1.5 transition-colors"
                            >
                                <Download className="w-4 h-4" />
                                <span>Unduh PNG</span>
                            </button>
                        )}
                    </div>

                    {!result ? (
                        <div className="h-80 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 flex flex-col items-center justify-center text-center p-6">
                            <span className="px-3 py-1 rounded-full text-[11px] font-mono font-medium bg-white border border-slate-200 text-slate-500 mb-3">
                                Siap Menerbitkan
                            </span>
                            <p className="text-base font-bold text-slate-800">Belum Ada Spesimen Diterbitkan</p>
                            <p className="text-xs text-slate-500 max-w-md mt-1.5 leading-relaxed">
                                Isi formulir di kiri (atau unggah piagam &amp; tanda tangan Anda) untuk membangkitkan signature Ed25519 dan menyisipkannya ke domain frekuensi 2D-DCT.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-5">
                            {/* Pratinjau Citra */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                                <img
                                    src={`data:image/png;base64,${result.image_base64}`}
                                    alt="Sertifikat Ber-watermark"
                                    className="w-full h-auto block rounded-lg"
                                />
                            </div>

                            {/* Grid Metrik Kuantitatif */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3.5">
                                    <div className="text-[11px] font-medium text-teal-700">PSNR (Kualitas)</div>
                                    <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                                        {result.metrics.psnr_db} <span className="text-xs font-normal text-slate-500">dB</span>
                                    </div>
                                </div>
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                                    <div className="text-[11px] font-medium text-slate-500">SSIM Index</div>
                                    <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                                        {result.metrics.ssim}
                                    </div>
                                </div>
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                                    <div className="text-[11px] font-medium text-slate-500">Blok Terpakai</div>
                                    <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                                        {result.watermark_stats.capacity_usage_percent}%
                                    </div>
                                </div>
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                                    <div className="text-[11px] font-medium text-slate-500">Waktu Total</div>
                                    <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                                        {result.metrics.total_time_ms} <span className="text-xs font-normal text-slate-500">ms</span>
                                    </div>
                                </div>
                            </div>

                            {/* Detail Kriptografi */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs font-mono">
                                <div>
                                    <span className="font-semibold text-teal-700">SHA-256: </span>
                                    <span className="text-slate-700 break-all">{result.cryptography.sha256_hex}</span>
                                </div>
                                <div>
                                    <span className="font-semibold text-teal-700">Ed25519 Sig: </span>
                                    <span className="text-slate-700 break-all">{result.cryptography.signature_b64}</span>
                                </div>
                                <div>
                                    <span className="font-semibold text-teal-700">Public Key: </span>
                                    <span className="text-slate-700 break-all">{result.cryptography.public_key_b64}</span>
                                </div>
                            </div>

                            {/* Aksi Lanjutan */}
                            <div className="flex flex-wrap gap-3 pt-1">
                                <button
                                    onClick={onJumpToVerify}
                                    className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-teal-700 text-white flex items-center gap-1.5 transition-colors"
                                >
                                    <span>Uji di Verifikasi Publik</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    onClick={onJumpToBenchmark}
                                    className="px-4 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 transition-colors"
                                >
                                    <span>Simulasikan Serangan</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    )}
                </section>
            </div>

            {/* Tabel Log Penerbitan */}
            {history.length > 0 && (
                <section className="studio-card p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 mb-4">
                        <h3 className="text-base font-bold text-slate-900">
                            Riwayat Penerbitan Tersimpan
                        </h3>
                        <span className="text-xs font-mono font-medium bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full">
                            {history.length} entri
                        </span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                                    <th className="py-2.5 px-3">ID Sertifikat</th>
                                    <th className="py-2.5 px-3">Penerima</th>
                                    <th className="py-2.5 px-3 text-right">PSNR (dB)</th>
                                    <th className="py-2.5 px-3 text-right">SSIM</th>
                                    <th className="py-2.5 px-3 text-right">Waktu (ms)</th>
                                    <th className="py-2.5 px-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {history.map((row) => (
                                    <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">{row.cert_id}</td>
                                        <td className="py-2.5 px-3 text-slate-700">{row.recipient}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-700">{row.psnr_db}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-700">{row.ssim}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-700">{row.exec_time_ms}</td>
                                        <td className="py-2.5 px-3">
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-[11px]">
                                                <CheckCircle2 className="w-3 h-3" /> Signed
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
