import math
from typing import Dict, Any, Tuple, Optional

import cv2
import numpy as np
from skimage.metrics import peak_signal_noise_ratio, structural_similarity


class WatermarkEvaluator:
    @staticmethod
    def compute_visual_quality(original_bgr: np.ndarray, watermarked_bgr: np.ndarray) -> Dict[str, Optional[float]]:
        """Menghitung MSE, PSNR (dB), dan SSIM antara citra asli dan citra ber-watermark."""
        mse = float(np.mean((original_bgr.astype(np.float64) - watermarked_bgr.astype(np.float64)) ** 2))
        psnr = float(peak_signal_noise_ratio(original_bgr, watermarked_bgr, data_range=255))
        ssim = float(
            structural_similarity(
                original_bgr, watermarked_bgr, channel_axis=2, data_range=255
            )
        )
        return {
            "mse": round(mse, 4) if math.isfinite(mse) else 0.0,
            "psnr_db": round(psnr, 2) if math.isfinite(psnr) else None,
            "ssim": round(ssim, 4) if math.isfinite(ssim) else 1.0,
        }

    @staticmethod
    def compute_ber(original_bytes: bytes, extracted_bytes: bytes) -> Dict[str, Any]:
        """Menghitung Bit Error Rate (BER) dalam persentase dan jumlah bit salah."""
        if not original_bytes:
            return {"ber_percent": 100.0, "bit_errors": 0, "total_bits": 0}

        orig_bits = np.unpackbits(np.frombuffer(original_bytes, dtype=np.uint8))
        total_bits = len(orig_bits)

        if not extracted_bytes:
            return {"ber_percent": 100.0, "bit_errors": total_bits, "total_bits": total_bits}

        ext_bits = np.unpackbits(np.frombuffer(extracted_bytes, dtype=np.uint8))

        # Samakan panjang array untuk perbandingan bit-per-bit
        min_len = min(len(orig_bits), len(ext_bits))
        mismatches = int(np.sum(orig_bits[:min_len] != ext_bits[:min_len]))
        mismatches += abs(len(orig_bits) - len(ext_bits))

        ber_percent = round((mismatches / total_bits) * 100.0, 4)
        return {
            "ber_percent": ber_percent,
            "bit_errors": mismatches,
            "total_bits": total_bits,
        }

    @staticmethod
    def apply_attack(image_bgr: np.ndarray, attack_type: str, param: float = 0) -> Tuple[np.ndarray, str]:
        """Menerapkan simulasi serangan terhadap citra sertifikat ber-watermark."""
        h, w, _ = image_bgr.shape

        if attack_type == "jpeg":
            quality = int(param) if param > 0 else 80
            encode_param = [int(cv2.IMWRITE_JPEG_QUALITY), quality]
            _, enc_img = cv2.imencode(".jpg", image_bgr, encode_param)
            attacked = cv2.imdecode(enc_img, cv2.IMREAD_COLOR)
            return attacked, f"Kompresi JPEG (Quality={quality}%)"

        elif attack_type == "gaussian_noise":
            sigma = float(param) if param > 0 else 5.0
            rng = np.random.default_rng(42)
            noise = rng.normal(0, sigma, image_bgr.shape)
            attacked = np.clip(image_bgr.astype(np.float64) + noise, 0, 255).astype(np.uint8)
            return attacked, f"Gaussian Noise (sigma={sigma})"

        elif attack_type == "resize":
            scale = float(param) if 0.1 <= param <= 1.5 else 0.75
            down = cv2.resize(image_bgr, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
            attacked = cv2.resize(down, (w, h), interpolation=cv2.INTER_CUBIC)
            return attacked, f"Resizing ({int(scale * 100)}% lalu kembali ke 100%)"

        elif attack_type == "tamper_visual":
            # Simulasi pemalsuan visual: menimpa area nama peserta dengan teks lain
            attacked = image_bgr.copy()
            cv2.rectangle(attacked, (300, 305), (900, 380), (250, 248, 242), -1)
            cv2.putText(
                attacked,
                "NAMA PALSU MODIFIKASI",
                (340, 355),
                cv2.FONT_HERSHEY_SIMPLEX,
                1.1,
                (20, 20, 20),
                3,
            )
            return attacked, "Pemalsuan Visual (Penimpaan Area Nama)"

        return image_bgr.copy(), "Tanpa Serangan (Original Watermarked)"