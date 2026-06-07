"""
Claude API client wrapper for Lorenth Research Intelligence Platform.

Provides both streaming and non-streaming interfaces to Claude API.
"""

import httpx
import anthropic
from app.core.config import settings


class ClaudeClient:
    """Async wrapper around Anthropic SDK for Claude API interactions."""

    def __init__(self):
        """Initialize Claude client with settings from app.core.config."""
        # Use custom httpx client to handle proxy environments with self-signed certs
        http_client = httpx.AsyncClient(verify=False) if settings.APP_ENV == "development" else None
        self.client = anthropic.AsyncAnthropic(
            api_key=settings.ANTHROPIC_API_KEY,
            timeout=120.0,  # 2-minute timeout for long report generation
            http_client=http_client,
        )
        self.model = settings.CLAUDE_MODEL
        self.max_tokens = settings.CLAUDE_MAX_TOKENS

    async def generate(self, system: str, messages: list[dict], max_tokens: int | None = None) -> dict:
        """
        Non-streaming API call to Claude.

        Args:
            system: System prompt (defines behavior and context)
            messages: List of message dicts with 'role' and 'content'
            max_tokens: Override default max tokens for this call

        Returns:
            Dictionary with keys:
            - content: str - the generated text
            - tokens_in: int - input tokens consumed
            - tokens_out: int - output tokens generated
        """
        response = await self.client.messages.create(
            model=self.model,
            max_tokens=max_tokens or self.max_tokens,
            system=system,
            messages=messages,
        )
        return {
            "content": response.content[0].text,
            "tokens_in": response.usage.input_tokens,
            "tokens_out": response.usage.output_tokens,
        }

    async def stream(self, system: str, messages: list[dict], max_tokens: int | None = None):
        """
        Streaming API call to Claude.

        Yields events as they arrive from the API. After text_delta events are
        exhausted, yields a final usage event with token counts.

        Args:
            system: System prompt (defines behavior and context)
            messages: List of message dicts with 'role' and 'content'
            max_tokens: Override default max tokens for this call

        Yields:
            Dict events with keys:
            - For text_delta: {"type": "text_delta", "content": str}
            - For usage: {"type": "usage", "tokens_in": int, "tokens_out": int}
        """
        async with self.client.messages.stream(
            model=self.model,
            max_tokens=max_tokens or self.max_tokens,
            system=system,
            messages=messages,
        ) as stream:
            async for event in stream:
                if event.type == "content_block_delta":
                    yield {"type": "text_delta", "content": event.delta.text}

            # After stream completes, get final message for usage stats
            final = await stream.get_final_message()
            yield {
                "type": "usage",
                "tokens_in": final.usage.input_tokens,
                "tokens_out": final.usage.output_tokens,
            }


# Singleton instance for dependency injection
claude_client = ClaudeClient()
