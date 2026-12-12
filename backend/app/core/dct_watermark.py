import struct
from typing import Tuple, List

import cv2
import numpy as np
from scipy.fftpack import dct, idct

from app.config import settings


class DCTWatermarker:
    # Pasangan koordinat frekuensi menengah (mid-frequency) dalam blok 8x8 DCT
    POS_1 = (4, 1)
    POS_2 = (3, 2)
    MAX_PAYLOAD_BYTES = 2048
    DEFAULT_SEED = 20260401

    def __init__(
        self,
        strength: float = settings.DCT_STRENGTH,
        repetition: int = settings.DCT_REPETITION,
        seed: int = DEFAULT_SEED,
    ):
        if strength <= 0:
            raise ValueError("strength harus lebih besar dari 0.")
        if repetition < 1:
            raise ValueError("repetition minimal 1.")
        self.strength = strength
        self.repetition = repetition
        self.seed = seed

    @staticmethod
    def _ensure_bgr(image: np.ndarray) -> np.ndarray:
        """Memastikan citra input bertipe 3-channel BGR."""
        if image.ndim == 2:
            return cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
        if image.ndim == 3 and image.shape[2] == 4:
            return cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)
        if image.ndim == 3 and image.shape[2] == 3:
            return image
        raise ValueError(f"Format dimensi citra tidak didukung: {image.shape}")

    def _block_order(self, blocks_h: int, blocks_w: int) -> np.ndarray:
        """Menghasilkan urutan indeks blok deterministik agar bit tersebar merata."""
        total_blocks = blocks_h * blocks_w
        return np.random.default_rng(self.seed).permutation(total_blocks)

    @staticmethod
    def _dct2(block: np.ndarray) -> np.ndarray:
        return dct(dct(block.T, norm="ortho").T, norm="ortho")

    @staticmethod
    def _idct2(block: np.ndarray) -> np.ndarray:
        return idct(idct(block.T, norm="ortho").T, norm="ortho")

    def _bytes_to_bits(self, data: bytes) -> List[int]:
        bits = []
        for byte in data:
            for i in range(7, -1, -1):
                bit = (byte >> i) & 1
                bits.extend([bit] * self.repetition)
        return bits

    def _bits_to_bytes(self, raw_bits: List[int]) -> bytes:
        # Majority voting untuk setiap grup pengulangan bit
        decoded_bits = []
        for i in range(0, len(raw_bits) - self.repetition + 1, self.repetition):
            chunk = raw_bits[i : i + self.repetition]
            decoded_bits.append(1 if sum(chunk) > (self.repetition / 2) else 0)

        out = bytearray()
        for i in range(0, len(decoded_bits) - 7, 8):
            byte_val = 0
            for b in decoded_bits[i : i + 8]:
                byte_val = (byte_val << 1) | b
            out.append(byte_val)
        return bytes(out)

    def _read_bits_from_blocks(
        self, y_channel: np.ndarray, blocks_w: int, block_indices: np.ndarray
    ) -> List[int]:
        r1, c1 = self.POS_1
        r2, c2 = self.POS_2
        bits: List[int] = []
        for idx in block_indices:
            by, bx = divmod(int(idx), blocks_w)
            block = y_channel[by * 8 : (by + 1) * 8, bx * 8 : (bx + 1) * 8] - 128.0
            coeff = self._dct2(block)
            bits.append(1 if coeff[r1, c1] >= coeff[r2, c2] else 0)
        return bits

    def embed(self, image_bgr: np.ndarray, payload_bytes: bytes) -> Tuple[np.ndarray, dict]:
        """
        Menyisipkan payload_bytes ke dalam kanal Y (luminansi) gambar menggunakan
        2D-DCT blok 8x8 secara blind.
        """
        if not payload_bytes or len(payload_bytes) > self.MAX_PAYLOAD_BYTES:
            raise ValueError(
                f"Ukuran payload harus antara 1 dan {self.MAX_PAYLOAD_BYTES} byte."
            )

        bgr = self._ensure_bgr(image_bgr)
        h, w, _ = bgr.shape
        blocks_h = h // 8
        blocks_w = w // 8
        total_blocks = blocks_h * blocks_w

        # Prepend 2 byte panjang paket agar ekstraktor tahu batas pembacaan bit
        framed_payload = struct.pack(">H", len(payload_bytes)) + payload_bytes
        bits = self._bytes_to_bits(framed_payload)

        if len(bits) > total_blocks:
            raise ValueError(
                f"Kapasitas gambar tidak mencukupi: butuh {len(bits)} blok 8x8, "
                f"tersedia {total_blocks} blok."
            )

        ycrcb = cv2.cvtColor(bgr, cv2.COLOR_BGR2YCrCb).astype(np.float64)
        y_channel = ycrcb[:, :, 0]

        r1, c1 = self.POS_1
        r2, c2 = self.POS_2
        order = self._block_order(blocks_h, blocks_w)

        for bit_idx, target_bit in enumerate(bits):
            by, bx = divmod(int(order[bit_idx]), blocks_w)
            y0, y1 = by * 8, (by + 1) * 8
            x0, x1 = bx * 8, (bx + 1) * 8

            block = y_channel[y0:y1, x0:x1] - 128.0
            # Iterasi kompensasi clipping [0, 255] agar selisih koefisien bertahan
            # pada area kontras tinggi (teks hitam di atas kertas putih).
            for _ in range(4):
                coeff = self._dct2(block)
                c_a = coeff[r1, c1]
                c_b = coeff[r2, c2]
                gap = (c_a - c_b) if target_bit == 1 else (c_b - c_a)
                if gap >= self.strength:
                    break

                diff = (self.strength - gap) / 2.0 + 1.5
                if target_bit == 1:
                    coeff[r1, c1] = c_a + diff
                    coeff[r2, c2] = c_b - diff
                else:
                    coeff[r1, c1] = c_a - diff
                    coeff[r2, c2] = c_b + diff

                reconstructed = self._idct2(coeff) + 128.0
                clipped = np.clip(reconstructed, 0, 255)
                block = clipped - 128.0

            y_channel[y0:y1, x0:x1] = block + 128.0

        ycrcb[:, :, 0] = y_channel
        watermarked_bgr = cv2.cvtColor(
            np.clip(np.rint(ycrcb), 0, 255).astype(np.uint8), cv2.COLOR_YCrCb2BGR
        )

        stats = {
            "total_blocks_available": total_blocks,
            "blocks_used": len(bits),
            "capacity_usage_percent": round((len(bits) / total_blocks) * 100, 2),
        }
        return watermarked_bgr, stats

    def extract(self, image_bgr: np.ndarray) -> bytes:
        """
        Mengekstrak kembali payload biner secara blind dari citra ber-watermark.
        """
        bgr = self._ensure_bgr(image_bgr)
        h, w, _ = bgr.shape
        blocks_h = h // 8
        blocks_w = w // 8
        total_blocks = blocks_h * blocks_w

        header_raw_bits_needed = 16 * self.repetition
        if total_blocks < header_raw_bits_needed:
            return b""

        ycrcb = cv2.cvtColor(bgr, cv2.COLOR_BGR2YCrCb).astype(np.float64)
        y_channel = ycrcb[:, :, 0]
        order = self._block_order(blocks_h, blocks_w)

        # Baca header panjang terlebih dahulu (2 byte = 16 bit * repetition)
        raw_header_bits = self._read_bits_from_blocks(
            y_channel, blocks_w, order[:header_raw_bits_needed]
        )
        header_bytes = self._bits_to_bytes(raw_header_bits)
        if len(header_bytes) < 2:
            return b""

        payload_len = struct.unpack(">H", header_bytes)[0]
        if payload_len == 0 or payload_len > self.MAX_PAYLOAD_BYTES:
            return b""

        payload_raw_bits_needed = payload_len * 8 * self.repetition
        payload_indices = order[
            header_raw_bits_needed : header_raw_bits_needed + payload_raw_bits_needed
        ]
        payload_raw_bits = self._read_bits_from_blocks(
            y_channel, blocks_w, payload_indices
        )
        return self._bits_to_bytes(payload_raw_bits)