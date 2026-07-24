# app/routes/chat.py

from fastapi import APIRouter, WebSocketDisconnect, WebSocket,Depends
import json
from app.services.chat_flow import chat_workflow
from datetime import datetime
from app.security.auth_router import get_current_user,get_role_of_user,get_current_user_ws

chat_router = APIRouter(prefix="/chat", tags=["Chat API"])


@chat_router.websocket("/query")
async def chat_with_ai(websocket: WebSocket,current_user = Depends(get_current_user_ws)):
    await websocket.accept()
    print("WebSocket connected")

    # ✅ Compile workflow once per connection with error handling
    try:
        graph = chat_workflow()
        compiled_workflow = graph.compile()
    except Exception as e:
        await websocket.send_text(json.dumps({
            "type": "error",
            "content": f"Workflow initialization failed: {str(e)}"
        }))
        await websocket.close()
        return

    try:
        while True:
            # Receive query from client
            data = await websocket.receive_text()
            print(f"Received: {data}")

            try:
                payload = json.loads(data)
                user_query = payload.get("query", "")
            except json.JSONDecodeError:
                user_query = data

            if not user_query:
                await websocket.send_text(json.dumps({
                    "type": "error",
                    "content": "Empty query received."
                }))
                continue

            # Send "thinking" status
            await websocket.send_text(json.dumps({
                "type": "status",
                "content": "thinking"
            }))

            # ✅ start_time as ISO string — safe for serialization
            initial_state = {
                "user_query": user_query,
                "start_time": datetime.now().isoformat(),
                "user_id" :current_user["user_id"]
            }

            try:
                # ✅ Correct unpacking: (stream_mode, chunk)
                async for stream_mode, chunk in compiled_workflow.astream(
                    initial_state,
                    stream_mode=["updates", "custom"],
                ):
                    # ✅ Handle custom writer() calls from nodes
                    if stream_mode == "custom":
                        if isinstance(chunk, dict) and "Status" in chunk:
                            await websocket.send_text(json.dumps({
                                "type": "status",
                                "content": chunk["Status"]
                            }))

                    # ✅ Handle node state updates
                    elif stream_mode == "updates":
                        for node_name, state_update in chunk.items():
                            if not isinstance(state_update, dict):
                                continue

                            # Send response if present
                            if state_update.get("response"):
                                await websocket.send_text(json.dumps({
                                    "type": "answer",
                                    "content": state_update["response"],
                                    "source": node_name,
                                }))

                            # Send error if present
                            if state_update.get("error"):
                                await websocket.send_text(json.dumps({
                                    "type": "error",
                                    "content": state_update["error"],
                                }))

                            # Send web search results if present
                            if state_update.get("web_search_results"):
                                await websocket.send_text(json.dumps({
                                    "type": "sources",
                                    "content": state_update["web_search_results"],
                                }))

                            # Send relevant docs if present
                            if state_update.get("relevant_docs"):
                                docs = [
                                    {
                                        "content": (
                                            doc.page_content[:200]
                                            if hasattr(doc, "page_content")
                                            else str(doc)[:200]
                                        ),
                                        "metadata": (
                                            doc.metadata
                                            if hasattr(doc, "metadata")
                                            else {}
                                        ),
                                    }
                                    for doc in state_update["relevant_docs"]
                                ]
                                await websocket.send_text(json.dumps({
                                    "type": "sources",
                                    "content": docs,
                                }))

                # ✅ Notify client that streaming is complete
                await websocket.send_text(json.dumps({
                    "type": "done",
                    "content": "Stream complete"
                }))

            except Exception as workflow_error:
                print(f"Workflow error: {workflow_error}")
                await websocket.send_text(json.dumps({
                    "type": "error",
                    "content": f"Processing error: {str(workflow_error)}"
                }))

    except WebSocketDisconnect:
        print("WebSocket disconnected")
    except Exception as e:
        print(f"WebSocket error: {e}")
        try:
            await websocket.send_text(json.dumps({
                "type": "error",
                "content": str(e)
            }))
        except Exception:
            pass