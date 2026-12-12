import textwrap
from io import BytesIO
from pathlib import Path
from typing import Dict, Any, Optional

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from app.config import settings


class CertificateRenderer:
    WIDTH = 1200
    HEIGHT = 848  # Kelipatan 8 agar selaras dengan grid blok 8x8 DCT

    def __init__(self):
        self.default_template = settings.TEMPLATES_DIR / "template.png"
        self.builtin_template = Path(__file__).resolve().parent.parent / "assets" / "template_geometri.png"

    def _create_base_canvas(self) -> Image.Image:
        """Memuat desain sertifikat geometri biru-emas atau fallback kanvas."""
        for tpl_path in (self.default_template, self.builtin_template):
            if tpl_path.exists():
                img = Image.open(tpl_path).convert("RGB")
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
    def _load_font(size: int, bold: bool = False, italic: bool = False) -> ImageFont.FreeTypeFont:
        if bold and italic:
            candidates = [
                "/usr/share/fonts/truetype/dejavu/DejaVuSerif-BoldItalic.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
            ]
        elif italic:
            candidates = [
                "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf",
                "/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
            ]
        elif bold:
            candidates = [
                "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
                "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
            ]
        else:
            candidates = [
                "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
                "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf",
            ]
        for path in candidates:
            if Path(path).exists():
                return ImageFont.truetype(path, size=size)
        return ImageFont.load_default(size=size)

    def render_certificate(
        self, cert_data: Dict[str, Any], sig_bytes: Optional[bytes] = None
    ) -> np.ndarray:
        """
        Merender field modular sertifikat ke template geometri biru-emas dan
        mengembalikan array BGR (OpenCV) yang siap disisipi watermark 2D-DCT.
        """
        canvas = self._create_base_canvas()
        draw = ImageDraw.Draw(canvas)

        font_body = self._load_font(25)
        font_chair = self._load_font(25, bold=True)
        font_id = self._load_font(14)

        cx = self.WIDTH // 2

        # 1. Nama Peserta (di atas ornamen garis emas, auto-fit agar tidak menabrak medali)
        recipient = str(cert_data.get("recipient", "")).strip()
        name_size = 66
        font_name = self._load_font(name_size, italic=True)
        while name_size > 40 and draw.textlength(recipient, font=font_name) > 760:
            name_size -= 4
            font_name = self._load_font(name_size, italic=True)
        draw.text((cx, 385), recipient, fill=(15, 23, 42), font=font_name, anchor="mm")

        # 2. Paragraf Modular (Judul Program, Penyelenggara, Tanggal)
        course = str(cert_data.get("course", "")).strip()
        organizer = str(cert_data.get("organizer", "Panitia Penyelenggara")).strip() or "Panitia Penyelenggara"
        issued_date = str(cert_data.get("issued_date", "")).strip()

        paragraph = (
            f"Atas partisipasinya sebagai peserta {course} yang diselenggarakan "
            f"oleh {organizer} pada tanggal {issued_date}"
        )
        lines = textwrap.wrap(paragraph, width=58)[:3]
        start_y = 505 if len(lines) == 3 else 522
        for idx, line in enumerate(lines):
            draw.text((cx, start_y + idx * 36), line, fill=(30, 41, 59), font=font_body, anchor="mm")

        # 3. Area Panitia & Ketua Panitia
        chairman_name = str(cert_data.get("chairman_name", "Ketua Panitia")).strip() or "Ketua Panitia"
        draw.text((cx, 648), "Panitia Pelaksana,", fill=(30, 41, 59), font=font_body, anchor="mm")
        draw.text((cx, 758), chairman_name, fill=(15, 23, 42), font=font_chair, anchor="mm")

        # 4. Nomor Registrasi Sertifikat di sudut kanan bawah
        cert_id = str(cert_data.get("cert_id", "")).strip()
        if cert_id:
            draw.text((1110, 790), f"No: {cert_id}", fill=(100, 116, 139), font=font_id, anchor="rm")

        rgb_array = np.array(canvas)
        bgr = cv2.cvtColor(rgb_array, cv2.COLOR_RGB2BGR)

        if sig_bytes:
            bgr = self.overlay_signature(
                bgr,
                sig_bytes,
                x_ratio=0.50,
                y_ratio=0.83,
                width_ratio=0.16,
            )

        return bgr

    @staticmethod
    def overlay_signature(
        base_bgr: np.ndarray,
        sig_bytes: bytes,
        x_ratio: float = 0.72,
        y_ratio: float = 0.78,
        width_ratio: float = 0.22,
    ) -> np.ndarray:
        """
        Menempelkan gambar tanda tangan visual di atas citra sertifikat/piagam
        menggunakan alpha compositing sebelum penyisipan watermark 2D-DCT.
        """
        base_rgb = cv2.cvtColor(base_bgr, cv2.COLOR_BGR2RGB)
        base_img = Image.fromarray(base_rgb).convert("RGBA")
        sig_img = Image.open(BytesIO(sig_bytes)).convert("RGBA")

        # Jika gambar TTD tidak memiliki kanal transparan (mis. JPG/PNG berlatar putih),
        # ubah piksel putih polos menjadi transparan agar menyatu dengan dokumen.
        sig_arr = np.array(sig_img)
        if sig_arr[:, :, 3].min() == 255:
            white_mask = (
                (sig_arr[:, :, 0] > 235)
                & (sig_arr[:, :, 1] > 235)
                & (sig_arr[:, :, 2] > 235)
            )
            sig_arr[white_mask, 3] = 0
            sig_img = Image.fromarray(sig_arr, mode="RGBA")

        base_w, base_h = base_img.size
        target_w = max(40, int(base_w * min(max(width_ratio, 0.05), 0.6)))
        aspect = sig_img.height / max(sig_img.width, 1)
        target_h = max(20, int(target_w * aspect))
        if target_h > int(base_h * 0.35):
            target_h = int(base_h * 0.35)
            target_w = max(40, int(target_h / max(aspect, 1e-6)))

        sig_resized = sig_img.resize((target_w, target_h), Image.Resampling.LANCZOS)

        cx = int(base_w * min(max(x_ratio, 0.05), 0.95))
        cy = int(base_h * min(max(y_ratio, 0.05), 0.95))
        paste_x = max(0, min(base_w - target_w, cx - target_w // 2))
        paste_y = max(0, min(base_h - target_h, cy - target_h // 2))

        base_img.alpha_composite(sig_resized, dest=(paste_x, paste_y))
        merged_rgb = np.array(base_img.convert("RGB"))
        return cv2.cvtColor(merged_rgb, cv2.COLOR_RGB2BGR)