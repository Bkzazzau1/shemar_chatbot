"""Create an administrator or reset a password:  python -m app.cli set-admin USERNAME

The password is read from the SHEMAR_ADMIN_PASSWORD variable, or asked for.
"""
import getpass
import os
import sys

from sqlalchemy import select

from .db import Base, SessionLocal, engine
from .models import AdminUser
from .security import hash_password


def main() -> None:
    if len(sys.argv) != 3 or sys.argv[1] != "set-admin":
        sys.exit(__doc__)
    username = sys.argv[2].strip().lower()
    password = os.environ.get("SHEMAR_ADMIN_PASSWORD") or getpass.getpass("Password: ")
    if len(password) < 10:
        sys.exit("The password must be at least 10 characters.")
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        user = db.scalar(select(AdminUser).where(AdminUser.username == username))
        if user:
            user.password_hash = hash_password(password)
        else:
            db.add(AdminUser(username=username, password_hash=hash_password(password)))
        db.commit()
    print(f"Administrator '{username}' saved.")


if __name__ == "__main__":
    main()
