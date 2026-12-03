from pydantic import BaseModel, EmailStr, Field


class Credentials(BaseModel):
    login: str = Field(pattern=r"^[a-zA-Zа-яА-ЯёЁ0-9_]{3,32}$")
    password: str = Field(min_length=8, max_length=128, repr=False)


class Registration(Credentials):
    email: EmailStr
    confirm_password: str = Field(max_length=128, repr=False)
