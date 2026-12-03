import os
from dotenv import load_dotenv
from google import genai

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    print("ERROR: GEMINI_API_KEY not found in .env")
    raise SystemExit

client = genai.Client(api_key=api_key)

models = [
    "gemini-3.5-flash-lite",
    "gemini-3.6-flash"
]

for model in models:
    print(f"\nTesting: {model}")

    try:
        response = client.models.generate_content(
            model=model,
            contents="Reply only OK"
        )

        print("SUCCESS:", response.text)

    except Exception as error:
        print("FAILED:", str(error)[:500])