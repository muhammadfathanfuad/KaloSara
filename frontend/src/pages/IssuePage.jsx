import React, { useEffect, useRef, useState } from 'react';
import { Download, ArrowRight, CheckCircle2, KeyRound, PenTool, Upload, Copy, Sparkles } from 'lucide-react';
import { certApi } from '../services/api';

const SIG_POSITIONS = {
    right: { label: 'Kanan Bawah', x: 0.75, y: 0.78 },
    center: { label: 'Tengah Bawah', x: 0.5, y: 0.78 },
    left: { label: 'Kiri Bawah', x: 0.25, y: 0.78 },
};

export default function IssuePage({ onIssued, onJumpToVerify, onJumpToBenchmark }) {
    const [mode, setMode] = useState('template'); // 'template' | 'custom'
    const [form, setForm] = useState({
        cert_id: 'CERT/2026/KRIPTO-001',
        recipient: 'Muhammad Fathan Fuad',
        course: 'Keamanan Informasi & Kriptografi Terapan',
        issued_date: '10 Desember 2026',
    });

    const [certFile, setCertFile] = useState(null);
    const [sigMode, setSigMode] = useState('none'); // 'none' | 'upload' | 'draw'
    const [sigFile, setSigFile] = useState(null);
    const [sigPos, setSigPos] = useState('right');
    const [hasDrawnSig, setHasDrawnSig] = useState(false);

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
        ctx.strokeStyle = '#0D0D0D';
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
        drawingRef.current = false;
    };

    const clearCanvas = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setHasDrawnSig(false);
    };

    const canvasToBlob = () =>
        new Promise((resolve) => {
            canvasRef.current.toBlob((blob) => resolve(blob), 'image/png');
        });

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
                res = await certApi.issueCertificate(form);
            } else {
                if (!certFile) {
                    setError('Pilih file gambar sertifikat/piagam terlebih dahulu.');
                    setLoading(false);
                    return;
                }
                if (keyMode === 'user' && !userPrivKey.trim()) {
                    setError('Masukkan Private Key Ed25519 Anda atau klik "Buat Keypair".');
                    setLoading(false);
                    return;
                }

                const formData = new FormData();
                formData.append('cert_id', form.cert_id);
                formData.append('recipient', form.recipient);
                formData.append('course', form.course);
                formData.append('issued_date', form.issued_date);
                formData.append('certificate_file', certFile);

                const pos = SIG_POSITIONS[sigPos];
                formData.append('sig_x', String(pos.x));
                formData.append('sig_y', String(pos.y));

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
                <section className="lg:col-span-5 brutal-card p-6">
                    <div className="border-b-2 border-ink pb-4 mb-5">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-mono font-bold uppercase tracking-wider bg-ink text-white px-2 py-0.5">
                                ISSUER STUDIO
                            </span>
                            <span className="text-[11px] font-mono text-stone-500">ED25519 + 2D-DCT</span>
                        </div>
                        <h2 className="text-2xl font-bold tracking-tight text-ink mt-2">
                            Terbitkan <span className="font-serif italic font-normal text-cobalt">Sertifikat</span>
                        </h2>

                        <div className="grid grid-cols-2 gap-2.5 mt-4">
                            <button
                                type="button"
                                onClick={() => setMode('template')}
                                className={`brutal-btn py-2 px-3 text-xs font-bold ${mode === 'template' ? 'bg-acid text-ink' : 'bg-bone text-ink hover:bg-white'
                                    }`}
                            >
                                Template Bawaan
                            </button>
                            <button
                                type="button"
                                onClick={() => setMode('custom')}
                                className={`brutal-btn py-2 px-3 text-xs font-bold ${mode === 'custom' ? 'bg-acid text-ink' : 'bg-bone text-ink hover:bg-white'
                                    }`}
                            >
                                Dokumen Sendiri
                            </button>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {mode === 'custom' && (
                            <div className="p-4 border-2 border-ink bg-bone space-y-4">
                                <div>
                                    <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-ink mb-1.5">
                                        1. File Sertifikat / Piagam (PNG / JPG)
                                    </label>
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg"
                                        onChange={(e) => setCertFile(e.target.files?.[0] || null)}
                                        className="block w-full text-xs text-ink file:mr-3 file:py-1.5 file:px-3 file:border-2 file:border-ink file:bg-white file:text-ink file:font-bold file:cursor-pointer hover:file:bg-acid"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-ink mb-1.5">
                                        2. Tanda Tangan Visual (Opsional)
                                    </label>
                                    <div className="grid grid-cols-3 gap-1.5 mb-2">
                                        {[
                                            { id: 'none', label: 'Tanpa TTD' },
                                            { id: 'upload', label: 'Unggah', icon: Upload },
                                            { id: 'draw', label: 'Gambar', icon: PenTool },
                                        ].map((item) => (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => setSigMode(item.id)}
                                                className={`py-1.5 px-2 text-xs font-bold border-2 border-ink transition-colors ${sigMode === item.id
                                                        ? 'bg-ink text-acid'
                                                        : 'bg-white text-ink hover:bg-acid/40'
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
                                            className="block w-full text-xs text-ink file:mr-3 file:py-1.5 file:px-3 file:border-2 file:border-ink file:bg-white file:text-ink file:font-bold"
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
                                                className="w-full h-28 bg-white border-2 border-ink cursor-crosshair touch-none"
                                            />
                                            <div className="flex justify-between items-center text-[11px] font-mono text-stone-600">
                                                <span>Tulis TTD di area putih</span>
                                                <button
                                                    type="button"
                                                    onClick={clearCanvas}
                                                    className="text-coral hover:underline font-bold"
                                                >
                                                    [HAPUS]
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {sigMode !== 'none' && (
                                        <div className="mt-2">
                                            <label className="block text-[11px] font-mono text-stone-700 mb-1">
                                                Posisi Tempel TTD
                                            </label>
                                            <select
                                                value={sigPos}
                                                onChange={(e) => setSigPos(e.target.value)}
                                                className="w-full px-2.5 py-1.5 text-xs font-medium border-2 border-ink bg-white"
                                            >
                                                {Object.entries(SIG_POSITIONS).map(([k, v]) => (
                                                    <option key={k} value={k}>
                                                        {v.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-ink mb-1.5">
                                        3. Kunci Kriptografi Ed25519
                                    </label>
                                    <div className="grid grid-cols-2 gap-1.5 mb-2">
                                        <button
                                            type="button"
                                            onClick={() => setKeyMode('server')}
                                            className={`py-1.5 px-2 text-xs font-bold border-2 border-ink ${keyMode === 'server'
                                                    ? 'bg-ink text-acid'
                                                    : 'bg-white text-ink hover:bg-acid/40'
                                                }`}
                                        >
                                            Kunci Server
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setKeyMode('user')}
                                            className={`py-1.5 px-2 text-xs font-bold border-2 border-ink ${keyMode === 'user'
                                                    ? 'bg-ink text-acid'
                                                    : 'bg-white text-ink hover:bg-acid/40'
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
                                                    className="flex-1 px-2.5 py-1.5 text-xs font-mono border-2 border-ink bg-white"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={handleGenerateUserKey}
                                                    disabled={generatingKey}
                                                    className="brutal-btn px-2.5 py-1.5 text-[11px] font-bold bg-acid text-ink flex items-center gap-1 shrink-0"
                                                >
                                                    <KeyRound className="w-3 h-3" />
                                                    <span>{generatingKey ? '...' : 'Buat Baru'}</span>
                                                </button>
                                            </div>
                                            {userPubKey && (
                                                <div className="p-2.5 bg-white border-2 border-ink text-[11px]">
                                                    <div className="flex items-center justify-between text-ink mb-1">
                                                        <span className="font-mono font-bold">PUBLIC KEY ANDA:</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCopyPubKey(userPubKey)}
                                                            className="text-cobalt hover:underline font-bold flex items-center gap-1"
                                                        >
                                                            <Copy className="w-3 h-3" />
                                                            <span>{copiedKey ? 'Tersalin' : 'Salin'}</span>
                                                        </button>
                                                    </div>
                                                    <div className="font-mono break-all text-stone-700">{userPubKey}</div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        <div>
                            <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-700 mb-1">
                                Nomor Registrasi Sertifikat
                            </label>
                            <input
                                type="text"
                                required
                                value={form.cert_id}
                                onChange={(e) => setForm({ ...form, cert_id: e.target.value })}
                                className="brutal-input font-mono"
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-700 mb-1">
                                Nama Lengkap Penerima
                            </label>
                            <input
                                type="text"
                                required
                                value={form.recipient}
                                onChange={(e) => setForm({ ...form, recipient: e.target.value })}
                                className="brutal-input"
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-700 mb-1">
                                Judul Program / Kegiatan
                            </label>
                            <input
                                type="text"
                                required
                                value={form.course}
                                onChange={(e) => setForm({ ...form, course: e.target.value })}
                                className="brutal-input"
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-stone-700 mb-1">
                                Tanggal Terbit
                            </label>
                            <input
                                type="text"
                                required
                                value={form.issued_date}
                                onChange={(e) => setForm({ ...form, issued_date: e.target.value })}
                                className="brutal-input"
                            />
                        </div>

                        {error && (
                            <div className="p-3 text-xs font-mono bg-coral text-white border-2 border-ink">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="brutal-btn w-full py-3 px-4 bg-ink hover:bg-cobalt text-white text-sm font-bold flex items-center justify-center gap-2"
                        >
                            <Sparkles className="w-4 h-4 text-acid" />
                            <span>
                                {loading
                                    ? 'Menandatangani & Menyisipkan DCT...'
                                    : 'Terbitkan & Sisipkan Watermark DCT'}
                            </span>
                        </button>
                    </form>
                </section>

                {/* Kolom Kanan: Spesimen Hasil & Metrik Bento (7 kolom) */}
                <section className="lg:col-span-7 brutal-card p-6">
                    <div className="border-b-2 border-ink pb-4 mb-5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <span className="text-[11px] font-mono font-bold uppercase tracking-wider bg-acid text-ink border border-ink px-2 py-0.5">
                                SPECIMEN OUTPUT
                            </span>
                            <h2 className="text-2xl font-bold tracking-tight text-ink mt-2">
                                Sertifikat <span className="font-serif italic font-normal text-cobalt">Terproteksi</span>
                            </h2>
                        </div>

                        {result && (
                            <button
                                onClick={handleDownload}
                                className="brutal-btn px-4 py-2 text-xs font-bold bg-acid hover:bg-mint text-ink flex items-center gap-1.5"
                            >
                                <Download className="w-4 h-4" />
                                <span>Unduh PNG</span>
                            </button>
                        )}
                    </div>

                    {!result ? (
                        <div className="h-80 border-2 border-dashed border-ink bg-bone flex flex-col items-center justify-center text-center p-6">
                            <span className="font-mono text-xs font-bold uppercase px-2.5 py-1 bg-white border-2 border-ink mb-3">
                                READY TO SIGN
                            </span>
                            <p className="text-lg font-bold text-ink">Belum Ada Spesimen Diterbitkan</p>
                            <p className="text-xs text-stone-600 max-w-md mt-1">
                                Isi formulir di kiri (atau unggah piagam &amp; tanda tangan Anda) untuk membangkitkan signature Ed25519 dan menyisipkannya ke domain frekuensi 2D-DCT.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-5">
                            {/* Pratinjau Citra */}
                            <div className="border-2 border-ink bg-bone p-2.5 shadow-brutal-sm">
                                <img
                                    src={`data:image/png;base64,${result.image_base64}`}
                                    alt="Sertifikat Ber-watermark"
                                    className="w-full h-auto block border border-ink"
                                />
                            </div>

                            {/* Grid Metrik Kuantitatif Bento */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="border-2 border-ink bg-acid/30 p-3">
                                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-700">PSNR</div>
                                    <div className="font-mono text-xl font-bold text-ink tabular-nums mt-0.5">
                                        {result.metrics.psnr_db} <span className="text-xs">dB</span>
                                    </div>
                                </div>
                                <div className="border-2 border-ink bg-bone p-3">
                                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-700">SSIM Index</div>
                                    <div className="font-mono text-xl font-bold text-ink tabular-nums mt-0.5">
                                        {result.metrics.ssim}
                                    </div>
                                </div>
                                <div className="border-2 border-ink bg-bone p-3">
                                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-700">Blok Terpakai</div>
                                    <div className="font-mono text-xl font-bold text-ink tabular-nums mt-0.5">
                                        {result.watermark_stats.capacity_usage_percent}%
                                    </div>
                                </div>
                                <div className="border-2 border-ink bg-bone p-3">
                                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-700">Waktu Total</div>
                                    <div className="font-mono text-xl font-bold text-ink tabular-nums mt-0.5">
                                        {result.metrics.total_time_ms} <span className="text-xs">ms</span>
                                    </div>
                                </div>
                            </div>

                            {/* Detail Kriptografi */}
                            <div className="border-2 border-ink bg-bone p-4 space-y-2 text-xs font-mono">
                                <div>
                                    <span className="font-bold text-cobalt">SHA-256 // </span>
                                    <span className="text-ink break-all">{result.cryptography.sha256_hex}</span>
                                </div>
                                <div>
                                    <span className="font-bold text-cobalt">ED25519 SIG // </span>
                                    <span className="text-ink break-all">{result.cryptography.signature_b64}</span>
                                </div>
                                <div>
                                    <span className="font-bold text-cobalt">PUBLIC KEY // </span>
                                    <span className="text-ink break-all">{result.cryptography.public_key_b64}</span>
                                </div>
                            </div>

                            {/* Aksi Lanjutan */}
                            <div className="flex flex-wrap gap-3 pt-1">
                                <button
                                    onClick={onJumpToVerify}
                                    className="brutal-btn px-4 py-2 text-xs font-bold bg-cobalt text-white hover:bg-ink flex items-center gap-1.5"
                                >
                                    <span>Uji di Verifikasi Publik</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    onClick={onJumpToBenchmark}
                                    className="brutal-btn px-4 py-2 text-xs font-bold bg-white text-ink hover:bg-acid flex items-center gap-1.5"
                                >
                                    <span>Simulasikan Serangan (Kompresi / Tamper)</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    )}
                </section>
            </div>

            {/* Tabel Log Penerbitan */}
            {history.length > 0 && (
                <section className="brutal-card p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink pb-3 mb-4">
                        <h3 className="text-xl font-bold tracking-tight text-ink">
                            Log Penerbitan <span className="font-serif italic font-normal text-cobalt">Tersimpan</span>
                        </h3>
                        <span className="text-xs font-mono font-bold bg-acid border border-ink px-2 py-0.5">
                            {history.length} ENTRI
                        </span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b-2 border-ink bg-bone font-mono text-[11px] uppercase tracking-wider text-ink">
                                    <th className="py-2.5 px-3">ID Sertifikat</th>
                                    <th className="py-2.5 px-3">Penerima</th>
                                    <th className="py-2.5 px-3 text-right">PSNR (dB)</th>
                                    <th className="py-2.5 px-3 text-right">SSIM</th>
                                    <th className="py-2.5 px-3 text-right">Waktu (ms)</th>
                                    <th className="py-2.5 px-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-300">
                                {history.map((row) => (
                                    <tr key={row.id} className="hover:bg-acid/20 transition-colors">
                                        <td className="py-2.5 px-3 font-mono font-bold">{row.cert_id}</td>
                                        <td className="py-2.5 px-3 font-medium">{row.recipient}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right">{row.psnr_db}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right">{row.ssim}</td>
                                        <td className="py-2.5 px-3 font-mono tabular-nums text-right">{row.exec_time_ms}</td>
                                        <td className="py-2.5 px-3">
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-mint/30 border border-ink font-mono font-bold text-[11px]">
                                                <CheckCircle2 className="w-3 h-3" /> SIGNED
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
