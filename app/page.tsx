"use client";

/* eslint-disable react-hooks/set-state-in-effect, react-hooks/static-components */

import { ChangeEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";

type View = "today" | "study" | "review" | "library" | "progress";
type Example = { context: string; english: string; portuguese: string };
type Word = {
  id: number; word: string; meaningsPtBr: string[];
  pronunciation: { ipaUs: string; ptBrApproximation: string };
  partOfSpeech: string[]; cefr: string; sources: string[]; usageNote: string; examples: Example[];
};
type ReviewPlan = { batchStart: number; interval: number; due: string; completed: boolean };
type Progress = {
  currentStart: number; studiedIds: number[]; sentences: Record<string, string>;
  intentions: Record<string, string>; notes: Record<string, string>;
  completedBatches: number[]; reviewCount: number; voiceReviewCount: number; lastStudyDate: string | null;
  reviewPlans: ReviewPlan[];
};

const VERSION = "1.1.1";
const STORAGE_KEY = "ingles-real-progress-v1";
const AUDIO_RATE_KEY = "ingles-real-audio-rate-v1";
const AUDIO_RATES = [1, .25, .5, .75] as const;
const AUDIO_RATE_LABELS = ["Natural", "0,25×", "0,50×", "0,75×"] as const;
const INITIAL: Progress = { currentStart: 1, studiedIds: [], sentences: {}, intentions: {}, notes: {}, completedBatches: [], reviewCount: 0, voiceReviewCount: 0, lastStudyDate: null, reviewPlans: [] };
const NAV: { id: View; label: string }[] = [
  { id: "today", label: "Hoje" }, { id: "study", label: "Estudar" }, { id: "review", label: "Revisar" },
  { id: "library", label: "Biblioteca" }, { id: "progress", label: "Progresso" },
];
const GUIDANCE: Record<string, { focus: string; mistake: string; pattern: string }> = {
  you: { focus: "You pode significar você ou vocês. A situação mostra se falamos com uma ou várias pessoas.", mistake: "Ao falar diretamente com alguém, use you — não he ou she.", pattern: "Do you + verbo...? / Can I + verbo + you...?" },
  I: { focus: "I é usado quando você fala de si mesmo e sempre é escrito com letra maiúscula.", mistake: "Escrever i minúsculo. O pronome I é maiúsculo até no meio da frase.", pattern: "I + verbo + complemento." },
  be: { focus: "Be é a forma-base de ser ou estar. Depois de to e de modais, ele permanece be.", mistake: "Não escolha ser ou estar antes de observar a frase completa.", pattern: "to be + característica / lugar / função." },
  the: { focus: "The aponta para algo específico ou conhecido na conversa: o, a, os ou as.", mistake: "Não use the diante de todo substantivo só porque há um artigo em português.", pattern: "the + coisa específica." },
  to: { focus: "To pode indicar direção ou marcar o infinitivo. Em want to go, ele conecta want ao verbo go.", mistake: "Não atribua a mesma tradução a todo to; identifique primeiro sua função.", pattern: "want to + verbo / go to + lugar." },
  a: { focus: "A apresenta uma pessoa ou coisa não específica e vem antes de som consonantal.", mistake: "Antes de som de vogal, normalmente usamos an.", pattern: "a + substantivo singular contável." },
  it: { focus: "It retoma coisa, animal, situação ou ideia e ocupa o sujeito em frases sobre clima e tempo.", mistake: "Em inglês, não omita o sujeito: ‘Estava escuro’ vira It was dark.", pattern: "It is/was + descrição." },
  that: { focus: "That pode apontar para algo ou conectar duas partes da frase com sentido de que.", mistake: "Nem todo that significa aquele; observe se ele aponta ou conecta.", pattern: "that + substantivo / verbo + that + oração." },
  and: { focus: "And liga palavras, ações ou ideias do mesmo conjunto.", mistake: "Evite ligar ideias demais e formar uma frase longa sem clareza.", pattern: "ideia A + and + ideia B." },
  of: { focus: "Of cria relações de quantidade, parte, conteúdo ou pertencimento e aparece em blocos frequentes.", mistake: "Aprenda combinações como a lot of juntas, sem traduzir apenas of.", pattern: "a lot of + substantivo / part of + grupo." },
};

function volumeFor(id: number) { return Math.min(30, Math.max(1, Math.ceil(id / 100))); }
function plansForBatch(batchStart: number): ReviewPlan[] {
  return [1, 3, 7, 14, 30].map(interval => {
    const due = new Date(); due.setDate(due.getDate() + interval);
    return { batchStart, interval, due: due.toISOString().slice(0, 10), completed: false };
  });
}
async function fetchVolume(volume: number): Promise<Word[]> {
  const result = await fetch(`/data/volume-${String(volume).padStart(2, "0")}.json`);
  if (!result.ok) throw new Error("Conteúdo indisponível");
  return result.json();
}
function escapeRegExp(value: string) { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function Context({ value }: { value: string }) { return <span className={`context-tag ${value}`}>{value === "casa" ? "Casa e rotina" : value === "trabalho" ? "Trabalho" : "Vida social"}</span>; }
function Icon({ children }: { children: ReactNode }) { return <span className="icon" aria-hidden="true">{children}</span>; }
function Highlight({ text, target }: { text: string; target: string }) {
  const parts = text.split(new RegExp(`(\\b${escapeRegExp(target)}\\b)`, "gi"));
  return <>{parts.map((part, index) => part.toLowerCase() === target.toLowerCase() ? <mark key={index}>{part}</mark> : part)}</>;
}
function HighlightMany({ text, targets }: { text: string; targets: string[] }) {
  const expression = new RegExp(`(\\b(?:${targets.map(escapeRegExp).join("|")})\\b)`, "gi");
  const targetSet = new Set(targets.map(target => target.toLowerCase()));
  return <>{text.split(expression).map((part, index) => targetSet.has(part.toLowerCase()) ? <mark key={index}>{part}</mark> : part)}</>;
}
function sentenceLogic(example: Example, word: Word) {
  const sentence = example.english; const notes: string[] = [];
  if (/^Do\b/i.test(sentence)) notes.push("Do abre uma pergunta no presente. Aqui ele é auxiliar e não significa ‘fazer’.");
  else if (/^Did\b/i.test(sentence)) notes.push("Did coloca a pergunta no passado; o verbo principal volta à forma básica.");
  else if (/^(Can|Could)\b/i.test(sentence)) notes.push("Can/Could vem antes do sujeito em perguntas sobre capacidade, possibilidade ou pedido.");
  else if (/^Why don['’]t\b/i.test(sentence)) notes.push("Why don’t we...? é um padrão natural para sugerir: ‘Por que não...?’");
  else notes.push("A frase segue a ordem mais comum do inglês: sujeito, verbo e o restante da informação.");
  if (/\bto\s+[a-z]+\b/i.test(sentence)) notes.push("To antes de um verbo ajuda a formar o infinitivo e pode desaparecer como palavra separada na tradução.");
  if (/\bthe\b/i.test(sentence)) notes.push("The indica algo específico ou identificado pelo contexto.");
  if (/\b(a|an)\b/i.test(sentence)) notes.push("A/An apresenta um substantivo singular não específico.");
  const visible = word.meaningsPtBr.some((meaning) => example.portuguese.toLowerCase().includes(meaning.toLowerCase()));
  notes.push(visible ? `Neste contexto, “${word.word}” transmite ${word.meaningsPtBr.join(" / ")}.` : `“${word.word}” não aparece palavra por palavra na tradução: sua função foi absorvida pelo português natural.`);
  return notes.slice(0, 4);
}

export default function Home() {
  const [view, setView] = useState<View>("today");
  const [progress, setProgress] = useState<Progress>(INITIAL);
  const [ready, setReady] = useState(false);
  const [batch, setBatch] = useState<Word[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [openLogic, setOpenLogic] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, string[]>>({});
  const [allWords, setAllWords] = useState<Word[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Word | null>(null);
  const [voiceRunning, setVoiceRunning] = useState(false);
  const [voicePaused, setVoicePaused] = useState(false);
  const [reviewStep, setReviewStep] = useState(0);
  const [audioRateIndex, setAudioRateIndex] = useState(0);
  const voiceRun = useRef(0);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setProgress({ ...INITIAL, ...JSON.parse(saved) });
      const savedRate = Number(localStorage.getItem(AUDIO_RATE_KEY));
      const savedIndex = AUDIO_RATES.findIndex(rate => rate === savedRate);
      if (savedIndex >= 0) setAudioRateIndex(savedIndex);
    } catch { /* local fallback */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); }, [progress, ready]);
  useEffect(() => {
    let live = true; setLoading(true);
    fetchVolume(volumeFor(progress.currentStart)).then(words => { if (live) { setBatch(words.filter(w => w.id >= progress.currentStart && w.id < progress.currentStart + 10)); setActiveIndex(0); } }).finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [progress.currentStart]);
  useEffect(() => {
    if (view !== "library" || allWords.length || libraryLoading) return;
    setLibraryLoading(true);
    Promise.all(Array.from({ length: 30 }, (_, i) => fetchVolume(i + 1))).then(v => setAllWords(v.flat().sort((a, b) => a.id - b.id))).finally(() => setLibraryLoading(false));
  }, [view, allWords.length, libraryLoading]);
  useEffect(() => () => { voiceRun.current += 1; window.speechSynthesis?.cancel(); }, []);

  const studied = batch.filter(w => progress.studiedIds.includes(w.id)).length;
  const percent = studied * 10;
  const activeWord = batch[activeIndex];
  const results = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return allWords.slice(0, 40);
    return allWords.filter(w => w.word.toLowerCase().includes(value) || w.meaningsPtBr.some(m => m.toLowerCase().includes(value)) || String(w.id).includes(value)).slice(0, 60);
  }, [query, allWords]);

  const audioRate = AUDIO_RATES[audioRateIndex];
  const audioRateLabel = AUDIO_RATE_LABELS[audioRateIndex];
  function cycleAudioRate() {
    setAudioRateIndex(index => {
      const next = (index + 1) % AUDIO_RATES.length;
      try { localStorage.setItem(AUDIO_RATE_KEY, String(AUDIO_RATES[next])); } catch { /* local fallback */ }
      return next;
    });
  }
  function speak(text: string, lang = "en-US", rate = audioRate) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const line = new SpeechSynthesisUtterance(text); line.lang = lang; line.rate = rate; window.speechSynthesis.speak(line);
  }

  function stopVoice() { voiceRun.current += 1; window.speechSynthesis?.cancel(); setVoiceRunning(false); setVoicePaused(false); }
  function navigate(next: View) { stopVoice(); setView(next); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function save(field: "sentences" | "intentions" | "notes", id: number, value: string) { setProgress(p => ({ ...p, [field]: { ...p[field], [id]: value } })); }
  function check(word: Word) {
    const sentence = (progress.sentences[word.id] || "").trim(); const messages: string[] = [];
    if (!sentence) messages.push("Escreva primeiro uma frase curta ligada à sua vida.");
    else {
      if (!new RegExp(`\\b${escapeRegExp(word.word)}\\b`, "i").test(sentence)) messages.push(`Inclua “${word.word}” para praticar esta palavra.`);
      if (/^i\b/.test(sentence)) messages.push("O pronome I deve ser escrito com letra maiúscula.");
      if (!/^[A-Z“"']/.test(sentence)) messages.push("Comece a frase com letra maiúscula.");
      if (!/[.!?]$/.test(sentence)) messages.push("Feche a frase com ponto, interrogação ou exclamação.");
      if (!messages.length) messages.push("A estrutura básica está pronta. Leia em voz alta e compare com o padrão reutilizável.");
    }
    setFeedback(f => ({ ...f, [word.id]: messages }));
  }
  function mark(word: Word) {
    setProgress(p => ({ ...p, studiedIds: p.studiedIds.includes(word.id) ? p.studiedIds : [...p.studiedIds, word.id], lastStudyDate: new Date().toISOString().slice(0, 10) }));
    if (activeIndex < batch.length - 1) setActiveIndex(i => i + 1);
  }
  function complete() {
    const start = progress.currentStart;
    setProgress(p => ({ ...p, completedBatches: p.completedBatches.includes(start) ? p.completedBatches : [...p.completedBatches, start], currentStart: Math.min(2991, p.currentStart + 10), reviewCount: p.reviewCount + 1, reviewPlans: p.reviewPlans?.some(plan => plan.batchStart === start) ? p.reviewPlans : [...(p.reviewPlans || []), ...plansForBatch(start)] }));
    setView("today");
  }
  function startVoice() {
    if (!batch.length || !("speechSynthesis" in window)) return;
    const run = ++voiceRun.current; setVoiceRunning(true); setVoicePaused(false); setReviewStep(0); window.speechSynthesis.cancel();
    const queue = batch.flatMap((word, index) => [
      { text: `Palavra ${index + 1}. Como você diz ${word.meaningsPtBr.join(" ou ")} em inglês?`, lang: "pt-BR", rate: .92 },
      { text: word.word, lang: "en-US", rate: audioRate }, { text: word.examples[0]?.english || word.word, lang: "en-US", rate: audioRate },
    ]);
    const play = (index: number) => {
      if (voiceRun.current !== run) return;
      if (index >= queue.length) { setVoiceRunning(false); setReviewStep(10); setProgress(p => ({ ...p, voiceReviewCount: p.voiceReviewCount + 1 })); return; }
      setReviewStep(Math.min(10, Math.floor(index / 3) + 1)); const item = queue[index]; const line = new SpeechSynthesisUtterance(item.text);
      line.lang = item.lang; line.rate = item.rate; line.onend = () => setTimeout(() => play(index + 1), index % 3 === 0 ? 2800 : 850); window.speechSynthesis.speak(line);
    }; play(0);
  }
  function togglePause() { if (!voiceRunning) return; if (voicePaused) speechSynthesis.resume(); else speechSynthesis.pause(); setVoicePaused(v => !v); }
  function exportData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ app: "Inglês Real", version: VERSION, progress }, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = `ingles-real-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(url);
  }
  function importData(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    file.text().then(text => { try { const parsed = JSON.parse(text); setProgress({ ...INITIAL, ...(parsed.progress || parsed) }); alert("Progresso restaurado com sucesso."); } catch { alert("Este arquivo não é um backup válido."); } }); event.target.value = "";
  }

  function WordDetail({ word, compact = false }: { word: Word; compact?: boolean }) {
    const guide = GUIDANCE[word.word.toLowerCase()] || { focus: word.usageNote, mistake: "Não traduza isoladamente. Observe a função e a frase completa.", pattern: `Crie uma frase curta usando “${word.word}”.` };
    return <div className={`word-detail ${compact ? "compact" : ""}`}>
      <div className="word-identity"><div><span className="word-number">PALAVRA {String(word.id).padStart(4, "0")}</span><div className="word-title-row"><h2>{word.word}</h2><button className="audio-button" aria-label={`Ouvir ${word.word}`} onClick={() => speak(word.word)}><Icon>)))</Icon></button></div><p className="meaning-line">{word.meaningsPtBr.join(" · ")}</p></div><div className="word-meta"><span>{word.pronunciation.ipaUs}</span><span>“{word.pronunciation.ptBrApproximation}”</span><span>{word.partOfSpeech.join(" · ")}</span><span>{word.cefr}</span></div></div>
      <div className="teaching-note"><span className="note-symbol">i</span><div><strong>O que você precisa perceber</strong><p>{guide.focus}</p></div></div>
      <div className="examples-stack"><div className="subheading"><span>Exemplos reais</span><small>Leia o inglês antes da tradução</small></div>
        {word.examples.map((example, index) => { const id = `${word.id}-${index}`; const expanded = compact || openLogic === id; return <article className="example-card" key={id}>
          <div className="example-topline"><Context value={example.context} /><button aria-label="Ouvir exemplo" onClick={() => speak(example.english)}><Icon>)))</Icon></button></div>
          <p className="english-example"><Highlight text={example.english} target={word.word} /></p><p className="portuguese-example">{example.portuguese}</p>
          {!compact && <button className="logic-toggle" onClick={() => setOpenLogic(expanded ? null : id)}><span>Entenda a lógica desta frase</span><b>{expanded ? "−" : "+"}</b></button>}
          {expanded && <div className="logic-panel">{sentenceLogic(example, word).map((note, i) => <p key={i}><span>{i + 1}</span>{note}</p>)}<div className="reusable-pattern"><strong>Padrão reutilizável</strong><code>{guide.pattern}</code></div></div>}
        </article>; })}
      </div>
      {!compact && <div className="practice-card"><div className="subheading"><span>Agora é sua vez</span><small>Use algo verdadeiro da sua rotina</small></div>
        <label><span>O que você quer dizer em português?</span><input value={progress.intentions[word.id] || ""} onChange={e => save("intentions", word.id, e.target.value)} placeholder="Ex.: Eu quero conversar com você amanhã." /></label>
        <label><span>Minha frase em inglês</span><textarea value={progress.sentences[word.id] || ""} onChange={e => save("sentences", word.id, e.target.value)} placeholder={`Escreva uma frase usando “${word.word}”...`} /></label>
        <label><span>Tradução ou lembrete pessoal <em>opcional</em></span><input value={progress.notes[word.id] || ""} onChange={e => save("notes", word.id, e.target.value)} placeholder="Uma observação para o seu eu de amanhã" /></label>
        <div className="practice-actions"><button className="button secondary" onClick={() => check(word)}>Fazer checagem básica</button><button className="audio-link" onClick={() => progress.sentences[word.id] && speak(progress.sentences[word.id])}><Icon>)))</Icon> Ouvir minha frase</button></div>
        {feedback[word.id] && <div className="feedback-box"><strong>Feedback estrutural</strong>{feedback[word.id].map((message, i) => <p key={i}>{message}</p>)}<small>Esta checagem local não substitui uma correção gramatical completa.</small></div>}
        <div className="mistake-tip"><strong>Erro comum</strong><p>{guide.mistake}</p></div>
      </div>}
    </div>;
  }

  function Today() { return <div className="page-stack">
    <section className="hero-panel"><div className="hero-copy"><div className="eyebrow"><span className="live-dot" /> Inglês americano · plano pessoal</div><h1>Olá, Miguel.<br /><span>Hoje são só 10 palavras.</span></h1><p>Primeiro você entende e escreve. Amanhã, no caminho, transforma o mesmo conteúdo em fala.</p><div className="hero-actions"><button className="button primary" onClick={() => navigate("study")}>Continuar estudo <span>→</span></button><button className="button ghost" onClick={() => navigate("review")}><Icon>◉</Icon> Revisar por voz</button></div></div><div className="progress-orbit"><div className="orbit-ring" style={{ "--progress": `${percent * 3.6}deg` } as React.CSSProperties}><div><strong>{studied}</strong><span>de 10</span></div></div><p>Lote {String(progress.currentStart).padStart(4, "0")}–{String(progress.currentStart + 9).padStart(4, "0")}</p></div></section>
    <section className="section-block"><div className="section-heading"><div><span className="section-kicker">O ciclo correto</span><h2>Uma aula, dois momentos</h2></div><span className="time-pill">30–60 min à noite</span></div><div className="cycle-grid">
      <article className="cycle-card active-card"><div className="cycle-number">01</div><div className="cycle-icon moon"><Icon>◒</Icon></div><div><span className="card-label">Hoje à noite</span><h3>Preparação escrita</h3><p>Compreenda a lógica, escute e crie uma frase ligada à sua vida.</p></div><button onClick={() => navigate("study")}>Abrir as 10 palavras <span>→</span></button></article>
      <article className="cycle-card"><div className="cycle-number">02</div><div className="cycle-icon sound"><Icon>⌁</Icon></div><div><span className="card-label">Amanhã no deslocamento</span><h3>Revisão por voz</h3><p>Ouça, recupere sem olhar e use as palavras em um cenário real.</p></div><button onClick={() => navigate("review")}>Preparar áudio <span>→</span></button></article>
    </div></section>
    <section className="section-block words-preview"><div className="section-heading"><div><span className="section-kicker">Lote de hoje</span><h2>Suas próximas palavras</h2></div><button className="text-button" onClick={() => navigate("study")}>Ver fichas completas</button></div>
      {loading ? <div className="loading-card">Carregando seu lote...</div> : <div className="word-strip">{batch.map((word, index) => <button key={word.id} onClick={() => { setActiveIndex(index); navigate("study"); }}><span>{String(word.id).padStart(4, "0")}</span><strong>{word.word}</strong><small>{word.meaningsPtBr.slice(0, 2).join(" · ")}</small><i className={progress.studiedIds.includes(word.id) ? "done" : ""} /></button>)}</div>}
    </section>
  </div>; }

  function Study() { if (loading || !activeWord) return <div className="loading-card full">Preparando sua aula...</div>; return <div className="study-layout"><aside className="lesson-sidebar"><div className="lesson-progress"><span>LOTE ATUAL</span><strong>{studied}/10</strong><div><i style={{ width: `${percent}%` }} /></div></div><div className="lesson-list">{batch.map((word, index) => <button key={word.id} className={index === activeIndex ? "selected" : ""} onClick={() => setActiveIndex(index)}><span>{index + 1}</span><div><strong>{word.word}</strong><small>{word.meaningsPtBr[0]}</small></div>{progress.studiedIds.includes(word.id) && <b>✓</b>}</button>)}</div><p className="sidebar-reminder"><Icon>◒</Icon> A revisão por voz será feita amanhã, depois desta preparação.</p></aside><main className="lesson-main"><div className="mobile-lesson-progress">Palavra {activeIndex + 1} de 10 <span>{percent}% concluído</span></div><WordDetail word={activeWord} /><div className="lesson-navigation"><button className="button ghost" disabled={activeIndex === 0} onClick={() => setActiveIndex(i => i - 1)}>← Anterior</button>{activeIndex < batch.length - 1 ? <button className="button primary" onClick={() => mark(activeWord)}>Marcar e continuar →</button> : <button className="button primary" disabled={studied < 9 && !progress.studiedIds.includes(activeWord.id)} onClick={() => { mark(activeWord); complete(); }}>Concluir lote de 10 ✓</button>}</div></main></div>; }

  function Review() {
    const voiceSupported = typeof window !== "undefined" && "speechSynthesis" in window;
    const isFirstBatch = batch[0]?.id === 1;
    const dialogue = isFirstBatch ? [
      "Manager: I want you to be ready for the meeting.",
      "Miguel: The team and I have a lot of ideas.",
      "Manager: It is important to listen to all of them.",
      "Miguel: After that, can we go to a café?",
    ] : batch.map((word, index) => `${index < 5 ? "Cena 1" : "Cena 2"}: ${word.examples[index % 3]?.english || word.word}`);
    const currentPlans = (progress.reviewPlans || []).filter(plan => plan.batchStart === Math.max(1, progress.currentStart - 10));
    return <div className="page-stack review-page">
      <section className="review-hero"><div><span className="section-kicker">Modo seguro para o deslocamento</span><h1>Revisar por voz</h1><p>Prepare a sessão antes de dirigir. Depois, o áudio conduz as 10 palavras sem exigir leitura ou digitação.</p></div><span className="duration-badge">≈ 8 min</span></section>
      <section className="voice-console"><div className={`voice-visual ${voiceRunning && !voicePaused ? "speaking" : ""}`}>{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ "--bar": `${18 + ((i * 17) % 56)}px` } as React.CSSProperties} />)}</div><div className="voice-copy"><span>{voiceRunning ? `PALAVRA ${reviewStep} DE 10` : "SESSÃO GUIADA"}</span><h2>{voiceRunning ? "Ouça, responda e confira" : "Seu lote está preparado"}</h2><p>{voicePaused ? "Sessão pausada. Retome quando estiver pronto." : "Você ouvirá a pergunta, terá alguns segundos para responder e depois escutará a palavra e um exemplo natural."}</p></div><div className="voice-controls">{!voiceRunning ? <button className="voice-main" disabled={!voiceSupported || !batch.length} onClick={startVoice}><span>▶</span> Iniciar sessão</button> : <><button className="voice-main" onClick={togglePause}><span>{voicePaused ? "▶" : "Ⅱ"}</span> {voicePaused ? "Continuar" : "Pausar"}</button><button className="voice-stop" onClick={stopVoice}>Encerrar</button></>}</div></section>
      <section className="scenario-card"><div className="scenario-heading"><div><span className="section-kicker">Cenário do lote · 10 de 10</span><h2>Uma conversa possível no trabalho</h2><p>Primeiro entenda a situação. Depois, ouça e repita cada fala sem traduzir palavra por palavra.</p></div><button className="audio-button" onClick={() => speak(dialogue.join(" "), "en-US")} aria-label="Ouvir cenário"><Icon>)))</Icon></button></div><div className="dialogue-lines">{dialogue.map((line, index) => <p key={index}><span>{index + 1}</span><HighlightMany text={line} targets={batch.map(word => word.word)} /></p>)}</div>{isFirstBatch && <p className="scenario-translation">O gerente pede que Miguel esteja pronto para a reunião. Miguel diz que ele e a equipe têm muitas ideias. O gerente lembra que é importante ouvir todas elas, e Miguel sugere irem a um café depois.</p>}</section>
      <section className="schedule-card"><div><span className="section-kicker">Memória de longo prazo</span><h2>Revisões espaçadas</h2><p>O calendário é criado quando você conclui o lote. As 10 palavras novas continuam separadas das revisões.</p></div><div className="schedule-strip">{[1,3,7,14,30].map(interval => { const plan = currentPlans.find(item => item.interval === interval); return <div key={interval} className={plan?.completed ? "complete" : ""}><strong>+{interval}</strong><span>{interval === 1 ? "dia" : "dias"}</span><small>{plan ? new Date(`${plan.due}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) : "ao concluir"}</small></div>; })}</div></section>
      <section className="review-steps"><div className="section-heading"><div><span className="section-kicker">O que será praticado</span><h2>A revisão não é só repetir</h2></div></div><div className="review-grid">{[["01","Reconhecer","Ouvir e lembrar o significado."],["02","Recuperar","Ouvir a ideia e dizer em inglês."],["03","Aplicar","Responder a uma situação real."],["04","Consolidar","Perceber a estrutura no exemplo."]].map(item => <article key={item[0]}><span>{item[0]}</span><h3>{item[1]}</h3><p>{item[2]}</p></article>)}</div></section>
      <section className="safety-note"><Icon>!</Icon><div><strong>Antes de sair</strong><p>Inicie e ajuste o volume com o carro parado. Se o navegador interromper o áudio, não tente corrigir enquanto dirige.</p></div></section>
    </div>;
  }

  function Library() { return <div className="page-stack library-page"><section className="library-header"><div><span className="section-kicker">Coleção completa</span><h1>Biblioteca de 3.000 palavras</h1><p>A ordem do curso permanece protegida. Pesquisar aqui não altera o seu próximo lote.</p></div><div className="library-stat"><strong>3.000</strong><span>palavras validadas</span></div></section><div className="search-box"><Icon>⌕</Icon><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Busque por palavra, tradução ou número..." /><span>{query ? `${results.length} resultados` : "1–40"}</span></div><div className="library-filters"><button className="active">Todas</button><button>A1</button><button>A2</button><button>B1</button><button>Em aprendizagem</button></div>{libraryLoading ? <div className="loading-card full">Abrindo os 30 volumes...</div> : <div className="library-table"><div className="table-head"><span>Nº</span><span>Palavra</span><span>Significado</span><span>Nível</span><span>Estado</span><span /></div>{results.map(word => <button className="table-row" key={word.id} onClick={() => setSelected(word)}><span>{String(word.id).padStart(4, "0")}</span><strong>{word.word}</strong><span>{word.meaningsPtBr.join(" · ")}</span><em>{word.cefr}</em><span className={progress.studiedIds.includes(word.id) ? "status learned" : "status"}>{progress.studiedIds.includes(word.id) ? "Estudada" : "Nova"}</span><b>→</b></button>)}</div>}{selected && <div className="modal-backdrop" onMouseDown={() => setSelected(null)}><div className="library-modal" onMouseDown={e => e.stopPropagation()}><button className="modal-close" onClick={() => setSelected(null)}>×</button><WordDetail word={selected} compact /></div></div>}</div>; }

  function ProgressView() { const learned = progress.studiedIds.length; const overall = Math.min(100, learned / 30); return <div className="page-stack progress-page"><section className="progress-header"><div><span className="section-kicker">Evolução observável</span><h1>Seu progresso</h1><p>Mais importante que abrir cartões é conseguir recuperar e usar as palavras.</p></div><span className="version-chip">Conteúdo v{VERSION}</span></section><section className="overall-card"><div className="overall-copy"><span>CAMINHO ATÉ 3.000</span><h2>{learned} palavras estudadas</h2><p>Você está no lote {String(progress.currentStart).padStart(4, "0")}–{String(progress.currentStart + 9).padStart(4, "0")}.</p><div className="overall-bar"><i style={{ width: `${overall}%` }} /></div><small>{overall.toFixed(1).replace(".", ",")}% da coleção</small></div><div className="overall-number"><strong>{progress.completedBatches.length}</strong><span>lotes completos</span></div></section><section className="metric-grid"><article><span>Frases próprias</span><strong>{Object.values(progress.sentences).filter(Boolean).length}</strong><p>Produção ligada à sua vida</p></article><article><span>Revisões por voz</span><strong>{progress.voiceReviewCount}</strong><p>Prática no deslocamento</p></article><article><span>Revisões concluídas</span><strong>{progress.reviewCount}</strong><p>Recuperação ativa</p></article><article><span>Próxima posição</span><strong>{progress.currentStart}</strong><p>Ordem original preservada</p></article></section><section className="ninety-card"><div><span className="section-kicker">Objetivo de 90 dias</span><h2>Conversar sobre a sua vida com mais autonomia</h2><p>Rotina, trabalho, interesses e história pessoal — sem promessa irreal de fluência.</p></div><ul><li><b>01</b> Reconhecer o assunto geral</li><li><b>02</b> Responder perguntas básicas</li><li><b>03</b> Criar frases sem copiar</li><li><b>04</b> Sustentar diálogos curtos</li></ul></section><section className="backup-card"><div><h2>Proteja seu progresso</h2><p>Os dados ficam neste aparelho. Exporte um backup para restaurar ou levar para outro dispositivo.</p></div><div><button className="button secondary" onClick={exportData}>Exportar backup</button><button className="button ghost" onClick={() => importRef.current?.click()}>Importar backup</button><input ref={importRef} type="file" accept="application/json" hidden onChange={importData} /></div></section></div>; }

  return <div className="app-shell"><header className="topbar"><button className="brand" onClick={() => navigate("today")}><span>IR</span><div><strong>Inglês Real</strong><small>aprenda para usar</small></div></button><nav className="desktop-nav">{NAV.map(item => <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => navigate(item.id)}>{item.label}</button>)}</nav><div className="topbar-actions"><button className="audio-rate-button" onClick={cycleAudioRate} aria-label={`Velocidade do áudio: ${audioRateLabel}. Toque para alterar.`} title="Toque para mudar a velocidade"><span className="audio-rate-icon">)))</span><span className="audio-rate-copy"><small>Velocidade</small><strong>{audioRateLabel}</strong></span></button><div className="profile-pill"><span>MS</span><div><strong>Miguel</strong><small>Nível inicial · A1</small></div></div></div></header><div className="content-wrap">{view === "today" && <Today />}{view === "study" && <Study />}{view === "review" && <Review />}{view === "library" && <Library />}{view === "progress" && <ProgressView />}</div><nav className="mobile-nav">{NAV.map(item => <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => navigate(item.id)}><span>{item.id === "today" ? "⌂" : item.id === "study" ? "□" : item.id === "review" ? "◉" : item.id === "library" ? "▤" : "↗"}</span>{item.label}</button>)}</nav></div>;
}
