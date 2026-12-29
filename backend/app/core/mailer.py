import os
import smtplib
from email.message import EmailMessage

def send_added_email(to: str, studio_name: str, role: str) -> bool:
    user = os.getenv("SMTP_USER")
    password = os.getenv("SMTP_PASSWORD")
    if not user or not password:
        print("Email not sent: STMP_USER or STMP_PASSWORD is missing")
        return False

    site = os.getenv("FRONTEND_ORIGINS", "http://localhost:3000").split(",")[0]
    try:
        message = EmailMessage()
        message["From"] = user
        message["To"] = to
        message["Subject"] = f"You've been added to {studio_name}".replace("\n", " ")
        message.set_content(
            f"Hello,\n\n"
            f"You've been added to {studio_name} as {role.replace('_', ' ')}.\n\n"
            f"Open {site} and choose Sign in. Enter this email address ({to}) "
            f"and we will send you a code. You don't need a password.\n"
        )
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=15) as server:
            server.login(user, password)
            server.send_message(message)
        print("Added email sent")
        return True
    except Exception as e:
        print("Email not sent:", e)
        return False