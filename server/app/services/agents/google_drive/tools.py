import json

from langchain_core.tools import tool

from app.services.agents.google_drive.client import get_drive_client

MAX_TEXT_LENGTH = 8000
FILE_FIELDS = "id,name,mimeType,modifiedTime,webViewLink"

EXPORT_TYPES = {
    "application/vnd.google-apps.document": "text/plain",
    "application/vnd.google-apps.spreadsheet": "text/csv",
    "application/vnd.google-apps.presentation": "text/plain",
}


def is_plain_text(mime_type: str) -> bool:
    return mime_type.startswith("text/") or mime_type in (
        "application/json",
        "application/xml",
    )


def create_drive_tools(session, user_id: str):

    @tool
    async def drive_search_files(query: str = "", limit: int = 10) -> str:
        """
        Search the user's Google Drive by file name and content.
        An empty query returns the most recently changed files.
        """
        client = await get_drive_client(session, user_id)
        params = {
            "pageSize": min(limit, 25),
            "fields": f"files({FILE_FIELDS})",
            "q": "trashed = false",
        }
        if query:
            escaped = query.replace("\\", "\\\\").replace("'", "\\'")
            params[
                "q"
            ] += f" and (name contains '{escaped}' or fullText contains '{escaped}')"
        else:
            # Drive rejects orderBy together with a fullText search
            params["orderBy"] = "modifiedTime desc"

        listing = await client.request("GET", "/files", params=params)
        files = listing.get("files", [])
        return json.dumps(
            {"query": query, "count": len(files), "files": files},
            ensure_ascii=False,
        )

    @tool
    async def drive_read_file(file_id: str) -> str:
        """
        Read the text of one Drive file by the id from drive_search_files.
        Works for Google Docs, Sheets (as CSV), Slides and plain text files.
        """
        client = await get_drive_client(session, user_id)
        meta = await client.request(
            "GET", f"/files/{file_id}", params={"fields": FILE_FIELDS}
        )
        mime_type = meta.get("mimeType", "")

        if mime_type in EXPORT_TYPES:
            response = await client.send_request(
                "GET",
                f"/files/{file_id}/export",
                params={"mimeType": EXPORT_TYPES[mime_type]},
            )
        elif is_plain_text(mime_type):
            response = await client.send_request(
                "GET", f"/files/{file_id}", params={"alt": "media"}
            )
        else:
            return json.dumps(
                {
                    **meta,
                    "text": None,
                    "note": "This file type can't be read as text. Share the link instead.",
                },
                ensure_ascii=False,
            )

        text = response.text
        return json.dumps(
            {
                **meta,
                "text": text[:MAX_TEXT_LENGTH],
                "truncated": len(text) > MAX_TEXT_LENGTH,
            },
            ensure_ascii=False,
        )

    return [drive_search_files, drive_read_file]
