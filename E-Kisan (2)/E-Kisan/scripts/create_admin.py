from sqlalchemy.orm import Session
from src.ekisan import database, models, auth
import sys

def create_admin(username, password, email):
    db = next(database.get_db())
    
    # Check if user exists
    existing_user = db.query(database.User).filter(database.User.username == username).first()
    if existing_user:
        print(f"User '{username}' already exists.")
        return

    hashed_password = auth.get_password_hash(password)
    new_admin = database.User(
        username=username,
        email=email,
        hashed_password=hashed_password,
        role="admin"
    )
    
    db.add(new_admin)
    db.commit()
    print(f"Admin user '{username}' created successfully!")

if __name__ == "__main__":
    if len(sys.argv) != 4:
        print("Usage: python create_admin.py <username> <password> <email>")
        print("Example: python create_admin.py admin securepass admin@ekisan.com")
    else:
        create_admin(sys.argv[1], sys.argv[2], sys.argv[3])
