"""HTTP API for the LangGraph workflow. Spring Boot isi ko call karta hai.

Run (ai_engine folder se):  uvicorn server:app --port 8000
"""
import tempfile
import uuid
from pathlib import Path

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from langgraph.types import Command
from pydantic import BaseModel

from orchestrator.workflow import workflow
from rag.pipeline import ingest_project_document

app = FastAPI()

# MemorySaver ki tarah ye bhi memory me hai: restart par purane projects chale jate hain
owners: dict[str, str] = {}


class Review(BaseModel):
    stage: str
    decision: str
    feedback: str = ""


def config_for(project_id: str):
    return {"configurable": {"thread_id": project_id}}


def pending_review(project_id: str):
    snapshot = workflow.get_state(config_for(project_id))
    for task in snapshot.tasks:
        if task.interrupts:
            return task.interrupts[0].value
    return None


def response(project_id: str, stage: str):
    review = pending_review(project_id)
    if review:
        return {"project_id": project_id, "stage": review["stage"], "output": review["output"], "done": False}
    return {"project_id": project_id, "stage": stage, "output": None, "done": True}


def run(command, project_id: str):
    try:
        workflow.invoke(command, config=config_for(project_id))
    except Exception as error:
        raise HTTPException(502, f"Agent fail hua: {error}")


@app.post("/projects")
def start_project(
    user_input: str = Form(...),
    files: list[UploadFile] = File(default=[]),
    x_user: str = Header(...),
):
    project_id = str(uuid.uuid4())

    with tempfile.TemporaryDirectory() as folder:
        for upload in files:
            name = Path(upload.filename).name
            path = Path(folder) / name
            path.write_bytes(upload.file.read())
            try:
                ingest_project_document(str(path), project_id)
            except Exception as error:
                raise HTTPException(400, f"{name} padhi nahi ja saki: {error}")

    run(
        {
            "project_id": project_id,
            "user_input": user_input,
            "requirements": None,
            "architecture": None,
            "test_plan": None,
            "documentation": None,
            "current_stage": None,
            "review_decision": None,
            "review_feedback": None,
        },
        project_id,
    )
    owners[project_id] = x_user
    return response(project_id, "requirements")


@app.post("/projects/{project_id}/review")
def review_project(project_id: str, review: Review, x_user: str = Header(...)):
    if owners.get(project_id) != x_user:
        raise HTTPException(404, "Project server par nahi mila. Naya project banaiye.")
    if review.decision not in ("approve", "revise"):
        raise HTTPException(400, "decision approve ya revise hona chahiye")

    current = pending_review(project_id)
    if current is None:
        # pichhli baar agent beech me fail hua tha to wahi step dobara chalao
        if workflow.get_state(config_for(project_id)).next:
            run(None, project_id)
    elif current["stage"] == review.stage:
        run(Command(resume={"decision": review.decision, "feedback": review.feedback}), project_id)

    return response(project_id, review.stage)
