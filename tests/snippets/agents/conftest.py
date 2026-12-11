from langchain_core.language_models.fake_chat_models import FakeMessagesListChatModel


class ToolFakeChat(FakeMessagesListChatModel):
    """Scripted chat model that accepts bind_tools, so agent code can run offline."""

    def bind_tools(self, tools, **kwargs):
        return self
