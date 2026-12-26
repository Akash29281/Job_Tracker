# Job Tracker

A full-stack app to track job applications from application to offer.

## Current stack
- Frontend: React + Vite + CSS
- Backend: FastAPI
- ORM and migrations: SQLAlchemy + Alembic
- Database: MySQL (PyMySQL driver)
- Gmail connection: Google OAuth 2.0, read-only scope

## Backend setup (Windows PowerShell)
1. Open a terminal in `backend`.
2. Create and activate a virtual environment if needed: `python -m venv .venv` then `..\.venv\Scripts\Activate.ps1` from `backend` (or use your existing venv).
3. Install dependencies: `python -m pip install -r requirements.txt`.
4. Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` to your local MySQL connection URL. Never commit `.env`.
5. Check the connection and current schema before applying migrations.
6. If this is a brand-new, empty database, run `python -m alembic upgrade head`.
7. Start the API: `python -m uvicorn main:app --reload`.

**Important:** The initial migration creates `users` and `applications`. Do not run `alembic upgrade head` if those tables already exist in your database; first inspect the database and reconcile/stamp the migration state so existing data is not damaged.

## Gmail connection setup

1. In Google Cloud Console, enable the Gmail API and create OAuth credentials for a Web application.
2. Add this exact authorized redirect URI: `http://127.0.0.1:8000/api/email/callback`.
3. Put the OAuth client ID and secret in `backend/.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
4. Generate an encryption key with `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` and save it as `EMAIL_TOKEN_ENCRYPTION_KEY` in `backend/.env`.
5. Check the current Alembic revision before applying the new `email_accounts` migration. If the existing database is already at the initial revision, `python -m alembic upgrade head` applies only the new Gmail table. If its migration state is unknown, inspect and reconcile it first.
6. Restart the API, sign in, and choose **Connect Gmail**. Google asks the user to approve read-only Gmail access before the connection is saved.

The OAuth tokens are encrypted before they are stored in MySQL. Keep `EMAIL_TOKEN_ENCRYPTION_KEY` private and backed up; changing or losing it means connected Gmail accounts must reconnect. The current Gmail milestone connects and disconnects the account. Automatic message detection is the next feature to build.

## Planned features
- User registration and login (JWT authentication)
- Add, edit, delete, and view applications
- Dashboard counts by status
- Search and filter applications
- Automatic detection of job application emails and status changes (next Gmail milestone)
