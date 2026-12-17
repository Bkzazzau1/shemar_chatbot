"""Create an administrator or reset a password:  python -m app.cli set-admin USERNAME
The password is read from the SHEMAR_ADMIN_PASSWORD variable, or asked for.

Send a test order alert with the SMTP settings:    python -m app.cli test-email
"""
import getpass
import os
import sys

from sqlalchemy import select

from .db import Base, SessionLocal, engine
from .models import AdminUser
from .security import hash_password


def test_email() -> None:
    from . import mailer
    if not mailer.enabled():
        sys.exit("Order alerts are off: set SHEMAR_SMTP_HOST and SHEMAR_ORDER_ALERT_TO.")
    mailer.send("Shemar order alerts are working",
                "This is a test message from the Shemar Collections website.\n"
                "You will get an email like this whenever an order is placed.")
    print("Test email sent.")


def main() -> None:
    if sys.argv[1:] == ["test-email"]:
        return test_email()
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
