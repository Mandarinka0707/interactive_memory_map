from datetime import datetime
from io import BytesIO
from math import isfinite

from fastapi import HTTPException
from PIL import Image, ImageOps
from PIL.ExifTags import IFD

LIMIT = 10 * 1024 * 1024


def degrees(values, ref, positive, negative, limit):
    d, m, s = map(float, values)
    number = d + m / 60 + s / 3600
    if (
        ref not in (positive, negative)
        or not isfinite(number)
        or not (d >= 0 and 0 <= m < 60 and 0 <= s < 60 and number <= limit)
    ):
        raise ValueError
    return -number if ref == negative else number


def metadata(image):
    result = {}
    exif = image.getexif()
    try:
        nested = exif.get_ifd(IFD.Exif)
        raw = nested.get(36867) or exif.get(36867) or nested.get(36868) or exif.get(306)
        if raw:
            result["taken"] = datetime.strptime(raw[:10], "%Y:%m:%d").date().isoformat()
    except (ValueError, TypeError, KeyError):
        pass
    try:
        gps = exif.get_ifd(IFD.GPSInfo)
        lat = degrees(gps[2], gps[1], "N", "S", 90)
        lon = degrees(gps[4], gps[3], "E", "W", 180)
        result.update(latitude=lat, longitude=lon)
    except (KeyError, TypeError, ValueError, ArithmeticError):
        pass
    return result


def inspect_photo(file, preview=False):
    raw = file.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise HTTPException(413, "Фото превышает 10 МБ.")
    try:
        with Image.open(BytesIO(raw), formats=["JPEG", "PNG"]) as image:
            if image.width * image.height > 40000000 or getattr(image, "is_animated", False):
                raise HTTPException(400, "Выберите статичное фото до 40 мегапикселей.")
            image.verify()
        with Image.open(BytesIO(raw)) as image:
            image.load()
            if preview:
                return metadata(image)
            image.thumbnail((360, 360))
            out = BytesIO()
            ImageOps.exif_transpose(image).convert("RGBA").save(out, "PNG")
            return raw, Image.MIME[image.format], out.getvalue()
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError):
        raise HTTPException(400, "Не удалось прочитать фото. Выберите JPEG или PNG.")
