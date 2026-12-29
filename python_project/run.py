from backend.app import app

if __name__ == "__main__":
    print("-----------------------------------------")
    print("🚀 MAYRA AI CORE INITIALIZED")
    print("📡 Server running on http://127.0.0.1:5000")
    print("-----------------------------------------")
    app.run(host="0.0.0.0", port=5000, debug=False)
