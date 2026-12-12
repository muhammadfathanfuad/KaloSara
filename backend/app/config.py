from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    KEYS_DIR: Path = Path("/app/storage/keys")
    TEMPLATES_DIR: Path = Path("/app/storage/templates")
    OUTPUT_DIR: Path = Path("/app/storage/output")
    DB_PATH: Path = Path("/app/storage/db/certificates.db")

    ED25519_PRIVATE_KEY_B64: str = ""
    KEY_ROTATION_PASSWORD: str = "1sampai4"

    # Kekuatan kuantisasi DCT (semakin besar = semakin tahan kompresi, PSNR sedikit turun)
    DCT_STRENGTH: float = 28.0
    # Redundansi bit (Majority Voting) untuk menekan Bit Error Rate (BER)
    DCT_REPETITION: int = 3

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    def ensure_storage_dirs(self) -> None:
        """Memastikan seluruh direktori storage tersedia sebelum digunakan."""
        for folder in (
            self.KEYS_DIR,
            self.TEMPLATES_DIR,
            self.OUTPUT_DIR,
            self.DB_PATH.parent,
        ):
            folder.mkdir(parents=True, exist_ok=True)


settings = Settings()
