"""PDF and TXT resume text extraction with strict validation and bilingual error messages."""

from __future__ import annotations

from pathlib import Path
import fitz  # PyMuPDF
from fastapi import HTTPException, UploadFile

from backend.config import ALLOWED_EXTENSIONS, MAX_UPLOAD_SIZE_BYTES
from backend.schemas import SupportedLang


def _msg(lang: SupportedLang, zh: str, en: str) -> str:
    return en if lang == "en" else zh


async def extract_text_from_upload(
    upload_file: UploadFile,
    lang: SupportedLang = "zh",
) -> str:
    """Validate and extract plain text from an uploaded .pdf or .txt resume."""
    filename = (upload_file.filename or "").strip()
    ext = Path(filename).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=_msg(
                lang,
                "仅支持上传 .pdf 或 .txt 格式的简历文件。",
                "Only .pdf or .txt resume files are supported.",
            ),
        )

    raw_bytes = await upload_file.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=400,
            detail=_msg(
                lang,
                "上传的简历文件为空，请检查文件后重新上传。",
                "The uploaded resume file is empty. Please select a valid file.",
            ),
        )

    if len(raw_bytes) > MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=400,
            detail=_msg(
                lang,
                "简历文件大小超过 10 MB 限制，请压缩后重新上传。",
                "Resume file exceeds the 10 MB size limit. Please compress it and try again.",
            ),
        )

    if ext == ".txt":
        text = _decode_text_bytes(raw_bytes)
        if not text.strip():
            raise HTTPException(
                status_code=400,
                detail=_msg(
                    lang,
                    "文本文件内容为空，无法进行真实性核验。",
                    "The text file has no readable content.",
                ),
            )
        return text.strip()

    return _extract_pdf_bytes(raw_bytes, lang=lang)


def _decode_text_bytes(raw_bytes: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-8", "gb18030", "gbk"):
        try:
            return raw_bytes.decode(encoding)
        except UnicodeDecodeError:
            continue
    return raw_bytes.decode("utf-8", errors="replace")


def _extract_pdf_bytes(raw_bytes: bytes, lang: SupportedLang = "zh") -> str:
    try:
        doc = fitz.open(stream=raw_bytes, filetype="pdf")
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=_msg(
                lang,
                "无法解析该 PDF 文件，文件可能已损坏或格式异常。",
                "Unable to parse this PDF file. It may be corrupted or invalid.",
            ),
        ) from exc

    try:
        if doc.is_encrypted:
            if not doc.authenticate(""):
                raise HTTPException(
                    status_code=400,
                    detail=_msg(
                        lang,
                        "该 PDF 文件已加密保护，请先解除密码后再上传，或直接粘贴简历文本。",
                        "This PDF file is password-protected. Unlock it first or paste the resume text directly.",
                    ),
                )

        pages_text: list[str] = []
        for page in doc:
            page_text = page.get_text("text")
            if page_text:
                pages_text.append(page_text.strip())

        full_text = "\n\n".join(part for part in pages_text if part).strip()
        if not full_text:
            raise HTTPException(
                status_code=400,
                detail=_msg(
                    lang,
                    "未能从 PDF 中提取到有效文字（可能是纯图片扫描件），请粘贴简历文本或上传文字版 PDF。",
                    "No selectable text was found in this PDF (it may be a scanned image). Please paste the text or upload a text-based PDF.",
                ),
            )
        return full_text
    finally:
        doc.close()
