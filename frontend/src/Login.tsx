
import { useState } from "react";
import type { FormEvent } from "react";
import { FileText, Sparkles, ArrowRight } from "lucide-react";
import "./Login.css";

type LoginProps = {
  onLogin: (name: string) => void;
};

function Login({ onLogin }: LoginProps) {
  const [name, setName] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const cleanedName = name.trim();

    if (cleanedName.length < 2) {
      alert("Please enter your name.");
      return;
    }

    onLogin(cleanedName);
  }

  return (
    <main className="login-page">
      <div className="login-card">

        <div className="login-brand">
          <div className="login-logo">
            <FileText size={27} />
          </div>
          <div>
            <h2>DocuMind</h2>
            <span>AI DOCUMENT WORKSPACE</span>
          </div>
        </div>

        <div className="login-icon">
          <Sparkles size={27} />
        </div>

        <p className="login-eyebrow">YOUR SMARTER WORKSPACE</p>

        <h1>Welcome to DocuMind</h1>

        <p className="login-description">
          Your documents, your ideas and your AI assistant.
          Everything in one simple workspace.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="user-name">What should we call you?</label>

          <input
            id="user-name"
            type="text"
            placeholder="Enter your name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            required
            minLength={2}
          />

          <button type="submit">
            Enter workspace
            <ArrowRight size={18} />
          </button>
        </form>

        <div className="login-footer">
          <Sparkles size={14} />
          Powered by intelligent document assistance
        </div>

      </div>
    </main>
  );
}

export default Login;
