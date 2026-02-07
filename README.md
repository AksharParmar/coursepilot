# CoursePilot

## Description

CoursePilot is a student-focused web application that helps users plan courses, track assignments, and receive reminders for academic deadlines. It combines a Flask-powered backend with a responsive front end to streamline campus life.

## Table of Contents

* [Features](#features)
* [Prerequisites](#prerequisites)
* [Installation](#installation)
* [Usage](#usage)


## Features

* **Grade Calculator:** 
* **AI Assistant:**
* **Calendar:**
* **GPA Calculator:**

## Prerequisites

* Python 3.8+
* pip (or another Python package manager)
* SQLite 3
* (Optional) virtualenv for environment isolation

## Installation

1. **Clone the repository:**

   ```bash
   git clone https://gitlab.cci.drexel.edu/cid/2425/ws1023/63/12/coursepilot.git
   cd coursepilot
   ```
2. **Create and activate a virtual environment:**

   ```bash
   python3 -m venv venv
   # macOS/Linux
   source venv/bin/activate
   # Windows (PowerShell)
   venv\Scripts\Activate.ps1
   ```
3. **Install dependencies:**

   ```bash
   pip install -r requirements.txt
   ```
4. **Initialize the database:**

   ```bash
   flask db upgrade
   ```


## Usage

**With Flask:**

python app.py

## Directory Structure

```
coursepilot/
├── app/                # Flask application modules
│   ├── templates/      # HTML templates
│   ├── static/         # CSS, JS, images
│   ├── instance      # Database models
│   ├── .venv
├── app.py              # App entry point
└── README.md           # Project documentation
```


