# BuildCompare — Python Flask Edition & Deployment Guide

This folder contains the standalone Python Flask + SQLite reference source code alongside the live Node/Express + React TypeScript edition running in Google AI Studio.

## 1. Windows 11 + VS Code Installation Guide

1. **Install Python 3.11+**: Download from https://www.python.org/downloads/ and check **"Add Python to PATH"** during installation.
2. **Install VS Code**: Download from https://code.visualstudio.com/ and open the `flask_version/` folder (`File -> Open Folder`).
3. **Create a Virtual Environment** (PowerShell terminal inside VS Code):
   ```powershell
   py -m venv venv
   ```
4. **Activate the Virtual Environment**:
   ```powershell
   .\venv\Scripts\Activate.ps1
   ```
   *(If PowerShell blocks script execution, run `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser` once.)*
5. **Install Dependencies**:
   ```powershell
   py -m pip install -r requirements.txt
   ```
6. **Run the Application**:
   ```powershell
   py app.py
   ```
   Open Google Chrome and navigate to `http://127.0.0.1:5000`.

## 2. GitHub & Render Cloud Deployment (With Persistent PostgreSQL)

> **Important Production Storage Note:** Ephemeral hosting containers (such as Render Free/Starter instances) reset local files on restart or redeploy. Local SQLite (`instance/construction.db`) is suitable for local development and college viva demos, while production deployments should connect `DATABASE_URL` to a managed **PostgreSQL** database so customer accounts and booking history persist permanently.

1. Create a GitHub account and push your project (`venv/` and `instance/*.db` are excluded via `.gitignore`).
2. Create a PostgreSQL database in Render and copy its **Internal Database URL**.
3. Create a new **Web Service** on Render linked to your GitHub repository:
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn app:app`
   - **Environment Variables**: Set `SECRET_KEY`, `DATABASE_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSCODE`.
4. Test the live Render URL by registering a customer, comparing Cement prices, booking 20 bags, and updating delivery status as Admin.
