import base64
import hashlib
import json
import os
import struct
from pathlib import Path
from typing import Tuple, Dict, Any, Optional

from nacl.signing import SigningKey, VerifyKey
from nacl.exceptions import BadSignatureError

from app.config import settings


class Ed25519Manager:
    REQUIRED_FIELDS = ("cert_id", "recipient", "course", "issued_date")

    def __init__(self):
        self.priv_path: Path = settings.KEYS_DIR / "private.key"
        self.pub_path: Path = settings.KEYS_DIR / "public.key"
        self.signing_key, self.verify_key = self._load_or_generate_keys()

    def _load_or_generate_keys(self) -> Tuple[SigningKey, VerifyKey]:
        # 1. Prioritaskan environment variable (berguna untuk cloud deployment)
        if settings.ED25519_PRIVATE_KEY_B64:
            raw_priv = base64.b64decode(
                settings.ED25519_PRIVATE_KEY_B64.strip(), validate=True
            )
            sk = SigningKey(raw_priv)
            return sk, sk.verify_key

        # 2. Baca dari volume lokal jika private.key sudah ada (jangan timpa hanya karena public.key hilang)
        if self.priv_path.exists():
            raw_priv = base64.b64decode(
                self.priv_path.read_text(encoding="utf-8").strip(), validate=True
            )
            sk = SigningKey(raw_priv)
            vk = sk.verify_key
            if not self.pub_path.exists():
                self.pub_path.write_text(
                    base64.b64encode(bytes(vk)).decode("utf-8"), encoding="utf-8"
                )
            return sk, vk

        # 3. Generate pasangan kunci baru
        return self.regenerate_keys()

    def regenerate_keys(self) -> Tuple[SigningKey, VerifyKey]:
        self.priv_path.parent.mkdir(parents=True, exist_ok=True)
        sk = SigningKey.generate()
        vk = sk.verify_key

        self.priv_path.write_text(
            base64.b64encode(bytes(sk)).decode("utf-8"), encoding="utf-8"
        )
        try:
            os.chmod(self.priv_path, 0o600)
        except OSError:
            pass

        self.pub_path.write_text(
            base64.b64encode(bytes(vk)).decode("utf-8"), encoding="utf-8"
        )

        self.signing_key = sk
        self.verify_key = vk
        return sk, vk

    def get_public_key_b64(self) -> str:
        return base64.b64encode(bytes(self.verify_key)).decode("utf-8")

    @staticmethod
    def generate_user_keypair() -> Dict[str, str]:
        """Menghasilkan pasangan kunci Ed25519 baru untuk pengguna (tanpa mengubah kunci server)."""
        sk = SigningKey.generate()
        vk = sk.verify_key
        return {
            "private_key_b64": base64.b64encode(bytes(sk)).decode("utf-8"),
            "public_key_b64": base64.b64encode(bytes(vk)).decode("utf-8"),
        }

    @staticmethod
    def _parse_signing_key(private_key_b64: str) -> SigningKey:
        try:
            raw = base64.b64decode(private_key_b64.strip(), validate=True)
            return SigningKey(raw)
        except Exception as exc:
            raise ValueError("Format Private Key Ed25519 (Base64) tidak valid.") from exc

    @staticmethod
    def _parse_verify_key(public_key_b64: str) -> VerifyKey:
        try:
            raw = base64.b64decode(public_key_b64.strip(), validate=True)
            return VerifyKey(raw)
        except Exception as exc:
            raise ValueError("Format Public Key Ed25519 (Base64) tidak valid.") from exc

    @classmethod
    def _normalize_cert_data(cls, cert_data: Dict[str, Any]) -> Dict[str, str]:
        return {
            field: str(cert_data[field]).strip()
            for field in cls.REQUIRED_FIELDS
        }

    @classmethod
    def canonicalize_payload(cls, cert_data: Dict[str, Any]) -> bytes:
        """
        Mengubah metadata sertifikat menjadi string JSON deterministik
        lalu menghitung hash SHA-256 (32 bytes).
        """
        normalized = cls._normalize_cert_data(cert_data)
        canonical_json = json.dumps(
            normalized, separators=(",", ":"), sort_keys=True, ensure_ascii=False
        )
        return hashlib.sha256(canonical_json.encode("utf-8")).digest()

    def sign_certificate(
        self, cert_data: Dict[str, Any], private_key_b64: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Menghasilkan SHA-256 digest dan signature Ed25519 (64 bytes),
        serta menyusun paket biner siap sisip ke DCT.
        """
        signing_key = (
            self._parse_signing_key(private_key_b64)
            if private_key_b64 and private_key_b64.strip()
            else self.signing_key
        )
        verify_key = signing_key.verify_key

        normalized = self._normalize_cert_data(cert_data)
        digest = self.canonicalize_payload(normalized)
        signed = signing_key.sign(digest)
        signature = signed.signature  # 64 bytes

        # Serialisasi metadata sebagai JSON ringkas agar aman terhadap karakter khusus (termasuk '|')
        meta_bytes = json.dumps(
            normalized, separators=(",", ":"), sort_keys=True, ensure_ascii=False
        ).encode("utf-8")

        # Struktur paket biner:
        # [Magic Header: 2B 'CT'] + [Panjang Meta: 2B uint16] + [Meta Bytes] + [Signature: 64B]
        packet = b"CT" + struct.pack(">H", len(meta_bytes)) + meta_bytes + signature

        return {
            "sha256_hex": digest.hex(),
            "signature_b64": base64.b64encode(signature).decode("utf-8"),
            "public_key_b64": base64.b64encode(bytes(verify_key)).decode("utf-8"),
            "binary_packet": packet,
            "packet_bits_len": len(packet) * 8,
        }

    def verify_packet(
        self, packet: bytes, public_key_b64: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Memvalidasi header paket biner hasil ekstraksi DCT dan memverifikasi
        tanda tangan digital Ed25519 menggunakan Public Key.
        """
        try:
            verify_key = (
                self._parse_verify_key(public_key_b64)
                if public_key_b64 and public_key_b64.strip()
                else self.verify_key
            )
            if len(packet) < 68 or packet[:2] != b"CT":
                return {
                    "is_valid": False,
                    "reason": "Header watermark tidak ditemukan atau rusak parah.",
                    "extracted_data": None,
                }

            meta_len = struct.unpack(">H", packet[2:4])[0]
            expected_total = 4 + meta_len + 64
            if len(packet) < expected_total:
                return {
                    "is_valid": False,
                    "reason": "Panjang payload watermark tidak lengkap.",
                    "extracted_data": None,
                }

            meta_bytes = packet[4 : 4 + meta_len]
            signature = packet[4 + meta_len : expected_total]

            parsed = json.loads(meta_bytes.decode("utf-8"))
            if not isinstance(parsed, dict) or not all(
                k in parsed and isinstance(parsed[k], str) for k in self.REQUIRED_FIELDS
            ):
                return {
                    "is_valid": False,
                    "reason": "Format metadata sertifikat di dalam watermark korup.",
                    "extracted_data": None,
                }

            cert_data = self._normalize_cert_data(parsed)
            digest = self.canonicalize_payload(cert_data)
            verify_key.verify(digest, signature)

            return {
                "is_valid": True,
                "reason": "Tanda tangan digital Ed25519 valid & watermark utuh.",
                "extracted_data": cert_data,
                "sha256_hex": digest.hex(),
            }

        except BadSignatureError:
            return {
                "is_valid": False,
                "reason": "Signature tidak cocok! Data sertifikat telah dimodifikasi atau kunci tidak sah.",
                "extracted_data": None,
            }
        except Exception as exc:
            return {
                "is_valid": False,
                "reason": f"Gagal mendekode watermark: {str(exc)}",
                "extracted_data": None,
            }