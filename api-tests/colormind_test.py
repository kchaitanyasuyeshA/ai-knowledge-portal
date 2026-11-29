import requests


COLORMIND_API_URL = "http://colormind.io/api/"


def generate_palette(model="default", locked_colors=None):
    payload = {"model": model}

    if locked_colors:
        payload["input"] = locked_colors

    response = requests.post(
        COLORMIND_API_URL,
        json=payload,
        timeout=20
    )

    response.raise_for_status()

    data = response.json()

    if "result" not in data:
        raise ValueError("Invalid response from Colormind API")

    return data["result"]


def rgb_to_hex(rgb):
    return "#{:02X}{:02X}{:02X}".format(*rgb)


if __name__ == "__main__":
    try:
        palette = generate_palette(model="default")

        hex_palette = [rgb_to_hex(color) for color in palette]

        print("API CONNECTION SUCCESSFUL")
        print("\nGenerated Palette:")

        for rgb, hex_color in zip(palette, hex_palette):
            print(f"RGB: {rgb}  HEX: {hex_color}")

    except requests.exceptions.RequestException as e:
        print("API CONNECTION FAILED:", e)

    except (ValueError, KeyError) as e:
        print("API RESPONSE ERROR:", e)