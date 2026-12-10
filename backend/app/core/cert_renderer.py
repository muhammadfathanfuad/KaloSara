from pathlib import Path
from typing import Dict, Any

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from app.config import settings


class CertificateRenderer:
    WIDTH = 1200
    HEIGHT = 848  # Kelipatan 8 agar selaras dengan grid blok 8x8 DCT

    def __init__(self):
        self.default_template = settings.TEMPLATES_DIR / "template.png"

    def _create_base_canvas(self) -> Image.Image:
        """Membuat desain sertifikat akademis formal jika template kustom belum ada."""
        if self.default_template.exists():
            img = Image.open(self.default_template).convert("RGB")
            return img.resize((self.WIDTH, self.HEIGHT), Image.Resampling.LANCZOS)

        img = Image.new("RGB", (self.WIDTH, self.HEIGHT), color=(250, 248, 242))
        draw = ImageDraw.Draw(img)

        # Bingkai ganda klasik
        draw.rectangle([28, 28, self.WIDTH - 28, self.HEIGHT - 28], outline=(24, 54, 97), width=6)
        draw.rectangle([42, 42, self.WIDTH - 42, self.HEIGHT - 42], outline=(184, 142, 58), width=2)

        # Ornamen sudut sederhana
        corner_size = 36
        for cx, cy in [(42, 42), (self.WIDTH - 42 - corner_size, 42),
                       (42, self.HEIGHT - 42 - corner_size),
                       (self.WIDTH - 42 - corner_size, self.HEIGHT - 42 - corner_size)]:
            draw.rectangle([cx, cy, cx + corner_size, cy + corner_size], outline=(24, 54, 97), width=2)

        return img

    @staticmethod
    def _load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
        candidates = [
            "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf",
        ]
        for path in candidates:
            if Path(path).exists():
                return ImageFont.truetype(path, size=size)
        return ImageFont.load_default()

    def render_certificate(self, cert_data: Dict[str, Any]) -> np.ndarray:
        """
        Merender teks sertifikat ke kanvas dan mengembalikan array BGR (OpenCV)
        yang siap disisipi watermark 2D-DCT.
        """
        canvas = self._create_base_canvas()
        draw = ImageDraw.Draw(canvas)

        font_header = self._load_font(44, bold=True)
        font_sub = self._load_font(20, bold=False)
        font_name = self._load_font(48, bold=True)
        font_course = self._load_font(28, bold=True)
        font_meta = self._load_font(18, bold=False)

        cx = self.WIDTH // 2

        draw.text((cx, 130), "SERTIFIKAT KOMPETENSI", fill=(24, 54, 97), font=font_header, anchor="mm")
        draw.text((cx, 180), f"Nomor Registrasi: {cert_data['cert_id']}", fill=(100, 100, 100), font=font_meta, anchor="mm")

        draw.line([(280, 215), (self.WIDTH - 280, 215)], fill=(184, 142, 58), width=2)
        draw.text((cx, 265), "Diberikan dengan hormat kepada:", fill=(60, 60, 60), font=font_sub, anchor="mm")

        # Nama Penerima
        draw.text((cx, 345), cert_data["recipient"], fill=(15, 23, 42), font=font_name, anchor="mm")
        draw.line([(220, 385), (self.WIDTH - 220, 385)], fill=(24, 54, 97), width=2)

        draw.text((cx, 440), "Atas keberhasilannya menyelesaikan program pelatihan & evaluasi:", fill=(60, 60, 60), font=font_sub, anchor="mm")
        draw.text((cx, 495), cert_data["course"], fill=(24, 54, 97), font=font_course, anchor="mm")

        draw.text((cx, 575), f"Diterbitkan pada tanggal: {cert_data['issued_date']}", fill=(75, 85, 99), font=font_meta, anchor="mm")

        # Footer tanda tangan
        draw.line([(220, 710), (470, 710)], fill=(60, 60, 60), width=1)
        draw.text((345, 735), "Ketua Program Studi", fill=(60, 60, 60), font=font_meta, anchor="mm")

        draw.line([(self.WIDTH - 470, 710), (self.WIDTH - 220, 710)], fill=(60, 60, 60), width=1)
        draw.text((self.WIDTH - 345, 735), "Otoritas Penerbit Digital (Ed25519)", fill=(60, 60, 60), font=font_meta, anchor="mm")

        rgb_array = np.array(canvas)
        return cv2.cvtColor(rgb_array, cv2.COLOR_RGB2BGR)