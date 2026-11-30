from langchain_core.messages import AIMessage
from langchain_core.runnables import RunnableLambda

from app.prompts.agents.visualize_prompt import CHART_PROMPT
from app.schemas.agents.chart_schema import ChartOutput
from app.services.gemini import gemini_llm


def create_visualize_agent(llm):
    chart_llm = llm.with_structured_output(ChartOutput).with_fallbacks(
        [gemini_llm(max_tokens=2048).with_structured_output(ChartOutput)]
    )

    async def run(inputs: dict) -> dict:
        chart = await chart_llm.ainvoke([("system", CHART_PROMPT), *inputs["messages"]])
        return {"messages": [AIMessage(content=chart.to_markdown())]}

    return RunnableLambda(run)
