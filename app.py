import ipaddress
import os
import re
from email.utils import parseaddr
from urllib.parse import urlsplit

from flask import Flask, jsonify, render_template, request
from werkzeug.exceptions import RequestEntityTooLarge

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 64 * 1024
app.config["PROFILE_ALLOWED_ORIGINS"] = {
    origin.strip().rstrip("/")
    for origin in os.environ.get("PROFILE_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
}

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
HOST_LABEL_PATTERN = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")
SOCIAL_DOMAINS = {
    "linkedin_url": ("linkedin.com",),
    "github_url": ("github.com",),
}


def _text_field(payload, field, label, errors, maximum, required=False):
    value = payload.get(field, "")
    if not isinstance(value, str):
        errors[field] = f"{label} must be text."
        return ""

    value = value.strip()
    if required and not value:
        errors[field] = f"{label} is required."
    elif len(value) > maximum:
        errors[field] = f"{label} must be {maximum} characters or fewer."
    return value


def _safe_url(value, field, label, errors, allowed_domains=None):
    if not value:
        return None
    if len(value) > 2048 or any(
        ord(character) < 32 or character.isspace() for character in value
    ):
        errors[field] = f"Enter a valid {label} URL."
        return None

    try:
        parsed = urlsplit(value)
        hostname = parsed.hostname
        parsed.port
    except ValueError:
        parsed = None
        hostname = None

    if (
        parsed is None
        or parsed.scheme.lower() not in ("http", "https")
        or not hostname
        or parsed.username is not None
        or parsed.password is not None
    ):
        errors[field] = f"Enter a valid HTTP or HTTPS {label} URL."
        return None

    try:
        hostname = hostname.encode("idna").decode("ascii").lower().rstrip(".")
    except UnicodeError:
        hostname = ""

    if ":" in hostname:
        try:
            ipaddress.ip_address(hostname)
        except ValueError:
            hostname = ""
    elif (
        len(hostname) > 253
        or not hostname
        or any(not HOST_LABEL_PATTERN.fullmatch(label) for label in hostname.split("."))
    ):
        hostname = ""

    if not hostname:
        errors[field] = f"Enter a valid HTTP or HTTPS {label} URL."
        return None

    if allowed_domains and not any(
        hostname == domain or hostname.endswith("." + domain)
        for domain in allowed_domains
    ):
        errors[field] = f"Enter a URL from {', '.join(allowed_domains)}."
        return None

    return value


def _build_profile(payload):
    errors = {}
    profile = {
        "full_name": _text_field(
            payload, "full_name", "Full name", errors, 80, required=True
        ),
        "designation": _text_field(
            payload, "designation", "Designation", errors, 100
        ),
        "bio": _text_field(payload, "bio", "Biography", errors, 500, required=True),
        "email": _text_field(payload, "email", "Email address", errors, 254),
        "location": _text_field(payload, "location", "Location", errors, 120),
    }

    if profile["email"] and (
        parseaddr(profile["email"])[1] != profile["email"]
        or not EMAIL_PATTERN.fullmatch(profile["email"])
    ):
        errors["email"] = "Enter a valid email address."

    for field, label in (
        ("image_url", "Profile image"),
        ("linkedin_url", "LinkedIn"),
        ("github_url", "GitHub"),
    ):
        value = _text_field(payload, field, label, errors, 2048)
        profile[field] = _safe_url(
            value,
            field,
            label,
            errors,
            SOCIAL_DOMAINS.get(field),
        )

    raw_skills = _text_field(payload, "skills", "Skills", errors, 500)
    skills = []
    seen_skills = set()
    for item in raw_skills.split(","):
        skill = item.strip()
        if skill and skill.casefold() not in seen_skills:
            skills.append(skill)
            seen_skills.add(skill.casefold())

    if len(skills) > 12:
        errors["skills"] = "Enter no more than 12 skills."
    elif any(len(skill) > 32 for skill in skills):
        errors["skills"] = "Each skill must be 32 characters or fewer."
    profile["skills"] = skills

    if errors:
        return None, errors
    return profile, None


@app.get("/")
def index():
    return render_template("index.html")


@app.after_request
def add_cors_headers(response):
    origin = request.headers.get("Origin", "").rstrip("/")
    if origin in app.config["PROFILE_ALLOWED_ORIGINS"]:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type"
        response.headers["Vary"] = "Origin"
    return response


@app.post("/api/profile")
def create_profile():
    if not request.is_json:
        return jsonify(
            success=False,
            message="Send profile details as JSON.",
            errors={"request": "Content-Type must be application/json."},
        ), 415

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify(
            success=False,
            message="The request body must be a JSON object.",
            errors={"request": "A JSON object is required."},
        ), 400

    profile, errors = _build_profile(payload)
    if errors:
        return jsonify(
            success=False,
            message="Please correct the highlighted fields.",
            errors=errors,
        ), 400

    return jsonify(success=True, profile=profile), 200


@app.errorhandler(RequestEntityTooLarge)
def handle_request_too_large(_error):
    return jsonify(
        success=False,
        message="The request is too large.",
        errors={"request": "Profile data must be smaller than 64 KB."},
    ), 413


if __name__ == "__main__":
    app.run(debug=True)
