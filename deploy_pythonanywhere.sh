#!/usr/bin/env bash
set -e

PA_USER="${USER}"
REPO_DIR="${HOME}/moypigame"
VENV_DIR="${HOME}/.virtualenvs/pokerenv"
DOMAIN="${PA_USER}.pythonanywhere.com"

echo "=== Royal Poker Arena - PythonAnywhere Free ASGI Setup ==="
echo "Repo directory: ${REPO_DIR}"
echo "Virtualenv:     ${VENV_DIR}"
echo "Target domain:  https://${DOMAIN}"
echo ""

python3 -m venv "${VENV_DIR}"
source "${VENV_DIR}/bin/activate"
pip install --upgrade pip pythonanywhere
pip install -r "${REPO_DIR}/backend/requirements.txt"

echo ""
echo "Dependencies installed!"
echo "Make sure you have created your API Token in PythonAnywhere (Account -> API Token),"
echo "then run:"
echo ""
echo "  pa website create --domain ${DOMAIN} --command \"${VENV_DIR}/bin/uvicorn --app-dir ${REPO_DIR}/backend --uds \\\${DOMAIN_SOCKET} app.main:app\""
echo ""
