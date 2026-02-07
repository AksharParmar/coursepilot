from flask_sqlalchemy import SQLAlchemy
from flask import Flask, request, jsonify, render_template, session, redirect, url_for
import google.generativeai as genai
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
from datetime import timedelta  # ✅ Added for "Remember Me"
import os
import dotenv

# ---------------- CONFIG ----------------
dotenv.load_dotenv()

app = Flask(__name__)
app.config['SECRET_KEY'] = 'supersecretkey'  # Change this in production!
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///coursepilot.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.permanent_session_lifetime = timedelta(days=30)  # ✅ 30-day session window

db = SQLAlchemy(app)

# ---------------- GEMINI CONFIG ----------------
GOOGLE_API_KEY = os.environ.get("GOOGLE_API_KEY")
print("GOOGLE_API_KEY =", GOOGLE_API_KEY)

if not GOOGLE_API_KEY:
    print("Warning: GOOGLE_API_KEY environment variable not set.")
    gemini = None
else:
    try:
        genai.configure(api_key=GOOGLE_API_KEY)
        gemini = genai.GenerativeModel('gemini-1.5-flash-latest')
        print("Gemini model created successfully.")
    except Exception as e:
        import traceback
        traceback.print_exc()
        gemini = None
        print(f"Error creating Gemini model: {e}")

# ---------------- MODELS ----------------
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(128), nullable=False)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

class Task(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.String(500))
    is_done = db.Column(db.Boolean, default=False)

with app.app_context():
    db.create_all()

# ---------------- LOGIN REQUIRED DECORATOR ----------------
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated_function

# ---------------- AUTH ROUTES ----------------
@app.route('/signup', methods=['GET', 'POST'])
def signup():
    if request.method == 'POST':
        email = request.form['email']
        password = request.form['password']
        if User.query.filter_by(email=email).first():
            return "Email already registered", 400
        user = User(email=email)
        user.set_password(password)
        db.session.add(user)
        db.session.commit()
        return redirect(url_for('login'))
    return render_template('signup.html')

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        email = request.form['email']
        password = request.form['password']
        remember = request.form.get('remember') == 'on'  # ✅ "Remember Me"

        user = User.query.filter_by(email=email).first()
        if user and user.check_password(password):
            session['user_id'] = user.id
            session.permanent = remember  # ✅ Set session permanence
            return redirect(url_for('home'))
        else:
            return "Invalid credentials", 401
    return render_template('login.html')

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))

# ---------------- TASK ROUTES ----------------
@app.route('/task', methods=['POST'])
@login_required
def create_task():
    data = request.get_json()
    title = data.get('title')
    description = data.get('description', '')
    if not title:
        return jsonify({"error": "Task title is required."}), 400
    task = Task(title=title, description=description)
    db.session.add(task)
    db.session.commit()
    return jsonify({"message": "Task created successfully.", "task_id": task.id})

@app.route('/tasks', methods=['GET'])
@login_required
def get_tasks():
    tasks = Task.query.all()
    return jsonify([
        {
            "id": task.id,
            "title": task.title,
            "description": task.description,
            "is_done": task.is_done
        } for task in tasks
    ])

@app.route('/task/<int:task_id>', methods=['DELETE'])
@login_required
def delete_task(task_id):
    task = Task.query.get(task_id)
    if not task:
        return jsonify({"error": "Task not found."}), 404
    db.session.delete(task)
    db.session.commit()
    return jsonify({"message": f"Task {task_id} deleted successfully."})

@app.route('/task/<int:task_id>/done', methods=['PATCH'])
@login_required
def mark_done(task_id):
    task = Task.query.get(task_id)
    if not task:
        return jsonify({"error": "Task not found."}), 404
    task.is_done = True
    db.session.commit()
    return jsonify({"message": f"Task {task_id} marked as done."})

# ---------------- PAGES ----------------
@app.route('/')
def index():
    return redirect(url_for('login'))

@app.route('/home')
@login_required
def home():
    return render_template('index.html')

@app.route('/grade_form')
@login_required
def grade_form():
    return render_template('grade_form.html')

@app.route('/calendar')
@login_required
def calendar():
    return render_template('calendar.html')

@app.route('/gpa')
@login_required
def gpa():
    return render_template('gpa.html')

@app.route('/todo')
@login_required
def todo():
    return render_template('todo.html')

# ---------------- CHATBOT ----------------
@app.route('/chat', methods=['POST'])
@login_required
def chat():
    if gemini is None:
        return jsonify({'reply': 'Chatbot service is not available (Gemini not configured).'}), 503

    data = request.get_json()
    user_input = data.get('message', '')

    if not user_input:
        return jsonify({'reply': 'No message provided.'}), 400

    try:
        system_instruction = (
            "You are CoursePilot Assistant, an educational chatbot designed to help university students. "
            "Your personality is: friendly, supportive, and educational — like a knowledgeable peer who’s always happy to help, and as short and concise as possible for readability.\n"
        )
        response = gemini.generate_content(system_instruction + "Student asked: " + user_input)
        reply_text = response.text.strip() if hasattr(response, "text") else str(response)
        return jsonify({'reply': reply_text})
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'reply': f'Failed to get response from Gemini: {str(e)}'}), 500

# ---------------- REDIRECT UNAUTH USERS ----------------
@app.before_request
def require_login():
    allowed_routes = ['login', 'signup', 'static', 'logout', 'index']
    if 'user_id' not in session and request.endpoint not in allowed_routes:
        return redirect(url_for('login'))

# ---------------- MAIN ----------------
if __name__ == '__main__':
    app.run(debug=True)
