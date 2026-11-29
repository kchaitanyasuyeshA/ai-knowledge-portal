import requests


COLORMIND_API_URL = "http://colormind.io/api/"
SUPPORTED_MODELS = {"default", "ui"}
REQUEST_TIMEOUT = 20


def _validate_locked_colors(locked_colors):
    if locked_colors is None:
        return None

    if not isinstance(locked_colors, list) or len(locked_colors) != 5:
        raise ValueError("locked_colors must contain exactly 5 entries.")

    for index, color in enumerate(locked_colors):
        if color == "N":
            continue

        if (
            not isinstance(color, list)
            or len(color) != 3
            or any(
                not isinstance(value, int)
                or isinstance(value, bool)
                or not 0 <= value <= 255
                for value in color
            )
        ):
            raise ValueError(
                f"Color at position {index + 1} must be 'N' "
                "or an RGB list containing three integers from 0 to 255."
            )

    return locked_colors


def rgb_to_hex(rgb):
    return "#{:02X}{:02X}{:02X}".format(*rgb)


def generate_palette(model="default", locked_colors=None):
    if model not in SUPPORTED_MODELS:
        raise ValueError(
            f"Unsupported Colormind model. Choose one of: "
            f"{', '.join(sorted(SUPPORTED_MODELS))}."
        )

    validated_colors = _validate_locked_colors(locked_colors)

    if validated_colors is not None and model != "ui":
        raise ValueError("locked_colors can only be used with the 'ui' model.")

    payload = {"model": model}

    if validated_colors is not None:
        payload["input"] = validated_colors

    try:
        response = requests.post(
            COLORMIND_API_URL,
            json=payload,
            timeout=REQUEST_TIMEOUT,
        )
        response.raise_for_status()

        try:
            data = response.json()
        except requests.exceptions.JSONDecodeError as exc:
            raise RuntimeError(
                "Colormind returned an invalid JSON response."
            ) from exc

    except requests.exceptions.RequestException as exc:
        raise RuntimeError(
            "Unable to connect to the Colormind API."
        ) from exc

    palette = data.get("result") if isinstance(data, dict) else None

    if not isinstance(palette, list) or len(palette) != 5:
        raise RuntimeError(
            "Colormind returned an invalid palette. Expected 5 RGB colors."
        )

    colors = []

    for index, rgb in enumerate(palette):
        if (
            not isinstance(rgb, list)
            or len(rgb) != 3
            or any(
                not isinstance(value, int)
                or isinstance(value, bool)
                or not 0 <= value <= 255
                for value in rgb
            )
        ):
            raise RuntimeError(
                f"Colormind returned an invalid RGB color at position {index + 1}."
            )

        colors.append({
            "rgb": rgb,
            "hex": rgb_to_hex(rgb),
        })

    return {
        "model": model,
        "colors": colors,
    }
