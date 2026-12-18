import { useEffect, useState, useRef } from "react";
import {
  Bot,
  Send,
  Sparkles,
  RotateCcw,
  Copy,
  Check,
  ShieldCheck,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import MarkdownMessage from "../components/MarkdownMessage";
import { askAssistant } from "../services/api";

interface Message {
  id: string;
  sender: "user" | "bot";
  text: string;
  timestamp: string;
  model?: string;
}

const QUICK_PROMPTS = [
  "Quelle est ma prévision de dépenses pour le mois prochain ?",
  "Comment atteindre mon objectif plus rapidement ?",
  "Ai-je des dépenses anormales récemment ?",
  "Quel est mon solde et mon bilan actuel ?",
];

function createWelcomeMessage(userName: string): Message {
  return {
    id: `msg-welcome-${Date.now()}`,
    sender: "bot",
    text: `Bonjour **${userName}** ! 👋 Je suis votre assistant financier **Smart Expense AI**.\n\nJe suis connecté en temps réel à vos transactions, vos factures fixes, vos prévisions Machine Learning et vos objectifs d'épargne en **MAD**.\n\n• Posez-moi une question libre ci-dessous ou cliquez sur une suggestion rapide.`,
    timestamp: new Date().toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

export default function Assistant() {
  const userName = localStorage.getItem("user_name") || "Ismail";
  const [messages, setMessages] = useState<Message[]>(() => [
    createWelcomeMessage(userName),
  ]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [engineModel, setEngineModel] = useState<string>("Groq IA · Connecté");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const handleReset = () => {
    if (isTyping) return;
    setMessages([createWelcomeMessage(userName)]);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard indisponible
    }
  };

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isTyping) return;

    const userTimestamp = new Date().toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const userMsg: Message = {
      id: `usr-${Date.now()}`,
      sender: "user",
      text,
      timestamp: userTimestamp,
    };

    const currentHistory = [...messages, userMsg];
    setMessages(currentHistory);
    setInputText("");
    setIsTyping(true);

    try {
      const response = await askAssistant(
        text,
        currentHistory.slice(-6).map((m) => ({ sender: m.sender, text: m.text }))
      );

      const botTimestamp = new Date().toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      });
      const botReply =
        response.data?.reply ||
        "Je n'ai pas pu formuler de réponse à cette demande.";
      if (response.data?.model) {
        setEngineModel(
          response.data.source === "groq"
            ? `Groq · ${response.data.model}`
            : "Moteur IA Certifié"
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          sender: "bot",
          text: botReply,
          timestamp: botTimestamp,
          model: response.data?.model,
        },
      ]);
    } catch {
      const botTimestamp = new Date().toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          sender: "bot",
          text: `⚠️ Désolé, le service d'analyse financière est temporairement indisponible. Assurez-vous que le backend FastAPI est démarré sur le port 8000.`,
          timestamp: botTimestamp,
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Header />

        <div className="welcome-row">
          <div>
            <h1 className="welcome-title">Assistant IA</h1>
            <p className="welcome-subtitle">
              Analyse conversationnelle fondée exclusivement sur vos données financières réelles.
            </p>
          </div>
        </div>

        {/* Chat Container */}
        <div className="chat-window">
          {/* Chat Top Bar */}
          <div className="chat-topbar">
            <div className="chat-topbar-left">
              <div className="chat-status-dot" />
              <span className="chat-model-badge">
                <Sparkles size={13} />
                <span>{engineModel}</span>
              </span>
              <span className="chat-grounding-note">
                <ShieldCheck size={13} />
                <span>Zéro chiffre inventé</span>
              </span>
            </div>

            <button
              type="button"
              className="chat-reset-btn"
              onClick={handleReset}
              disabled={isTyping}
              title="Réinitialiser la conversation"
            >
              <RotateCcw size={14} />
              <span>Nouvelle discussion</span>
            </button>
          </div>

          <div className="chat-messages">
            {messages.map((msg) => (
              <div key={msg.id} className={`chat-bubble-row ${msg.sender}`}>
                {msg.sender === "bot" ? (
                  <div className="bot-avatar">
                    <Bot size={20} />
                  </div>
                ) : (
                  <div
                    className="avatar-circle"
                    style={{ width: 38, height: 38, fontSize: 13 }}
                  >
                    {userName.charAt(0).toUpperCase()}
                  </div>
                )}

                <div className={`chat-bubble ${msg.sender}`}>
                  {msg.sender === "bot" ? (
                    <MarkdownMessage text={msg.text} />
                  ) : (
                    <div style={{ whiteSpace: "pre-line" }}>{msg.text}</div>
                  )}

                  <div className="chat-bubble-footer">
                    <span>{msg.timestamp}</span>
                    {msg.sender === "bot" && (
                      <button
                        type="button"
                        className="chat-copy-btn"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        title="Copier la réponse"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check size={12} />
                            <span>Copié</span>
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            <span>Copier</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="chat-bubble-row bot">
                <div className="bot-avatar">
                  <Bot size={20} />
                </div>
                <div className="chat-bubble bot chat-typing-bubble">
                  <div className="typing-dots">
                    <span />
                    <span />
                    <span />
                  </div>
                  <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                    L&apos;assistant IA analyse vos données...
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompts Bar */}
          <div className="quick-prompts-bar">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="prompt-pill"
                onClick={() => handleSend(prompt)}
                disabled={isTyping}
              >
                <Sparkles size={12} style={{ color: "var(--primary)", flexShrink: 0 }} />
                <span>{prompt}</span>
              </button>
            ))}
          </div>

          {/* Input Form */}
          <form
            className="chat-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <input
              type="text"
              placeholder="Posez votre question (ex : Quelle est ma prévision le mois prochain ?)..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isTyping}
            />
            <button
              type="submit"
              className="send-btn"
              disabled={!inputText.trim() || isTyping}
              title="Envoyer"
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
