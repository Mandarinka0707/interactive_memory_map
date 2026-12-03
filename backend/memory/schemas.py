from datetime import date

from pydantic import BaseModel, ConfigDict, Field, NaiveDatetime


class Trip(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=100)
    start: date
    end: date


class Moment(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=100)
    taken: date | NaiveDatetime
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    note: str = Field(default="", max_length=5000)
    tags: list[str] = Field(default_factory=list, max_length=30)
    version: int = 0
