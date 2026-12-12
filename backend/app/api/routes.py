import base64
import hmac
import time
from typing import Optional

import cv2
import numpy as np
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

from app.config import settings
from app.core.cert_renderer import CertificateRenderer
from app.core.crypto_ed25519 import Ed25519Manager
from app.core.dct_watermark import DCTWatermarker
from app.core.metrics import WatermarkEvaluator
from app.database import fetch_certificate_logs, insert_certificate_log

router = APIRouter()

crypto_manager = Ed25519Manager()
watermarker = DCTWatermarker()
renderer = CertificateRenderer()
evaluator = WatermarkEvaluator()


class IssueRequest(BaseModel):
    cert_id: str
    recipient: str
    course: str
    issued_date: str
    organizer: str = "Salford Edukasi"
    chairman_name: str = "Benjamin Shah"
    signature_base64: Optional[str] = None


class RotateKeyRequest(BaseModel):
    password: str


def _bgr_to_base64_png(image_bgr: np.ndarray) -> str:
    _, buffer = cv2.imencode(".png", image_bgr)
    return base64.b64encode(buffer).decode("utf-8")


@router.get("/keys")
def get_public_key():
    return {
        "algorithm": "Ed25519",
        "public_key_b64": crypto_manager.get_public_key_b64(),
        "dct_strength": watermarker.strength,
        "dct_repetition": watermarker.repetition,
    }


@router.post("/keys/rotate")
def rotate_keys(req: RotateKeyRequest):
    if not hmac.compare_digest(req.password, settings.KEY_ROTATION_PASSWORD):
        raise HTTPException(status_code=403, detail="Sandi rotasi kunci salah.")
    crypto_manager.regenerate_keys()
    return {
        "message": "Pasangan kunci Ed25519 berhasil diperbarui.",
        "public_key_b64": crypto_manager.get_public_key_b64(),
    }


@router.post("/keys/generate-user")
def generate_user_keys():
    pair = crypto_manager.generate_user_keypair()
    return {
        "algorithm": "Ed25519",
        **pair,
    }


@router.post("/issue")
def issue_certificate(req: IssueRequest):
    t_start = time.perf_counter()

    cert_data = req.model_dump()
    # 1. Buat SHA-256 hash & Ed25519 signature
    t_sign_start = time.perf_counter()
    crypto_res = crypto_manager.sign_certificate(cert_data)
    t_sign_ms = (time.perf_counter() - t_sign_start) * 1000

    # 2. Render visual sertifikat
    sig_bytes: Optional[bytes] = None
    if req.signature_base64:
        raw_b64 = req.signature_base64.split(",")[-1].strip()
        try:
            sig_bytes = base64.b64decode(raw_b64, validate=True)
        except Exception:
            raise HTTPException(status_code=400, detail="Format tanda tangan visual tidak valid.")

    original_bgr = renderer.render_certificate(cert_data, sig_bytes=sig_bytes)

    # 3. Sisipkan paket biner ke domain frekuensi 2D-DCT
    t_embed_start = time.perf_counter()
    watermarked_bgr, dct_stats = watermarker.embed(original_bgr, crypto_res["binary_packet"])
    t_embed_ms = (time.perf_counter() - t_embed_start) * 1000

    # 4. Hitung metrik kualitas citra (PSNR, SSIM, MSE)
    quality = evaluator.compute_visual_quality(original_bgr, watermarked_bgr)
    total_ms = round((time.perf_counter() - t_start) * 1000, 2)

    # Simpan file output lokal & log database
    safe_filename = f"{req.cert_id.replace('/', '_')}.png"
    cv2.imwrite(str(settings.OUTPUT_DIR / safe_filename), watermarked_bgr)

    insert_certificate_log(
        {
            **cert_data,
            "sha256_hex": crypto_res["sha256_hex"],
            "signature_b64": crypto_res["signature_b64"],
            "psnr_db": quality["psnr_db"],
            "ssim": quality["ssim"],
            "exec_time_ms": total_ms,
        }
    )

    return {
        "status": "issued",
        "certificate": cert_data,
        "cryptography": {
            "sha256_hex": crypto_res["sha256_hex"],
            "signature_b64": crypto_res["signature_b64"],
            "public_key_b64": crypto_res["public_key_b64"],
            "packet_size_bytes": len(crypto_res["binary_packet"]),
        },
        "watermark_stats": dct_stats,
        "metrics": {
            **quality,
            "sign_time_ms": round(t_sign_ms, 2),
            "embed_time_ms": round(t_embed_ms, 2),
            "total_time_ms": total_ms,
        },
        "image_base64": _bgr_to_base64_png(watermarked_bgr),
        "filename": safe_filename,
    }


@router.post("/issue-custom")
async def issue_custom_certificate(
    cert_id: str = Form(...),
    recipient: str = Form(...),
    course: str = Form(...),
    issued_date: str = Form(...),
    certificate_file: UploadFile = File(...),
    signature_file: Optional[UploadFile] = File(None),
    private_key_b64: Optional[str] = Form(None),
    sig_x: float = Form(0.75),
    sig_y: float = Form(0.78),
    sig_width: float = Form(0.22),
):
    t_start = time.perf_counter()

    cert_bytes = await certificate_file.read()
    np_arr = np.frombuffer(cert_bytes, np.uint8)
    original_bgr = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
    if original_bgr is None:
        raise HTTPException(status_code=400, detail="File sertifikat/piagam tidak valid atau gagal dibaca.")

    prepared_bgr = original_bgr
    if signature_file is not None:
        sig_bytes = await signature_file.read()
        if sig_bytes:
            try:
                prepared_bgr = renderer.overlay_signature(
                    original_bgr,
                    sig_bytes,
                    x_ratio=sig_x,
                    y_ratio=sig_y,
                    width_ratio=sig_width,
                )
            except Exception as exc:
                raise HTTPException(
                    status_code=400, detail=f"Gagal memproses gambar tanda tangan: {exc}"
                )

    cert_data = {
        "cert_id": cert_id,
        "recipient": recipient,
        "course": course,
        "issued_date": issued_date,
    }

    t_sign_start = time.perf_counter()
    try:
        crypto_res = crypto_manager.sign_certificate(
            cert_data, private_key_b64=private_key_b64 or None
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    t_sign_ms = (time.perf_counter() - t_sign_start) * 1000

    t_embed_start = time.perf_counter()
    try:
        watermarked_bgr, dct_stats = watermarker.embed(
            prepared_bgr, crypto_res["binary_packet"]
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    t_embed_ms = (time.perf_counter() - t_embed_start) * 1000

    quality = evaluator.compute_visual_quality(prepared_bgr, watermarked_bgr)
    total_ms = round((time.perf_counter() - t_start) * 1000, 2)

    settings.OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    safe_filename = f"{cert_id.replace('/', '_')}.png"
    cv2.imwrite(str(settings.OUTPUT_DIR / safe_filename), watermarked_bgr)

    insert_certificate_log(
        {
            **cert_data,
            "sha256_hex": crypto_res["sha256_hex"],
            "signature_b64": crypto_res["signature_b64"],
            "psnr_db": quality["psnr_db"],
            "ssim": quality["ssim"],
            "exec_time_ms": total_ms,
        }
    )

    return {
        "status": "issued",
        "certificate": cert_data,
        "cryptography": {
            "sha256_hex": crypto_res["sha256_hex"],
            "signature_b64": crypto_res["signature_b64"],
            "public_key_b64": crypto_res["public_key_b64"],
            "packet_size_bytes": len(crypto_res["binary_packet"]),
        },
        "watermark_stats": dct_stats,
        "metrics": {
            **quality,
            "sign_time_ms": round(t_sign_ms, 2),
            "embed_time_ms": round(t_embed_ms, 2),
            "total_time_ms": total_ms,
        },
        "image_base64": _bgr_to_base64_png(watermarked_bgr),
        "filename": safe_filename,
    }


@router.post("/verify")
async def verify_certificate(
    file: UploadFile = File(...),
    public_key_b64: Optional[str] = Form(None),
):
    t_start = time.perf_counter()
    contents = await file.read()
    np_arr = np.frombuffer(contents, np.uint8)
    image_bgr = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

    if image_bgr is None:
        raise HTTPException(status_code=400, detail="File gambar tidak valid atau gagal dibaca.")

    # Ekstrak watermark secara blind dari 2D-DCT
    extracted_packet = watermarker.extract(image_bgr)
    try:
        verification = crypto_manager.verify_packet(
            extracted_packet, public_key_b64=public_key_b64 or None
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    verify_time_ms = round((time.perf_counter() - t_start) * 1000, 2)

    used_pub_key = (
        public_key_b64.strip()
        if public_key_b64 and public_key_b64.strip()
        else crypto_manager.get_public_key_b64()
    )

    return {
        **verification,
        "verify_time_ms": verify_time_ms,
        "public_key_b64": used_pub_key,
    }


@router.post("/simulate-attack")
async def simulate_attack(
    file: UploadFile = File(...),
    attack_type: str = Form(...),
    param: Optional[float] = Form(0),
):
    """
    Menguji ketahanan (Robustness) sertifikat terhadap kompresi JPEG, noise, resizing,
    atau pemalsuan visual dan menghitung BER (Bit Error Rate).
    """
    contents = await file.read()
    np_arr = np.frombuffer(contents, np.uint8)
    original_wm_bgr = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

    if original_wm_bgr is None:
        raise HTTPException(status_code=400, detail="File gambar tidak valid.")

    # Ekstrak paket referensi sebelum diserang
    ref_packet = watermarker.extract(original_wm_bgr)

    # Terapkan serangan
    attacked_bgr, attack_label = evaluator.apply_attack(original_wm_bgr, attack_type, param or 0)
    quality_after = evaluator.compute_visual_quality(original_wm_bgr, attacked_bgr)

    # Ekstrak ulang setelah serangan & verifikasi Ed25519
    extracted_after = watermarker.extract(attacked_bgr)
    ber_stats = evaluator.compute_ber(ref_packet, extracted_after)
    verify_after = crypto_manager.verify_packet(extracted_after)

    return {
        "attack_label": attack_label,
        "visual_degradation": quality_after,
        "ber_metrics": ber_stats,
        "verification_after_attack": verify_after,
        "attacked_image_base64": _bgr_to_base64_png(attacked_bgr),
    }


@router.get("/history")
def get_history():
    return {"items": fetch_certificate_logs(limit=20)}