import json
from typing import Literal

from pydantic import BaseModel, Field, model_validator

ChartType = Literal[
    "bar",
    "horizontal-bar",
    "stacked-bar",
    "line",
    "area",
    "stacked-area",
    "pie",
    "donut",
    "scatter",
    "radar",
]


class ChartRow(BaseModel):
    label: str = Field(description="Category, date or x value for this row")
    values: list[float] = Field(description="One number per series, in series order")


class ChartOutput(BaseModel):
    type: ChartType
    title: str = Field(description="Short chart title")
    x_label: str = Field(description="Name of what the row labels are, e.g. country")
    series: list[str] = Field(min_length=1, description="Names of the numeric series")
    rows: list[ChartRow] = Field(min_length=1)
    takeaway: str = Field(description="One or two sentence takeaway")

    @model_validator(mode="after")
    def values_match_series(self) -> "ChartOutput":
        if any(len(row.values) != len(self.series) for row in self.rows):
            raise ValueError("Each row needs one value per series")
        return self

    def to_markdown(self) -> str:
        labels: list[str | float] = [row.label for row in self.rows]
        if self.type == "scatter":
            try:
                labels = [float(label) for label in labels]
            except ValueError:
                pass

        spec = {
            "type": self.type,
            "title": self.title,
            "xKey": self.x_label,
            "series": self.series,
            "data": [
                {self.x_label: label, **dict(zip(self.series, row.values))}
                for label, row in zip(labels, self.rows)
            ],
        }
        return f"```chart\n{json.dumps(spec)}\n```\n\n{self.takeaway}"
