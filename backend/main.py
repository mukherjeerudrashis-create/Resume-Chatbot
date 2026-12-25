import json
import logging
import os


from fastapi import FastAPI 
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path 
from pypdf import PdfReader
from pydantic import BaseModel 
from dotenv import load_dotenv
from groq import Groq



load_dotenv()
my_api_key = os.getenv("GROQ_API_KEY")

if not my_api_key :
    raise ValueError("api key error")

client = Groq(api_key = my_api_key)

model = "openai/gpt-oss-120b"
app = FastAPI()
backend_dir = Path(__file__).resolve().parent
app.mount("/frontend", StaticFiles(directory=backend_dir.parent / "frontend"), name="frontend")

class Experience(BaseModel):
    company : str | None = None 
    role : str | None = None 
    duration : str | None = None 
    description : str | None = None 
    skills_used : list[str] = []

class Resume(BaseModel):
    summary: str | None = None
    linkedin: str | None = None
    awards: list[str] = []
    competitive_programming: str | None = None
    name : str | None = None 
    email : str | None = None
    phone : str  | None = None 


    total_experience_years : float | None = None 

    skills  : list[str] = []
    experiences : list[Experience] =[]
    education : list[str] = []
    projects : list[str] = []
    certifications : list[str] = []

resume_schema = Resume.model_json_schema()

# Chat Request :

class ChatRequest(BaseModel):
    question : str

# Function to answer the question :

def ask_candidate(question : str , resume : Resume, *, stream: bool = False):
    system_prompt = f"""
    You are an AI assistant representing a job candidate.

Below is everything you know about the candidate.

{resume.model_dump_json(indent=2)}

Rules:

1. Answer only using this information. Do not infer extra skills, interests or responsibilities.
   Preserve numeric qualifiers such as "+" and distinguish participation from winning.
   Use the original technical terms. For Laptop Price Predictor, PPI refers to display
   pixel density (pixels per inch), as described in the project portfolio.

2. Never hallucinate.

3. If information is unavailable,
say

"I don't have enough information to answer that."

4. Be professional.

5. Answer as if HR is interviewing this candidate. Use concise prose or bullets, without tables.
"""
    response = client.chat.completions.create(
        model = model,
        stream = stream,
        messages = [
            {
                "role" : "system",
                "content" : system_prompt
            },
            {
                "role":"user",
                "content":question

            }
        ]

    )
    if stream:
        return response
    return response.choices[0].message.content

def parse_resume(resume_text : str):
    system_prompt = f"""
    You are an expert resume parser.

    Extract information from the resume based on its meaning,
    not only based on exact section headings.

    Different resumes may use different headings.

    For example:
    - Experience
    - Professional Experience
    - Work History
    - Employment
    - Internships

    These may all contain relevant experience.

    Skills may also appear in the skills section, work experience,
    internships or projects.

    Return ONLY valid JSON matching this schema:

    {resume_schema}

    Important rules:

    1. Do not invent information.
    2. If a value is not available, return null.
    3. If a list has no information, return an empty list.
    4. Include internships inside experiences.
    5. Extract skills mentioned across the entire resume.
    6. Copy the summary and interests verbatim. Keep the LinkedIn URL, awards and coding practice.
    7. Preserve project names, dates, tools, responsibilities and metrics in each project string.
       Include degree, year, institution and CGPA in education. Keep certificate dates and issuers.
       Keep numeric qualifiers such as "+" exactly as written. Correct PDF spacing artifacts,
       separating project names from "GitHub Repository".
    """

    user_prompt = f"""
    parse the following resume :
    {resume_text}"""

    message_system = {
        "role": "system",
        "content" : system_prompt 
    }
    message_user = {
        "role":"user",
        "content": user_prompt
    }

    messages = [message_system , message_user]
    response_format = {
        "type" : "json_object"
    }
    response = client.chat.completions.create(
        model = model,
        messages = messages,
        response_format = response_format
    )

    raw_output = response.choices[0].message.content # This is a JSON string (parsed resume) 
    data = json.loads(raw_output) # this is the parsed resume data in dictionary format
    resume = Resume(**data)
    return resume 


# Pdf extraction :
def read_pdf(file_path : Path) -> str : # so takes in a Path object 
    reader = PdfReader(file_path) # creates a PdfReader object to read the pdf file
    text = ""
    for page in reader.pages:
        page_text = page.extract_text() #extract text from each page
        if page_text :
            text += page_text + "\n"
    return text



@app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
def landing_page():
    return FileResponse(backend_dir.parent / "frontend" / "landing.html")


@app.api_route("/chat", methods=["GET", "HEAD"], include_in_schema=False)
def chat_page():
    return FileResponse(backend_dir.parent / "frontend" / "chat.html")


@app.api_route("/visualizer", methods=["GET", "HEAD"], include_in_schema=False)
def visualizer_page():
    return FileResponse(backend_dir.parent / "frontend" / "visualizer.html")


resume_path = backend_dir / "resume.json"

# Run python -m backend.main once after replacing Resume.pdf.
if __name__ == "__main__":
    resume_text = read_pdf(backend_dir / "Resume.pdf")
    if not resume_text.strip():
        raise ValueError("No resume text")
    resume = parse_resume(resume_text)
    resume_path.write_text(resume.model_dump_json(indent=2) + "\n", encoding="utf-8")
    print("Updated backend/resume.json")


def answer_question(question: str, *, stream: bool = False):
    resume = Resume.model_validate_json(resume_path.read_text(encoding="utf-8"))
    return ask_candidate(question, resume, stream=stream)

@app.post("/chat")
def chat(request : ChatRequest):
    return {"answer": answer_question(request.question)}


def stream_answer(question: str):
    """Send visible answer text and a final status to the chat page."""
    try:
        with answer_question(question, stream=True) as stream:
            for chunk in stream:
                if not chunk.choices:
                    continue
                choice = chunk.choices[0]
                if choice.delta.content:
                    yield json.dumps({"text": choice.delta.content}) + "\n"
                if choice.finish_reason == "stop":
                    yield '{"done":true}\n'
                    return
    except Exception as exc:
        # Provider errors can contain private resume data.
        logging.getLogger(__name__).error("Chat stream failed (%s)", type(exc).__name__)
    yield '{"error":true}\n'


@app.post("/chat/stream")
def chat_stream(request: ChatRequest):
    return StreamingResponse(
        stream_answer(request.question),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


# Original main.py (before streaming and frontend integration)
# import json
# import os
#
#
# from fastapi import FastAPI 
# from pathlib import Path 
# from pypdf import PdfReader
# from pydantic import BaseModel 
# from dotenv import load_dotenv
# from groq import Groq
#
#
#
# load_dotenv()
# my_api_key = os.getenv("GROQ_API_KEY")
#
# if not my_api_key :
#     raise ValueError("api key error")
#
# client = Groq(api_key = my_api_key)
#
# model = "openai/gpt-oss-120b"
# app = FastAPI()
#
# class Experience(BaseModel):
#     company : str | None = None 
#     role : str | None = None 
#     duration : str | None = None 
#     description : str | None = None 
#     skills_used : list[str] = []
#
# class Resume(BaseModel):
#     name : str | None = None 
#     email : str | None = None
#     phone : str  | None = None 
#
#
#     total_experience_years : float | None = None 
#
#     skills  : list[str] = []
#     experiences : list[Experience] =[]
#     education : list[str] = []
#     projects : list[str] = []
#     certifications : list[str] = []
#
# resume_schema = Resume.model_json_schema()
#
# # Chat Request :
#
# class ChatRequest(BaseModel):
#     question : str
#
# # Function to answer the question :
#
# def ask_candidate(question : str , resume : Resume):
#     system_prompt = f"""
#     You are an AI assistant representing a job candidate.
#
# Below is everything you know about the candidate.
#
# {resume.model_dump_json(indent=2)}
#
# Rules:
#
# 1. Answer only using this information.
#
# 2. Never hallucinate.
#
# 3. If information is unavailable,
# say
#
# "I don't have enough information to answer that."
#
# 4. Be professional.
#
# 5. Answer as if HR is interviewing this candidate.
# """
#     response = client.chat.completions.create(
#         model = model,
#         messages = [
#             {
#                 "role" : "system",
#                 "content" : system_prompt
#             },
#             {
#                 "role":"user",
#                 "content":question
#
#             }
#         ]
#
#     )
#     return response.choices[0].message.content
#
# def parse_resume(resume_text : str):
#     system_prompt = f"""
#     You are an expert resume parser.
#
#     Extract information from the resume based on its meaning,
#     not only based on exact section headings.
#
#     Different resumes may use different headings.
#
#     For example:
#     - Experience
#     - Professional Experience
#     - Work History
#     - Employment
#     - Internships
#
#     These may all contain relevant experience.
#
#     Skills may also appear in the skills section, work experience,
#     internships or projects.
#
#     Return ONLY valid JSON matching this schema:
#
#     {resume_schema}
#
#     Important rules:
#
#     1. Do not invent information.
#     2. If a value is not available, return null.
#     3. If a list has no information, return an empty list.
#     4. Include internships inside experiences.
#     5. Extract skills mentioned across the entire resume.
#     """
#
#     user_prompt = f"""
#     parse the following resume :
#     {resume_text}"""
#
#     message_system = {
#         "role": "system",
#         "content" : system_prompt 
#     }
#     message_user = {
#         "role":"user",
#         "content": user_prompt
#     }
#
#     messages = [message_system , message_user]
#     response_format = {
#         "type" : "json_object"
#     }
#     response = client.chat.completions.create(
#         model = model,
#         messages = messages,
#         response_format = response_format
#     )
#
#     raw_output = response.choices[0].message.content # This is a JSON string (parsed resume) 
#     data = json.loads(raw_output) # this is the parsed resume data in dictionary format
#     resume = Resume(**data)
#     return resume 
#
#
# # Pdf extraction :
# def read_pdf(file_path : Path) -> str : # so takes in a Path object 
#     reader = PdfReader(file_path) # creates a PdfReader object to read the pdf file
#     text = ""
#     for page in reader.pages:
#         page_text = page.extract_text() #extract text from each page
#         if page_text :
#             text += page_text + "\n"
#     return text
#
#
#
# @app.get("/")
#
# def home():
#     # # resume_text = read_pdf(Path("Resume.pdf"))
#     # # resume = parse_resume(resume_text)
#     # print(resume.model_dump_json(indent = 2))
#     return {
#         "message": "you are in the home page",
#     }
#
# @app.post("/chat") # Adds the resource path /chat to the API
#
# def chat(request : ChatRequest):
#     resume_text = read_pdf(Path("Resume.pdf"))
#     resume = parse_resume(resume_text)
#     answer = ask_candidate(request.question , resume) 
#
#     return {
#         "answer" : answer
#         
#     }
