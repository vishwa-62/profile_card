# User Profile Card Generator

A responsive, single-page profile-card builder created for the VirtualWorks Full Stack Development Internship — Task 2. Enter your professional details, send them to a Flask REST API for validation, preview the returned profile, and download a shareable PNG.

## Objectives

- Build a responsive profile form and polished card preview with HTML, CSS, and JavaScript.
- Submit profile data to a real Python Flask backend using `fetch` and JSON.
- Validate and normalize submitted data on the server without using a database.
- Export the generated card as a PNG image.

## Features

- Required full name and biography, plus designation, email, location, skills, image URL, LinkedIn, and GitHub fields.
- Server-side field, email, and URL validation; LinkedIn and GitHub links must use their respective domains and all links must use HTTP or HTTPS.
- Accessible validation feedback, loading indicator, success and error notifications, and a reset action.
- Preview editing, circular image with initials fallback, skills chips, and secure social links.
- Downloadable PNG card, responsive desktop/tablet/mobile layouts, and a light/dark theme toggle.
- User-provided content is inserted as text in the browser, not interpreted as HTML. No profile details are stored.

## Architecture

1. Flask serves `templates/index.html` at `GET /`, along with the static CSS and JavaScript assets.
2. The browser submits form data as JSON to `POST /api/profile`.
3. Flask validates and normalizes the profile and returns either a structured JSON profile or field-level errors.
4. JavaScript renders the successful response without navigating or refreshing the page.

## Technology stack

- Python 3.9+
- Flask 3.x
- HTML5, CSS3, and vanilla JavaScript
- Fetch API, JSON, and the browser Canvas API for PNG export

## API

### `POST /api/profile`

Send `Content-Type: application/json`. `full_name` and `bio` are required. Other fields may be omitted or empty.

```json
{
  "full_name": "Alex Morgan",
  "designation": "Product Designer",
  "bio": "I make useful, thoughtful digital experiences.",
  "image_url": "https://example.com/alex.jpg",
  "email": "alex@example.com",
  "location": "Austin, TX",
  "skills": "UI Design, Research, Figma",
  "linkedin_url": "https://linkedin.com/in/alex",
  "github_url": "https://github.com/alex"
}
```

On success, the endpoint responds with HTTP `200`:

```json
{
  "success": true,
  "profile": {
    "full_name": "Alex Morgan",
    "designation": "Product Designer",
    "bio": "I make useful, thoughtful digital experiences.",
    "image_url": "https://example.com/alex.jpg",
    "email": "alex@example.com",
    "location": "Austin, TX",
    "skills": ["UI Design", "Research", "Figma"],
    "linkedin_url": "https://linkedin.com/in/alex",
    "github_url": "https://github.com/alex"
  }
}
```

Invalid fields return HTTP `400` and field-specific messages:

```json
{
  "success": false,
  "message": "Please correct the highlighted fields.",
  "errors": {
    "full_name": "Full name is required."
  }
}
```

Non-JSON requests return `415`; malformed JSON and invalid request bodies return `400`; payloads over 64 KB return `413`. Profile image URLs must be valid HTTP(S) URLs. Social links must additionally point to LinkedIn or GitHub, respectively.

## Installation and execution

From the project directory, create and activate a virtual environment and install the dependencies:

**Windows PowerShell**

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python app.py
```

**macOS / Linux**

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python app.py
```

Open [http://127.0.0.1:5000](http://127.0.0.1:5000) in a browser. The development server runs with Flask's debug mode enabled; Render runs the production app with Gunicorn.

## Quick API check

With the server running, send a sample request:

```powershell
$body = @{
  full_name = "Alex Morgan"
  bio = "Designer and curious problem solver."
  skills = "UI Design, Research"
} | ConvertTo-Json

Invoke-RestMethod -Uri http://127.0.0.1:5000/api/profile `
  -Method Post -ContentType "application/json" -Body $body
```

## Public deployment

The GitHub Pages site serves the static `index.html`; GitHub Pages cannot run Python or Flask. The profile form therefore sends its JSON request to a separately hosted Flask API.

1. In Render, create a new Blueprint from this repository and deploy `render.yaml`. It creates the `vishwa-62-profile-card-api` web service and sets `PROFILE_ALLOWED_ORIGINS` to `https://vishwa-62.github.io`.
2. The Pages frontend is configured for `https://vishwa-62-profile-card-api.onrender.com`. If Render assigns a different service URL, update the `profile-api-base` meta tag in the root `index.html` to that service's base URL.
3. GitHub Pages is served from the repository root on `main`; the root `index.html` makes the profile generator load instead of rendering this README. After pushing changes, allow Pages a few minutes to redeploy.

The free Render service may sleep when idle, so the first profile request after a period of inactivity can take a little longer.
