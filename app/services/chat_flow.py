from langgraph.graph import StateGraph,START,END
from langgraph.config import get_stream_writer
from typing import TypedDict,Optional,Literal,List
from datetime import datetime
from app.utils import llm,vector_store
import logging
from langchain_core.documents import Document
from langchain_core.tools import Tool
from langchain_tavily import TavilySearch
from qdrant_client.models import (
    Filter,
    FieldCondition,
    MatchValue,
)
from qdrant_client.http import models 
class ChatState(TypedDict):
    user_query : str
    start_time : str 
    user_id  : Optional[int]
    intent     :Optional[str]
    end_time   : Optional[str]=None
    guardrails : Optional[bool]
    pii_info   : Optional[List[str]]
    search_docs:Optional[List[Document]]
    response   : Optional[str]
    web_search_results:Optional[List[str]]
    error      : Optional[str]

class IntentRoute(TypedDict):
    intent     : Literal['Greeting','DocumentSearch','WebSearch'] 
    reason     : str

def analyze_query(state : ChatState):
    try:
        print("Identifying the Intent of the User..")

        writer = get_stream_writer()

        user_message = state.get("user_query")

        llm_with_structured_output = llm.with_structured_output(schema=IntentRoute)

        prompt = f"""You are a high-precision Intent Classifier for a corporate assistant. 
                    Your goal is to categorize user messages into one of three intents.
                    ### INTENT DEFINITIONS:
                    1. Greeting: Casual conversation, hellos, goodbyes, or polite small talk.
                    2. DocumentSearch: Questions about internal company policies, manuals, or specific files (e.g., "What is the WFH policy?").
                    3. WebSearch: General knowledge questions, news, or external facts not found in internal documents (e.g., "What is the price of Bitcoin?").
                    The User Message is : {user_message}
                    """

        intent_result = llm_with_structured_output.invoke(input=prompt)

        writer({"Status":"Understanding the User Intent"})

        print("Intent Identified as :" ,intent_result["intent"])

        state["intent"] = intent_result["intent"]

        print("Reason of Choosing Intent : ",intent_result["reason"])

        return state
    
    except Exception as e:
        state["error"] =str(e)
        raise e
    
def route_next_step(state : ChatState):
    try :
        print("Routing to the Next Step based on the Intent..")
        intent = state.get("intent")
        return intent
    except Exception as e:
        state["error"] =str(e)
        raise e 
    
class RightDocument(TypedDict):

    documents : List[str]
    relevancy : int
    reason : str
    
def search_knowledge_base(state: ChatState):

    try :

        writer = get_stream_writer()

        print("Searcching the Knowledge Base for Relevant Documents..")

        user_id = state.get("user_id")

        print(user_id)

        vector_store.client.create_payload_index(
        collection_name=vector_store.collection_name,
        field_name="metadata.user_id",
        field_schema=models.PayloadSchemaType.INTEGER,
        wait=True,
        )

        writer({"Status":"Searching the Relevant Files"})

        search_results = vector_store.similarity_search_with_score(
            query=state.get("user_query"),
            k=3,
            score_threshold=0.8,
            filter=models.Filter(
                must=[
                    models.FieldCondition(
                        # You MUST use metadata.user_id because of your payload structure
                        key="metadata.user_id", 
                        match=models.MatchValue(value=user_id)
                    )
                ]
            )
        )

        state["search_docs"] = [doc for doc, score in search_results]

        print("Search Results Found : ",search_results)

        return state
    
    except Exception as e:
        state["error"] =str(e)
        raise e



def greeting_node(state:ChatState):
    try:

        user_message = state.get("user_query")

        writer = get_stream_writer()

        writer({"Status":"Greeting the User"})

        response = llm.invoke(input=user_message)

        return {"response":response.content}
    
    except Exception as e:
        state["error"] =str(e)
        raise e

def web_search_node(state : ChatState):

    try:

        user_message = state.get("user_query")

        writer = get_stream_writer()

        writer({"Status":"Searching the Web"})

        tool = TavilySearch(
            max_results=2,
            topic="general",
            api_key = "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",
            # include_answer=False,
            # include_raw_content=False,
            # include_images=False,
            # include_image_descriptions=False,
            # search_depth="basic",
            # time_range="day",
            # include_domains=None,
            # exclude_domains=None
        )

        search_results = tool.invoke(input=user_message)

        print("Web Search Results Found : ",search_results)

        prompt = f"You are a Web Research Assistant ! .The user is asking for the real time info from the web .Based on the user messsage {user_message} Please find in the with the search results {search_results} and answer the request of the user from the context found"

        result = llm.invoke(prompt)
        
        return {"web_search_results":search_results,"response":result.content}
    
    except Exception as e:
        print(e)
        state["error"] = str(e)


def chat_workflow():

    graph = StateGraph(state_schema=ChatState)

    graph.add_node("user_intent",analyze_query)
    graph.add_node("greeting",greeting_node)
    graph.add_node("search_docs",search_knowledge_base)
    graph.add_node("web_search",web_search_node)

    graph.add_edge(START,"user_intent")
    graph.add_conditional_edges(
        source="user_intent",
        path=route_next_step,
        path_map={
            "Greeting":"greeting",
            "DocumentSearch":"search_docs",
            "WebSearch":"web_search"
            }
    )

    graph.add_edge("greeting",END)
    graph.add_edge("search_docs",END)
    graph.add_edge("web_search",END)

    graph.compile()

    return graph
