from fastapi import FastAPI, Request
from fastapi import Depends
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session
from db.connection import get_db
from models.application import Application
from schemas.application import ApplicationCreate,ApplicationUpdate
from fastapi import HTTPException
from schemas.user import UserCreate, Userlogin
from models.user import User
from models.email_account import EmailAccount
from core.security import hash_password, verify_password
from core.token import create_access_token,get_current_user
from fastapi.middleware.cors import CORSMiddleware
from core.email_oauth import (
    _read_state,
    create_authorization_url,
    encrypt_credentials,
    exchange_authorization_code,
    frontend_email_redirect,
)


app = FastAPI(title="Job Tracker API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/email/status")
def get_email_connection_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    email_account = db.query(EmailAccount).filter(
        EmailAccount.user_id == current_user.id
    ).first()
    return {
        "connected": email_account is not None,
        "email": email_account.email if email_account else None,
    }


@app.get("/api/email/connect")
def start_email_connection(
    current_user: User = Depends(get_current_user),
):
    try:
        authorization_url = create_authorization_url(current_user.id)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {"authorization_url": authorization_url}


@app.get("/api/email/callback")
def finish_email_connection(
    request: Request,
    state: str = "",
    code: str = "",
    error: str = "",
    db: Session = Depends(get_db),
):
    try:
        user_id = _read_state(state)
    except ValueError:
        return RedirectResponse(frontend_email_redirect(gmail_error="invalid_state"))

    if error or not code:
        return RedirectResponse(frontend_email_redirect(gmail_error="consent_denied"))

    try:
        email, credentials_json = exchange_authorization_code(str(request.url), state)
        encrypted_credentials = encrypt_credentials(credentials_json)
        account = db.query(EmailAccount).filter(
            EmailAccount.user_id == user_id
        ).first()
        if account is None:
            account = EmailAccount(
                user_id=user_id,
                provider="gmail",
                email=email,
                encrypted_credentials=encrypted_credentials,
            )
            db.add(account)
        else:
            account.email = email
            account.encrypted_credentials = encrypted_credentials
        db.commit()
    except Exception:
        db.rollback()
        return RedirectResponse(frontend_email_redirect(gmail_error="connection_failed"))

    return RedirectResponse(frontend_email_redirect(gmail="connected"))


@app.delete("/api/email/disconnect")
def disconnect_email_account(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    account = db.query(EmailAccount).filter(
        EmailAccount.user_id == current_user.id
    ).first()
    if account is not None:
        db.delete(account)
        db.commit()
    return {"message": "Gmail account disconnected"}

@app.get("/")
def home():
    return {"message": "Job Tracker API is running"}

@app.get("/api/applications")
def get_applications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
    ):
    applications = db.query(Application).filter(
        Application.user_id == current_user.id
    ).all()

    return {
        "applications": [
            {
                "id": app.id,
                "company": app.company,
                "role": app.role,
                "status": app.status,
                "applied_date": app.applied_date,
                "notes": app.notes,
            }
            for app in applications
        ]
    }

@app.get("/api/auth/me")
def get_current_user_profile(
    current_user: User = Depends(get_current_user)
):
    return {
        "user": {
            "id": current_user.id,
            "name": current_user.name,
            "email": current_user.email,
        }
    }

@app.post("/api/applications")
def create_application(
    data: ApplicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    application = Application(
        user_id=current_user.id,
        company=data.company,
        role=data.role,
        status=data.status,
        applied_date=data.applied_date,
        notes=data.notes,
    )

    db.add(application)
    db.commit()
    db.refresh(application)

    return {
        "message": "Application created successfully",
        "application": {
            "id": application.id,
            "user_id": application.user_id,
            "company": application.company,
            "role": application.role,
            "status": application.status,
            "applied_date": application.applied_date,
            "notes": application.notes,
        }
    }

@app.patch("/api/applications/{application_id}")
def update_application(
    application_id: int,
    data: ApplicationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    application = db.query(Application).filter(
        Application.id == application_id,
        Application.user_id == current_user.id
    ).first()
    if application is None:
        raise HTTPException(
            status_code= 404,
            detail = "Application not found"
        )
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(application, field, value)

    db.commit()
    db.refresh(application)

    return {
        "message" : "Application Update sucessfully",
        "application": {
            "id": application.id,
            "company": application.company,
            "role": application.role,
            "status": application.status,
            "applied_date": application.applied_date,
            "notes": application.notes,
        }
    }

@app.delete("/api/applications/{application_id}")
def delete_application(
    application_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    application = db.query(Application).filter(
        Application.id == application_id,
        Application.user_id == current_user.id
    ).first()

    if application is None:
        raise HTTPException(
            status_code = 404,
            detail = "Application Not Found"
        )
    db.delete(application)
    db.commit()

    return{
        "message": "Application deleted sucessfully"
    }

@app.post("/api/auth/register")
def register_user(
    data: UserCreate,
    db: Session = Depends(get_db)

):
    # Check if email already exists
    existing_user = db.query(User).filter(
        User.email == data.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code = 404,
            detail="Email already registered"
        )
    #hash Password
    hashed_password = hash_password(data.password)

    #Create new user
    new_user = User(
        name = data.name,
        email = data.email,
        password_hash = hashed_password
    )

    # Save user in database
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {
        "message": "User registered sucessfully",
        "user": {
            "id": new_user.id,
            "name": new_user.name,
            "email": new_user.email
        }
    }

@app.post("/api/auth/login")
def login_user(
        data: Userlogin,
        db: Session = Depends(get_db)
):
    user = db.query(User).filter(
        User.email == data.email
    ).first()

    if user is None:
        raise HTTPException(
            status_code = 401,
            detail="Invalid email or password"
        )
    if not verify_password(data.password, user.password_hash):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )
    access_token = create_access_token(user.id)

    return{
        "message": "Login Sucessfully",
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email
        }
    }
