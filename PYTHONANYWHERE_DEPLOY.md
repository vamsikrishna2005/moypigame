# 🐍 Deploying Royal Poker Arena for Free on PythonAnywhere

This repository (`https://github.com/vamsikrishna2005/moypigame.git`) is pre-configured with:
- Pre-built production frontend static assets (`frontend/dist/`) so **Node.js / npm is NOT required** on PythonAnywhere.
- FastAPI + WebSocket backend (`app.main:app`) compatible with PythonAnywhere's **Free ASGI Beta** (`pa website create` + Uvicorn).
- Automatic SQLite database initialization & migrations (`poker.db`).

---

## Step-by-Step Deployment (Free PythonAnywhere Account)

### 1. Generate a PythonAnywhere API Token
1. Log in to [www.pythonanywhere.com](https://www.pythonanywhere.com).
2. Click **Account** (top right) → **API token** tab.
3. Click **Create a new API token**.

### 2. Clone the Repo & Install Dependencies
Open a **Bash console** from the PythonAnywhere **Consoles** tab and run:
```bash
git clone https://github.com/vamsikrishna2005/moypigame.git
cd moypigame
bash deploy_pythonanywhere.sh
```

### 3. Launch the FastAPI + WebSocket Site (ASGI)
In the same Bash console, activate the virtualenv (if not already active) and run:
```bash
source ~/.virtualenvs/pokerenv/bin/activate
pa website create --domain $USER.pythonanywhere.com --command "$HOME/.virtualenvs/pokerenv/bin/uvicorn --app-dir $HOME/moypigame/backend --uds \${DOMAIN_SOCKET} app.main:app"
```
*(If a default WSGI web app already existed on `$USER.pythonanywhere.com`, delete it first in the **Web** tab or run `pa website delete --domain $USER.pythonanywhere.com` before running `pa website create`.)*

### 4. Open Your Live Site
Visit `https://<your-username>.pythonanywhere.com` on your computer and mobile phones!

---

## Updating Later
Whenever new code is pushed to GitHub:
```bash
cd ~/moypigame && git pull
pa website reload --domain $USER.pythonanywhere.com
```
