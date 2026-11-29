from typing import Literal

from pydantic import BaseModel, Field, model_validator


RGBColor = list[int] | Literal["N"]


class ThemeGenerateRequest(BaseModel):
    model: Literal["default", "ui"] = "default"
    locked_colors: list[RGBColor] | None = None

    @model_validator(mode="after")
    def validate_theme_request(self):
        if self.locked_colors is None:
            return self

        if len(self.locked_colors) != 5:
            raise ValueError("Exactly 5 color positions are required.")

        if self.model != "ui":
            raise ValueError("locked_colors can only be used with the 'ui' model.")

        for index, color in enumerate(self.locked_colors):
            if color == "N":
                continue

            if len(color) != 3 or any(
                not 0 <= value <= 255 for value in color
            ):
                raise ValueError(
                    f"Color position {index + 1} must contain three RGB "
                    "integers between 0 and 255."
                )

        return self


class ThemeColorResponse(BaseModel):
    rgb: list[int]
    hex: str


class ThemeGenerateResponse(BaseModel):
    model: str
    colors: list[ThemeColorResponse]
