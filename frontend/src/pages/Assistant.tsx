import { useEffect, useState, useRef } from "react";
import { Bot, Send, Sparkles } from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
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

export default function Assistant() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [engineModel, setEngineModel] = useState<string>("Groq · LLaMA 3.3 70B");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const userName = localStorage.getItem("user_name") || "Ismail";

  useEffect(() => {
    // Message de bienvenue initial personnalisé
    const now = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    setMessages([
      {
        id: "msg-welcome",
        sender: "bot",
        text: `Bonjour ${userName} ! 👋 Je suis votre assistant financier intelligent Smart Expense AI, propulsé par l'IA (Groq LLaMA 3.3 70B).\n\nJe suis connecté en temps réel à vos transactions, vos prévisions Machine Learning et vos objectifs d'épargne. Comment puis-je vous aider aujourd'hui ?`,
        timestamp: now,
      },
    ]);
  }, [userName]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isTyping) return;

    const userTimestamp = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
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

      const botTimestamp = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      const botReply = response.data?.reply || "Je n'ai pas pu formuler de réponse à cette demande.";
      if (response.data?.model) {
        setEngineModel(response.data.model.includes("llama") ? "Groq · LLaMA 3.3 70B" : "Moteur IA Certifié");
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
      const botTimestamp = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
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
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <h1 className="welcome-title">Assistant IA</h1>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 11,
                  padding: "4px 10px",
                  borderRadius: 20,
                  background: "rgba(16, 185, 129, 0.12)",
                  color: "var(--accent-primary)",
                  fontWeight: 600,
                  border: "1px solid rgba(16, 185, 129, 0.25)",
                }}
              >
                <Sparkles size={12} />
                {engineModel}
              </span>
            </div>
            <p className="welcome-subtitle">
              Posez vos questions sur vos finances, obtenez des conseils personnalisés fondés sur vos données réelles.
            </p>
          </div>
        </div>

        {/* Chat Container */}
        <div className="chat-window">
          <div className="chat-messages">
            {messages.map((msg) => (
              <div key={msg.id} className={`chat-bubble-row ${msg.sender}`}>
                {msg.sender === "bot" ? (
                  <div className="bot-avatar">
                    <Bot size={20} />
                  </div>
                ) : (
                  <div className="avatar-circle" style={{ width: 36, height: 36, fontSize: 13 }}>
                    {userName.charAt(0).toUpperCase()}
                  </div>
                )}

                <div className={`chat-bubble ${msg.sender}`}>
                  <div style={{ whiteSpace: "pre-line" }}>{msg.text}</div>
                  <div
                    style={{
                      fontSize: 10,
                      marginTop: 6,
                      textAlign: msg.sender === "user" ? "right" : "left",
                      opacity: 0.7,
                    }}
                  >
                    {msg.timestamp}
                  </div>
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="chat-bubble-row bot">
                <div className="bot-avatar">
                  <Bot size={20} />
                </div>
                <div className="chat-bubble bot" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Sparkles size={16} className="animate-spin" style={{ color: "var(--accent-primary)" }} />
                  <span>L'assistant IA consulte vos données financières et réfléchit...</span>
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
                {prompt}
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
