
import React, { useState, useRef, useEffect } from "react";
import "./ProjectCompanion.css";

const API_URL = "http://127.0.0.1:8000";

// Format bold and italic text
const renderInlineFormatting = (text) => {
  const parts = String(text).split(
    /(\*\*\*.*?\*\*\*|\*\*.*?\*\*|__.*?__|\*.*?\*|_.*?_)/g
  );

  return parts.map((part, index) => {
    if (
      (part.startsWith("***") && part.endsWith("***")) ||
      (part.startsWith("___") && part.endsWith("___"))
    ) {
      return <strong key={index}><em>{part.slice(3, -3)}</em></strong>;
    }

    if (
      (part.startsWith("**") && part.endsWith("**")) ||
      (part.startsWith("__") && part.endsWith("__"))
    ) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }

    if (
      (part.startsWith("*") && part.endsWith("*")) ||
      (part.startsWith("_") && part.endsWith("_"))
    ) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }

    return part;
  });
};

// Format headings, paragraphs, bullet points and numbered lists
const renderFormattedAnswer = (text) => {
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  const elements = [];
  let paragraph = [];
  let listItems = [];
  let listType = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      elements.push(
        <p className="pc-answer-paragraph" key={`p-${elements.length}`}>
          {renderInlineFormatting(paragraph.join(" "))}
        </p>
      );
      paragraph = [];
    }
  };

  const flushList = () => {
    if (!listItems.length) return;

    const ListTag = listType === "number" ? "ol" : "ul";

    elements.push(
      <ListTag className="pc-answer-list" key={`list-${elements.length}`}>
        {listItems.map((item, index) => (
          <li key={index}>{renderInlineFormatting(item)}</li>
        ))}
      </ListTag>
    );

    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine) => {
    const line = rawLine.trim();

    if (!line) {
      flushParagraph();
      flushList();
      return;
    }

    if (/^[-*_]{3,}$/.test(line)) {
      flushParagraph();
      flushList();
      return;
    }

    const headingMatch = line.match(/^#{1,6}\s+(.+)$/);

    if (headingMatch) {
      flushParagraph();
      flushList();

      elements.push(
        <h4 className="pc-answer-heading" key={`h-${elements.length}`}>
          {renderInlineFormatting(headingMatch[1])}
        </h4>
      );
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    const numberMatch = line.match(/^\d+[.)]\s+(.+)$/);

    if (bulletMatch || numberMatch) {
      flushParagraph();

      const currentType = numberMatch ? "number" : "bullet";

      if (listType && listType !== currentType) {
        flushList();
      }

      listType = currentType;
      listItems.push((bulletMatch || numberMatch)[1]);
      return;
    }

    flushList();
    paragraph.push(line);
  });

  flushParagraph();
  flushList();

  return elements;
};

const ProjectCompanion = ({ isOpen, onOpen, onClose }) => {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(null);

  const [messages, setMessages] = useState([
    {
      type: "bot",
      text: "Hiii! I'm your Project Companion! 💜 Ask me anything about your AI Career Companion workspace.",
    },
  ]);

  const chatMessagesRef = useRef(null);

  useEffect(() => {
    if (isOpen && chatMessagesRef.current) {
      chatMessagesRef.current.scrollTo({
        top: chatMessagesRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, loading, isOpen]);

  const handleSend = async () => {
    const trimmedMessage = message.trim();

    if (!trimmedMessage || loading) return;

    const token = localStorage.getItem("accessToken");

    if (!token) {
      setMessages((previous) => [
        ...previous,
        {
          type: "bot",
          text: "Please login first to chat with Project Companion.",
        },
      ]);
      return;
    }

    setMessages((previous) => [
      ...previous,
      { type: "user", text: trimmedMessage },
    ]);

    setMessage("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: trimmedMessage,
          session_id: sessionId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "AI response could not be generated."
        );
      }

      setSessionId(data.session_id);

      setMessages((previous) => [
        ...previous,
        {
          type: "bot",
          text: data.answer || "No response received from AI.",
        },
      ]);
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          type: "bot",
          text: `Sorry! ${error.message}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        className="pc-floating-button"
        onClick={isOpen ? onClose : onOpen}
        aria-label="Open Project Companion"
      >
        <img
          src="/project-companion-mascot.png.jpeg"
          alt="Project Companion mascot"
        />
        <span className="pc-floating-sparkle">✦</span>
      </button>

      {isOpen && (
        <div className="pc-chat-panel">
          <div className="pc-chat-header">
            <div className="pc-chat-avatar">
              <img
                src="/project-companion-mascot.png.jpeg"
                alt="Project Companion"
              />
            </div>

            <div className="pc-chat-title">
              <strong>Project Companion</strong>
              <span><i /> Your little AI buddy</span>
            </div>

            <button
              className="pc-close-button"
              onClick={onClose}
              aria-label="Close chat"
            >
              ×
            </button>
          </div>

          <div className="pc-chat-welcome">
            <img
              src="/project-companion-mascot.png.jpeg"
              alt="Cute AI mascot"
            />
            <h3>Hiii! ✨</h3>
            <p>I'm here to help you with your career workspace!</p>
          </div>

          <div className="pc-messages" ref={chatMessagesRef}>
            {messages.map((item, index) => (
              <div key={index} className={`pc-message ${item.type}`}>
                {item.type === "bot" ? (
                  <div className="pc-formatted-answer">
                    {renderFormattedAnswer(item.text)}
                  </div>
                ) : (
                  <p className="pc-user-text">{item.text}</p>
                )}
              </div>
            ))}

            {loading && (
              <div className="pc-message bot">
                <div className="pc-formatted-answer">
                  <p className="pc-answer-paragraph">Thinking... 💜</p>
                </div>
              </div>
            )}
          </div>

          <div className="pc-chat-input">
            <input
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") handleSend();
              }}
              placeholder="Ask your little buddy..."
              disabled={loading}
            />

            <button
              onClick={handleSend}
              aria-label="Send message"
              disabled={loading || !message.trim()}
            >
              ➤
            </button>
          </div>

          <div className="pc-chat-footer">
            Made with ♡ for your career journey
          </div>
        </div>
      )}
    </>
  );
};

export default ProjectCompanion;
