'use client';
import ReactMarkdown from 'react-markdown';
import { useState, useEffect, useRef } from 'react';
import { AnalysisResult } from '@/types';

// Example Idea Pills
const SAMPLE_IDEAS = [
  "Cursor AI tutorial for beginners",
  "Faceless YouTube automation 2026",
  "Notion second brain setup"
];

type UploadPdfResponse = {
  success?: boolean;
  text?: string;
  error?: string;
};

type ThumbnailGenerationResponse = {
  success?: boolean;
  imageUrl?: string;
  error?: string;
  model?: string;
};

// Animated Gauge Component
function CircularProgress({ score, type }: { score: number; type: 'volume' | 'competition' }) {
  const [currentScore, setCurrentScore] = useState(0);
  const radius = 36;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    const duration = 800;
    const steps = 30;
    const stepTime = duration / steps;
    const increment = score / steps;
    let current = 0;

    const timer = setInterval(() => {
      current += increment;
      if (current >= score) {
        setCurrentScore(score);
        clearInterval(timer);
      } else {
        setCurrentScore(Math.round(current));
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [score]);

  const strokeDashoffset = circumference - (currentScore / 100) * circumference;
  const strokeGradient = type === 'volume' ? 'url(#volumeGradient)' : 'url(#competitionGradient)';

  return (
    <div className="relative w-24 h-24 flex items-center justify-center">
      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 88 88">
        <defs>
          <linearGradient id="volumeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#a855f7" />
          </linearGradient>
          <linearGradient id="competitionGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#fb7185" />
          </linearGradient>
        </defs>
        <circle cx="44" cy="44" r={radius} stroke="currentColor" strokeWidth="6" className="text-cyan-300/10" fill="transparent" />
        <circle
          cx="44"
          cy="44"
          r={radius}
          stroke={strokeGradient}
          strokeWidth="6"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="transparent"
          className="transition-all duration-100 ease-out"
        />
      </svg>
      <div className="absolute font-black text-xl text-white font-mono drop-shadow-[0_0_14px_rgba(34,211,238,0.65)]">{currentScore}</div>
    </div>
  );
}

export default function Home() {
  const [idea, setIdea] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  // Thumbnail Generation States
  const [thumbnailPrompt, setThumbnailPrompt] = useState<string>('');
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [generatingImage, setGeneratingImage] = useState<boolean>(false);
  const [thumbnailError, setThumbnailError] = useState<string>('');
  const [generatedThumbnailModel, setGeneratedThumbnailModel] = useState<string>('');

  // Side-by-Side Comparison State
  const [comparisonItems, setComparisonItems] = useState<AnalysisResult[]>([]);
  const [showCompareModal, setShowCompareModal] = useState<boolean>(false);

  // Script Retention Analyzer State
  const [scriptText, setScriptText] = useState<string>('');
  const [isAnalyzingScript, setIsAnalyzingScript] = useState<boolean>(false);
  const [scriptResult, setScriptResult] = useState<any>(null);
  const scriptSectionRef = useRef<HTMLElement | null>(null);
  const scriptTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  // Inside export default function Home() { ...

// Chatbot States
const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([
  { role: 'assistant', content: "I'm your Script Doctor! Paste your script and run an audit, or ask me to rewrite hooks, trim sections, or fix pacing issues." }
]);
const [chatInput, setChatInput] = useState<string>('');
const [isChatting, setIsChatting] = useState<boolean>(false);

// Chat Submit Handler
const handleSendChatMessage = async (e?: React.FormEvent) => {
  if (e) e.preventDefault();
  if (!chatInput.trim() || isChatting) return;

  const userQuery = chatInput;
  setChatInput('');

  // Append user message to state UI immediately
  const updatedMessages = [...chatMessages, { role: 'user' as const, content: userQuery }];
  setChatMessages(updatedMessages);
  setIsChatting(true);

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: updatedMessages,
        script: scriptText,
        analysisContext: scriptResult,
      }),
    });

    const data = await res.json();
    if (res.ok && data.message) {
      setChatMessages((prev) => [...prev, { role: 'assistant', content: data.message }]);
    } else {
      alert(data.error || 'Failed to get response from Script Doctor');
    }
  } catch (err) {
    console.error('Chat Error:', err);
    alert('Error connecting to /api/chat');
  } finally {
    setIsChatting(false);
  }
  // ending
};
// PDF Upload State
const [isUploading, setIsUploading] = useState<boolean>(false);
const [uploadError, setUploadError] = useState<string>('');

// PDF Upload Handler
const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const input = e.currentTarget;
  const file = input.files?.[0];
  if (!file) return;

  const isPdf =
    file.type === 'application/pdf' ||
    file.type === 'application/x-pdf' ||
    file.name.toLowerCase().endsWith('.pdf');

  if (!isPdf) {
    const message = 'Please upload a valid PDF file.';
    setUploadError(message);
    alert(message);
    input.value = '';
    return;
  }

  setIsUploading(true);
  setUploadError('');

  const formData = new FormData();
  formData.append('file', file);

  try {
    const res = await fetch('/api/upload-pdf', {
      method: 'POST',
      body: formData,
    });

    const data = (await res.json().catch(() => ({
      success: false,
      error: 'The upload endpoint returned an invalid response.',
    }))) as UploadPdfResponse;

    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to extract text from PDF.');
    }

    if (!data.text?.trim()) {
      throw new Error('No readable text was found in this PDF.');
    }

    setScriptText(data.text);
    setScriptResult(null);
    setUploadError('');
    requestAnimationFrame(() => {
      scriptTextareaRef.current?.focus({ preventScroll: true });
    });

  } catch (err) {
    console.error('Upload Error:', err);
    const message = err instanceof Error ? err.message : 'Error uploading PDF file.';
    setUploadError(message);
    alert(message);
  } finally {
    setIsUploading(false);
    input.value = '';
  }
};

  // Core Analysis Function
  const runAnalysis = async (searchTopic: string) => {
    if (!searchTopic.trim()) return;

    setIdea(searchTopic);
    setLoading(true);
    setError('');
    setResult(null);
    setThumbnailUrl(null);
    setThumbnailError('');
    setGeneratedThumbnailModel('');

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea: searchTopic }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to analyze video topic.');

      setResult(data);
    } catch (err: any) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    runAnalysis(idea);
  };

  const handleGenerateThumbnail = async () => {
    const fallbackPrompt = result?.winningPackage
      ? [
          result.winningPackage.title,
          result.winningPackage.thumbnailConcept,
          result.topic ? `topic: ${result.topic}` : '',
        ]
          .filter(Boolean)
          .join(', ')
      : '';
    const promptToUse = thumbnailPrompt.trim() || fallbackPrompt;

    if (!promptToUse) {
      const message = 'Enter a thumbnail prompt or analyze a topic first.';
      setThumbnailError(message);
      alert(message);
      return;
    }

    setGeneratingImage(true);
    setThumbnailError('');
    setGeneratedThumbnailModel('');
    setThumbnailUrl(null);

    try {
      const response = await fetch('/api/generate-thumbnail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptToUse }),
      });

      const data = (await response.json().catch(() => ({
        success: false,
        error: 'The thumbnail endpoint returned an invalid response.',
      }))) as ThumbnailGenerationResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to generate thumbnail.');
      }

      if (!data.imageUrl?.startsWith('data:image/')) {
        throw new Error('The thumbnail endpoint did not return a valid image.');
      }

      setThumbnailUrl(data.imageUrl);
      setGeneratedThumbnailModel(data.model || '');
    } catch (err) {
      console.error('Thumbnail Generation Error:', err);
      const message = err instanceof Error ? err.message : 'Thumbnail generation failed.';
      setThumbnailError(message);
      alert(`Generation Error: ${message}`);
    } finally {
      setGeneratingImage(false);
    }
  };
  // Add Current Result to Comparison Stack
  const handleAddToCompare = () => {
    if (!result) return;
    
    if (comparisonItems.some(item => item.topic === result.topic)) {
      alert('This topic is already in your comparison list!');
      return;
    }

    if (comparisonItems.length >= 2) {
      setComparisonItems([comparisonItems[1], result]);
    } else {
      setComparisonItems([...comparisonItems, result]);
    }
    
    setShowCompareModal(true);
  };

  // Copy Report
  const handleCopyReport = () => {
    if (!result) return;
    const text = `🎯 Vento AI Report — "${result.topic}"
Demand: ${result.metrics.demandScore.toUpperCase()} | Volume: ${result.metrics.searchVolumeScore}/100 | Competition: ${result.metrics.competitionScore}/100

Top Angle: "${result.topAngles?.[0] || 'N/A'}"
Suggested Title: "${result.winningPackage?.title || 'N/A'}"

Validated with Vento AI`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Turn a validated topic into a script-ready outline.
  const handleGenerateOutline = (selectedAngle?: string) => {
    if (!result) return;

    const primaryAngle = selectedAngle || result.topAngles?.[0] || result.topic;
    const supportingAngles = result.topAngles?.filter((angle) => angle !== primaryAngle).slice(0, 3) || [];
    const suggestedTitle = result.winningPackage?.title || result.topic;
    const thumbnailConcept = result.winningPackage?.thumbnailConcept || 'Use a thumbnail that makes the payoff obvious at a glance.';

    const outline = `Title: ${suggestedTitle}
Validated Topic: ${result.topic}
Demand Signal: ${result.metrics.demandScore} demand, ${result.metrics.searchVolumeScore}/100 search volume, ${result.metrics.competitionScore}/100 competition

Core Angle:
${primaryAngle}

Opening Hook (0:00-0:20):
- State the painful mistake or missed opportunity around "${result.topic}".
- Promise the specific outcome this video will deliver.
- Preview the proof, demo, or before/after viewers will see.

Context Setup (0:20-0:45):
- Explain why this topic matters now.
- Call out who this is for and who should skip it.
- Name the main constraint competitors are ignoring.

Main Beats:
1. Show the starting problem in concrete terms.
2. Break down the simple framework or steps.
3. Use one example that matches the target viewer's situation.
4. Compare the common approach against the better angle.
${supportingAngles.map((angle, index) => `${index + 5}. Work in this supporting angle: ${angle}`).join('\n')}

Thumbnail/Packaging Tie-In:
- Visual promise: ${thumbnailConcept}
- Repeat the title phrase naturally once in the first minute.

Retention Notes:
- Add a pattern interrupt before minute 2.
- Tease the strongest payoff before each transition.
- Cut any intro that does not prove the title quickly.

Close:
- Recap the main transformation.
- Give one next action viewers can complete today.
- End with a clear reason to watch the next related video.`;

    setScriptText(outline);
    setScriptResult(null);

    requestAnimationFrame(() => {
      scriptSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      scriptTextareaRef.current?.focus({ preventScroll: true });
    });
  };

  // Script Analyzer API Handler
  const handleAnalyzeScript = async () => {
    if (!scriptText.trim()) return;
    setIsAnalyzingScript(true);

    try {
      const res = await fetch('/api/analyze-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: scriptText,
          targetTopic: idea || '',
        }),
      });

      const data = await res.json();
      if (data.success) {
        setScriptResult(data.analysis);
      } else {
        alert(data.error || 'Failed to analyze script');
      }
    } catch (err) {
      console.error('Script Analysis Error:', err);
      alert('Error connecting to /api/analyze-script');
    } finally {
      setIsAnalyzingScript(false);
    }
  };

  // Verdict Banner Configurations
  const getVerdictHero = (demandScore: string) => {
    switch (demandScore) {
      case 'High':
        return {
          bannerStyle: 'bg-emerald-500/10 border-emerald-400/40 text-emerald-300 shadow-[0_0_45px_rgba(16,185,129,0.16)]',
          title: 'Green light — gap detected ★',
          subtitle: 'High audience search demand paired with manageable saturation.',
        };
      case 'Medium':
        return {
          bannerStyle: 'bg-amber-500/10 border-amber-300/40 text-amber-300 shadow-[0_0_45px_rgba(245,158,11,0.18)]',
          title: 'Proceed with a sharp angle ⚠️',
          subtitle: 'Decent search demand exists, but demands a strong differentiated hook.',
        };
      default:
        return {
          bannerStyle: 'bg-rose-500/10 border-rose-400/40 text-rose-300 shadow-[0_0_45px_rgba(244,63,94,0.16)]',
          title: 'Saturated — pivot or differentiate hard 🛑',
          subtitle: 'Heavy competition density relative to current search volume.',
        };
    }
  };

  const getMatrixCoordinates = (volume: number = 50, competition: number = 50) => {
    const x = Math.min(Math.max(competition, 8), 92);
    const y = Math.min(Math.max(100 - volume, 8), 92);
    return { left: `${x}%`, top: `${y}%` };
  };

  return (
    <main className="min-h-screen bg-[#0B0F19] [background:radial-gradient(circle_at_18%_12%,rgba(34,211,238,0.18),transparent_30%),radial-gradient(circle_at_82%_8%,rgba(168,85,247,0.18),transparent_28%),radial-gradient(circle_at_50%_92%,rgba(245,158,11,0.12),transparent_34%),#0B0F19] text-slate-100 font-sans selection:bg-cyan-400 selection:text-slate-950 relative overflow-hidden flex flex-col justify-between">
      <div>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-gradient-to-tr from-cyan-400/25 via-violet-500/20 to-amber-400/10 rounded-full blur-[120px] pointer-events-none"></div>

        {/* Navigation Header */}
        <nav className="relative z-10 max-w-6xl mx-auto px-6 py-6 flex items-center justify-between border-b border-cyan-300/10 backdrop-blur-md bg-[#0B0F19]/40">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-300 via-violet-400 to-amber-300 flex items-center justify-center font-black text-slate-950 text-base shadow-lg shadow-cyan-400/30 ring-1 ring-white/30">
              V
            </div>
            <span className="font-extrabold tracking-tight text-xl text-white">
              VENTO <span className="text-xs font-semibold uppercase tracking-widest text-cyan-200 bg-cyan-400/10 border border-cyan-300/30 px-2 py-0.5 rounded-full ml-1 shadow-[0_0_18px_rgba(34,211,238,0.18)]">AI 2.5</span>
            </span>
          </div>
          
          <div className="flex items-center gap-3">
            {comparisonItems.length > 0 && (
              <button
                onClick={() => setShowCompareModal(true)}
                className="px-3 py-1.5 rounded-xl bg-cyan-400/10 border border-cyan-300/30 text-cyan-200 text-xs font-bold transition hover:bg-cyan-400/20 hover:shadow-[0_0_22px_rgba(34,211,238,0.28)] flex items-center gap-1.5"
              >
                <span>⚔️ Compare</span>
                <span className="bg-cyan-300 text-slate-950 text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-black shadow-[0_0_14px_rgba(34,211,238,0.55)]">
                  {comparisonItems.length}
                </span>
              </button>
            )}

            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_14px_rgba(52,211,153,0.8)]"></span>
              <span className="text-xs font-mono text-cyan-100/70 uppercase tracking-widest hidden sm:inline">System Online</span>
            </div>
          </div>
        </nav>

        <div className="relative z-10 max-w-5xl mx-auto px-6 py-12 space-y-10">
          
          {/* Search Hero */}
          <section className="text-center space-y-6 pt-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-400/10 border border-cyan-300/30 text-cyan-200 text-xs font-semibold tracking-wider uppercase shadow-[0_0_24px_rgba(34,211,238,0.16)] backdrop-blur-md">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.8)]"></span>
              YouTube Intelligence Engine
            </div>

            <h1 className="text-4xl sm:text-6xl font-black tracking-tight max-w-3xl mx-auto leading-[1.1] text-transparent bg-clip-text bg-gradient-to-b from-white via-cyan-100 to-violet-200 drop-shadow-[0_0_32px_rgba(34,211,238,0.18)]">
              Don't film blind. Know before you record.
            </h1>

            <p className="text-slate-300/85 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
              See who's ranking, how saturated the niche is, and the exact angle that could break through — in 10 seconds.
            </p>

            <div className="max-w-2xl mx-auto pt-2 space-y-3">
              <form onSubmit={handleFormSubmit}>
                <div className="relative flex items-center bg-white/10 border border-cyan-300/20 rounded-2xl p-2 shadow-2xl shadow-cyan-950/40 focus-within:border-cyan-300/70 focus-within:shadow-[0_0_38px_rgba(34,211,238,0.28)] transition duration-300 backdrop-blur-md">
                  <input
                    type="text"
                    value={idea}
                    onChange={(e) => setIdea(e.target.value)}
                    placeholder="Enter video concept (e.g., 'How to build AI agents with Python')..."
                    className="w-full bg-transparent border-none text-white placeholder-slate-400/70 px-4 py-3 outline-none text-sm font-medium"
                  />
                  <button
                    type="submit"
                    disabled={loading || !idea.trim()}
                    className="bg-gradient-to-r from-amber-300 via-orange-500 to-fuchsia-500 hover:from-cyan-300 hover:via-violet-400 hover:to-fuchsia-500 disabled:opacity-40 text-slate-950 font-bold px-6 py-3 rounded-xl transition duration-300 text-sm whitespace-nowrap shadow-lg shadow-orange-500/30 hover:shadow-[0_0_30px_rgba(245,158,11,0.55)] flex items-center gap-2"
                  >
                    {loading ? 'Analyzing...' : 'Validate Demand'}
                  </button>
                </div>
              </form>

              {/* Example Idea Pills */}
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="text-cyan-100/50 font-mono">Try searching:</span>
                {SAMPLE_IDEAS.map((sample, idx) => (
                  <button
                    key={idx}
                    onClick={() => runAnalysis(sample)}
                    disabled={loading}
                    className="px-3 py-1 rounded-full bg-cyan-400/10 hover:bg-violet-500/15 border border-cyan-300/20 hover:border-violet-300/50 text-cyan-100 hover:text-violet-100 transition cursor-pointer shadow-[0_0_16px_rgba(34,211,238,0.08)] hover:shadow-[0_0_24px_rgba(168,85,247,0.25)] backdrop-blur-md"
                  >
                    💡 "{sample}"
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="max-w-2xl mx-auto p-4 bg-rose-500/10 border border-rose-400/30 text-rose-300 rounded-xl text-sm shadow-[0_0_28px_rgba(244,63,94,0.16)] backdrop-blur-md">
                {error}
              </div>
            )}
          </section>

          {/* Loading Skeletons */}
          {loading && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-36 rounded-2xl bg-white/10 border border-cyan-300/10 animate-pulse backdrop-blur-md shadow-[0_0_26px_rgba(34,211,238,0.08)]"></div>
                ))}
              </div>
              <div className="h-28 rounded-2xl bg-white/10 border border-cyan-300/10 animate-pulse backdrop-blur-md shadow-[0_0_26px_rgba(34,211,238,0.08)]"></div>
            </div>
          )}

          {/* Staggered Analysis Results Display */}
          {result && result.metrics && (
            <section className="space-y-8">
              
              {/* Verdict Hero Banner */}
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-forwards" style={{ animationDelay: '300ms' }}>
                <div className={`p-6 rounded-2xl border backdrop-blur-xl flex flex-col sm:flex-row items-center justify-between gap-4 ${getVerdictHero(result.metrics.demandScore).bannerStyle}`}>
                  <div className="text-center sm:text-left">
                    <h2 className="text-2xl font-black tracking-tight">{getVerdictHero(result.metrics.demandScore).title}</h2>
                    <p className="text-xs sm:text-sm opacity-90 mt-1">{getVerdictHero(result.metrics.demandScore).subtitle}</p>
                  </div>
                  
                  <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
                    <button
                      onClick={() => handleGenerateOutline()}
                      className="px-4 py-2.5 rounded-xl bg-emerald-400/15 hover:bg-emerald-400/25 border border-emerald-300/30 text-emerald-100 text-xs font-bold font-mono transition whitespace-nowrap flex items-center gap-1.5 shadow-[0_0_18px_rgba(52,211,153,0.12)] hover:shadow-[0_0_26px_rgba(52,211,153,0.28)]"
                    >
                      <span>Instant Outline</span>
                    </button>

                    <button
                      onClick={handleAddToCompare}
                      className="px-4 py-2.5 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-300/30 text-cyan-100 text-xs font-bold font-mono transition whitespace-nowrap flex items-center gap-1.5 shadow-[0_0_18px_rgba(34,211,238,0.12)] hover:shadow-[0_0_26px_rgba(34,211,238,0.32)]"
                    >
                      <span>⚔️ Add to Compare</span>
                    </button>

                    <button
                      onClick={handleCopyReport}
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-violet-500/20 border border-white/20 hover:border-violet-300/40 text-xs font-bold font-mono transition whitespace-nowrap shadow-[0_0_18px_rgba(168,85,247,0.08)] hover:shadow-[0_0_26px_rgba(168,85,247,0.25)]"
                    >
                      {copied ? '✓ Copied!' : '📋 Copy Report'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Gauges & Score Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-forwards" style={{ animationDelay: '600ms' }}>
                <div className="p-6 rounded-2xl bg-gradient-to-b from-white/12 to-cyan-400/5 border border-white/10 flex flex-col justify-between backdrop-blur-md shadow-[0_18px_60px_rgba(0,0,0,0.35)] hover:border-cyan-300/30 hover:shadow-[0_0_34px_rgba(34,211,238,0.14)] hover:-translate-y-0.5 transition duration-300">
                  <div className="text-xs font-mono uppercase tracking-widest text-cyan-100/60">Demand Verdict</div>
                  <div className={`text-4xl font-black my-4 tracking-tight ${
                    result.metrics.demandScore === 'High' ? 'text-emerald-400' :
                    result.metrics.demandScore === 'Medium' ? 'text-amber-400' : 'text-rose-400'
                  }`}>
                    {result.metrics.demandScore}
                  </div>
                  <div className="pt-3 border-t border-white/10 text-xs text-slate-400/80">Overall Viability Score</div>
                </div>

                <div className="p-6 rounded-2xl bg-gradient-to-b from-white/12 to-cyan-400/5 border border-white/10 flex items-center justify-between backdrop-blur-md shadow-[0_18px_60px_rgba(0,0,0,0.35)] hover:border-cyan-300/30 hover:shadow-[0_0_34px_rgba(34,211,238,0.14)] hover:-translate-y-0.5 transition duration-300">
                  <div>
                    <div className="text-xs font-mono uppercase tracking-widest text-cyan-100/60">Search Volume</div>
                    <div className="text-xs text-slate-400/80 mt-2">Audience Search Frequency</div>
                  </div>
                  <CircularProgress score={result.metrics.searchVolumeScore} type="volume" />
                </div>

                <div className="p-6 rounded-2xl bg-gradient-to-b from-white/12 to-violet-500/5 border border-white/10 flex items-center justify-between backdrop-blur-md shadow-[0_18px_60px_rgba(0,0,0,0.35)] hover:border-violet-300/30 hover:shadow-[0_0_34px_rgba(168,85,247,0.14)] hover:-translate-y-0.5 transition duration-300">
                  <div>
                    <div className="text-xs font-mono uppercase tracking-widest text-violet-100/60">Competition Density</div>
                    <div className="text-xs text-slate-400/80 mt-2">Existing Video Saturation</div>
                  </div>
                  <CircularProgress score={result.metrics.competitionScore} type="competition" />
                </div>
              </div>

              {/* Opportunity Matrix */}
              <div className="p-6 rounded-2xl bg-white/8 border border-cyan-300/10 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-forwards backdrop-blur-md shadow-[0_18px_60px_rgba(0,0,0,0.35)] hover:border-cyan-300/30 hover:shadow-[0_0_34px_rgba(34,211,238,0.14)] transition duration-300" style={{ animationDelay: '750ms' }}>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-mono uppercase tracking-widest text-cyan-300">Opportunity Matrix</h3>
                  <span className="text-xs text-slate-400/70 font-mono">X: Competition Density | Y: Search Volume</span>
                </div>
                
                <div className="relative w-full h-72 border border-cyan-300/15 rounded-xl bg-black/55 overflow-hidden grid grid-cols-2 grid-rows-2 text-[10px] font-mono p-3 shadow-inner shadow-cyan-950/40">
                  <div className="border-r border-b border-white/10 p-2 flex flex-col justify-between bg-emerald-400/8">
                    <span className="text-emerald-400 font-bold">★ GOLD MINE (High Search / Low Competition)</span>
                  </div>
                  
                  <div className="border-b border-white/10 p-2 flex flex-col justify-between items-end bg-amber-400/8">
                    <span className="text-amber-300 font-bold">⚠️ CROWDED ARENA (High Search / High Competition)</span>
                  </div>
                  
                  <div className="border-r border-white/10 p-2 flex flex-col justify-end bg-cyan-400/8">
                    <span className="text-cyan-300 font-bold">💡 NICHE / UNTAPPED (Low Search / Low Competition)</span>
                  </div>
                  
                  <div className="p-2 flex flex-col justify-end items-end bg-rose-500/8">
                    <span className="text-rose-400 font-bold">🛑 DEAD ZONE (Low Search / High Competition)</span>
                  </div>

                  <div
                    className="absolute w-6 h-6 bg-cyan-300 rounded-full border-2 border-white shadow-xl shadow-cyan-300/70 -translate-x-1/2 -translate-y-1/2 transition-all duration-700 ease-out flex items-center justify-center z-20"
                    style={getMatrixCoordinates(result.metrics.searchVolumeScore, result.metrics.competitionScore)}
                  >
                    <span className="w-2.5 h-2.5 bg-white rounded-full animate-ping"></span>
                  </div>
                </div>
              </div>

              {/* Strategic Gap Reason */}
              <div className="p-6 rounded-2xl bg-white/8 border border-cyan-300/10 space-y-2 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-forwards backdrop-blur-md shadow-[0_18px_60px_rgba(0,0,0,0.35)] hover:border-cyan-300/30 hover:shadow-[0_0_34px_rgba(34,211,238,0.14)] transition duration-300" style={{ animationDelay: '850ms' }}>
                <h3 className="text-xs font-mono uppercase tracking-widest text-cyan-300">Strategic Gap Analysis</h3>
                <p className="text-slate-100 text-sm leading-relaxed">{result.metrics.reasoning}</p>
              </div>

              {/* Top Competitor Videos */}
              {result.competitors && result.competitors.length > 0 && (
                <div className="p-6 rounded-2xl bg-white/8 border border-violet-300/10 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-forwards backdrop-blur-md shadow-[0_18px_60px_rgba(0,0,0,0.35)] hover:border-violet-300/30 hover:shadow-[0_0_34px_rgba(168,85,247,0.14)] transition duration-300" style={{ animationDelay: '900ms' }}>
                  <h3 className="text-xs font-mono uppercase tracking-widest text-violet-200/70">Top Ranking YouTube Competitors</h3>
                  <div className="grid grid-cols-1 gap-3">
                    {result.competitors.map((video) => (
                      <a
                        key={video.id}
                        href={video.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-4 rounded-xl bg-black/45 border border-white/10 hover:border-cyan-300/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 group backdrop-blur-md hover:bg-cyan-400/8 hover:shadow-[0_0_24px_rgba(34,211,238,0.16)] hover:-translate-y-0.5 duration-300"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-white group-hover:text-cyan-200 transition leading-snug">
                            {video.title}
                          </div>
                          <div className="text-xs text-slate-400/80">
                            {video.channelTitle} • {new Date(video.publishedAt).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-mono text-slate-300 shrink-0">
                          <span className="bg-white/10 border border-cyan-300/10 px-2.5 py-1 rounded-lg">
                            👀 {Number(video.viewCount).toLocaleString()}
                          </span>
                          <span className="bg-white/10 border border-violet-300/10 px-2.5 py-1 rounded-lg">
                            👤 {Number(video.subscriberCount).toLocaleString()}
                          </span>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Angles & AI Thumbnail Packaging Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-forwards" style={{ animationDelay: '1200ms' }}>
                
                {/* Angles Column */}
                <div className="p-6 rounded-2xl bg-white/8 border border-cyan-300/10 space-y-4 backdrop-blur-md shadow-[0_18px_60px_rgba(0,0,0,0.35)] hover:border-cyan-300/30 hover:shadow-[0_0_34px_rgba(34,211,238,0.14)] transition duration-300">
                  <h3 className="text-xs font-mono uppercase tracking-widest text-cyan-200/70">Top 5 Viral Angles</h3>
                  <div className="space-y-2.5">
                    {result.topAngles?.map((angle, idx) => (
                      <div key={idx} className="flex flex-col sm:flex-row sm:items-start gap-3 p-3 rounded-xl bg-black/45 border border-white/10 text-xs text-slate-100 backdrop-blur-md hover:border-cyan-300/30 hover:bg-cyan-400/8 transition duration-300">
                        <div className="flex items-start gap-3 flex-1">
                          <span className="w-5 h-5 rounded-md bg-cyan-400/15 text-cyan-200 font-mono font-bold flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(34,211,238,0.18)]">
                            {idx + 1}
                          </span>
                          <span className="leading-relaxed">{angle}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleGenerateOutline(angle)}
                          className="self-start sm:self-center px-2.5 py-1 rounded-lg bg-emerald-400/10 hover:bg-emerald-400/20 border border-emerald-300/25 hover:border-emerald-200/45 text-[10px] font-bold font-mono text-emerald-100 transition whitespace-nowrap shadow-[0_0_14px_rgba(52,211,153,0.08)] hover:shadow-[0_0_22px_rgba(52,211,153,0.22)]"
                        >
                          Outline
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Packaging Card & Interactive AI Image Renderer */}
                <div className="p-6 rounded-2xl bg-white/8 border border-violet-300/10 space-y-4 flex flex-col justify-between backdrop-blur-md shadow-[0_18px_60px_rgba(0,0,0,0.35)] hover:border-violet-300/30 hover:shadow-[0_0_34px_rgba(168,85,247,0.14)] transition duration-300">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-violet-200/70">Thumbnail & Packaging</h3>
                    <button
                      type="button"
                      onClick={handleGenerateThumbnail}
                      disabled={generatingImage}
                      className="px-3 py-1.5 rounded-lg bg-violet-500/15 border border-violet-300/25 text-violet-100 hover:bg-violet-500/25 hover:border-violet-200/45 text-xs font-bold font-mono transition disabled:opacity-50 shadow-[0_0_18px_rgba(168,85,247,0.12)] hover:shadow-[0_0_24px_rgba(168,85,247,0.28)]"
                    >
                      {generatingImage ? 'Generating AI Art...' : 'Generate AI Art'}
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div className="p-4 rounded-xl bg-black/45 border border-white/10 backdrop-blur-md">
                      <span className="text-[10px] font-mono text-cyan-300 uppercase tracking-widest block mb-1">CTR Title</span>
                      <p className="text-sm font-semibold text-white select-all">"{result.winningPackage?.title}"</p>
                    </div>

                    <label className="block space-y-2">
                      <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">
                        Custom Image Prompt
                      </span>
                      <textarea
                        value={thumbnailPrompt}
                        onChange={(e) => setThumbnailPrompt(e.target.value)}
                        rows={3}
                        disabled={generatingImage}
                        placeholder={result.winningPackage?.thumbnailConcept || 'Describe the thumbnail image you want to generate...'}
                        className="w-full bg-black/50 border border-violet-300/15 rounded-xl p-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-violet-300/70 focus:shadow-[0_0_24px_rgba(168,85,247,0.16)] font-mono transition backdrop-blur-md disabled:opacity-60"
                      />
                    </label>

                    {thumbnailError && (
                      <p className="text-[11px] font-mono text-rose-300">
                        {thumbnailError}
                      </p>
                    )}

                    {/* Thumbnail Preview Box */}
                    <div 
                      className="relative aspect-video rounded-xl border border-cyan-300/20 overflow-hidden shadow-2xl shadow-cyan-950/30 flex flex-col justify-between p-4 bg-cover bg-center transition-all duration-300 hover:border-cyan-300/45 hover:shadow-[0_0_36px_rgba(34,211,238,0.18)]"
                      style={{
                        backgroundImage: thumbnailUrl 
                          ? `url("${thumbnailUrl}")` 
                          : 'linear-gradient(to bottom right, #1e1b4b, #0f172a, #000000)'
                      }}
                    >
                      {thumbnailUrl ? (
                        <div className="relative z-10 h-full flex flex-col justify-between">
                          <img
                            src={thumbnailUrl}
                            alt="Generated YouTube thumbnail preview"
                            className="absolute inset-0 h-full w-full object-cover"
                          />
                          <div className="relative z-10 flex items-center justify-between gap-2">
                            <span className="inline-block px-2 py-0.5 rounded bg-cyan-400 text-[10px] font-black tracking-wider text-slate-950 uppercase shadow-md shadow-cyan-400/40">
                              AI GENERATED
                            </span>
                            {generatedThumbnailModel && (
                              <span className="max-w-[65%] truncate text-[10px] font-mono text-cyan-100 drop-shadow-md bg-black/70 px-2 py-0.5 rounded border border-cyan-300/20">
                                {generatedThumbnailModel}
                              </span>
                            )}
                          </div>

                          <div className="relative z-10 flex items-center justify-between mt-auto">
                            <span className="text-[10px] font-mono text-cyan-100 drop-shadow-md bg-black/60 px-2 py-0.5 rounded border border-cyan-300/20">
                              1280x720 • HD
                            </span>
                            <a
                              href={thumbnailUrl}
                              download={`vento-thumbnail-${(result.topic || 'script').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'script'}.jpg`}
                              className="px-3 py-1.5 rounded-lg bg-cyan-300 hover:bg-cyan-200 text-slate-950 text-xs font-bold transition shadow-lg shadow-cyan-400/30 hover:shadow-[0_0_24px_rgba(34,211,238,0.45)] flex items-center gap-1 cursor-pointer z-30"
                            >
                              📥 Download JPG
                            </a>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-cyan-400/25 rounded-full blur-2xl pointer-events-none"></div>
                          <div className="inline-block px-2 py-0.5 rounded bg-violet-500 text-[10px] font-black tracking-wider text-white uppercase w-fit shadow-[0_0_18px_rgba(168,85,247,0.35)]">
                            CONCEPT PREVIEW
                          </div>
                          <div className="space-y-1 relative z-10">
                            <div className="text-lg font-black text-cyan-200 drop-shadow-md leading-tight uppercase line-clamp-2">
                              {result.winningPackage?.title.split(' ').slice(0, 4).join(' ')}...
                            </div>
                            <p className="text-[11px] text-slate-200/85 line-clamp-2 italic">
                              {thumbnailPrompt.trim() || result.winningPackage?.thumbnailConcept}
                            </p>
                          </div>
                          <div className="text-[10px] font-mono text-cyan-100/60 text-right">
                            {generatingImage ? 'Rendering with fallback models...' : 'Ready to render'}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

              </div>

              {/* Follow-up Keyword Suggestions (Discovery Loop) */}
              <div className="p-6 rounded-2xl bg-gradient-to-r from-cyan-400/12 via-violet-500/10 to-amber-400/8 border border-cyan-300/20 space-y-3 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-forwards backdrop-blur-md shadow-[0_0_38px_rgba(34,211,238,0.12)]" style={{ animationDelay: '1350ms' }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-widest text-cyan-200 font-bold">
                    🔄 Keep Exploring Related Angles
                  </span>
                  <span className="text-[10px] font-mono text-slate-300/70">Click to re-run analysis</span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={() => runAnalysis(`${result.topic} tutorial`)}
                    className="px-3.5 py-2 rounded-xl bg-black/45 hover:bg-cyan-400/15 border border-white/10 hover:border-cyan-300/40 text-xs font-medium text-slate-100 hover:text-cyan-100 transition cursor-pointer shadow-[0_0_14px_rgba(34,211,238,0.08)] hover:shadow-[0_0_24px_rgba(34,211,238,0.22)] backdrop-blur-md"
                  >
                    Related: {result.topic} tutorial
                  </button>
                  <button
                    onClick={() => runAnalysis(`${result.topic} for business`)}
                    className="px-3.5 py-2 rounded-xl bg-black/45 hover:bg-violet-500/15 border border-white/10 hover:border-violet-300/40 text-xs font-medium text-slate-100 hover:text-violet-100 transition cursor-pointer shadow-[0_0_14px_rgba(168,85,247,0.08)] hover:shadow-[0_0_24px_rgba(168,85,247,0.22)] backdrop-blur-md"
                  >
                    Related: {result.topic} for business
                  </button>
                  <button
                    onClick={() => runAnalysis(`Advanced ${result.topic}`)}
                    className="px-3.5 py-2 rounded-xl bg-black/45 hover:bg-amber-400/15 border border-white/10 hover:border-amber-300/40 text-xs font-medium text-slate-100 hover:text-amber-100 transition cursor-pointer shadow-[0_0_14px_rgba(245,158,11,0.08)] hover:shadow-[0_0_24px_rgba(245,158,11,0.22)] backdrop-blur-md"
                  >
                    Related: Advanced {result.topic}
                  </button>
                </div>
              </div>

            </section>
          )}

{/* Script Retention Audit Section */}
<section ref={scriptSectionRef} className="p-6 rounded-2xl bg-white/8 border border-cyan-300/20 space-y-6 backdrop-blur-md shadow-[0_0_46px_rgba(34,211,238,0.12)] focus-within:border-cyan-300/60 focus-within:shadow-[0_0_54px_rgba(34,211,238,0.22)] transition duration-300">
            <div>
              <h2 className="text-lg font-bold text-cyan-200 flex items-center gap-2 drop-shadow-[0_0_16px_rgba(34,211,238,0.22)]">
                <span>📜 Script Retention Audit</span>
              </h2>
              <p className="text-xs text-slate-300/75 mt-1">
                Paste your script draft below to identify viewer drop-off risks, evaluate hook strength, and get actionable pacing fixes.
              </p>
            </div>

            {/* Script Textarea Input */}
            <div className="space-y-3">
              {/* Header row with Upload PDF Button */}
              <div className="flex justify-between items-center px-1">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400">
                  Script Content
                </span>
                <label className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-300/10 hover:bg-cyan-300/20 border border-cyan-300/30 text-[11px] font-mono text-cyan-200 transition shadow-sm ${isUploading ? 'pointer-events-none opacity-60' : ''}`}>
                  <span>📄</span>
                  <span>{isUploading ? 'Extracting Text...' : 'Upload PDF Script'}</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleFileUpload}
                    disabled={isUploading}
                    className="hidden"
                  />
                </label>
              </div>

              {uploadError && (
                <p className="px-1 text-[11px] font-mono text-rose-300">
                  {uploadError}
                </p>
              )}

              <textarea
                ref={scriptTextareaRef}
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                rows={8}
                placeholder="Paste your video script draft here or upload a PDF above..."
                className="w-full bg-black/50 border border-cyan-300/15 rounded-xl p-4 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-300/70 focus:shadow-[0_0_28px_rgba(34,211,238,0.18)] font-mono transition backdrop-blur-md"
              />
              
              <div className="flex justify-between items-center text-[11px] text-slate-400/75 font-mono px-1">
                <span>
                  Words: {scriptText.trim() ? scriptText.trim().split(/\s+/).length : 0}
                </span>
                <span>
                  ~{Math.ceil((scriptText.trim() ? scriptText.trim().split(/\s+/).length : 0) / 140)} min read
                </span>
              </div>

              <button
                type="button"
                onClick={handleAnalyzeScript}
                disabled={isAnalyzingScript || !scriptText.trim()}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-300 via-violet-400 to-fuchsia-500 hover:from-amber-300 hover:via-orange-500 hover:to-fuchsia-500 font-bold text-slate-950 text-xs transition duration-300 disabled:opacity-40 shadow-lg shadow-cyan-400/25 hover:shadow-[0_0_32px_rgba(34,211,238,0.42)]"
              >
                {isAnalyzingScript ? 'Auditing Script Retention...' : 'Audit Script Retention'}
              </button>
            </div>
                        {/* VISUAL SEPARATOR */}
            <div className="relative my-10 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-800" />
              </div>
              <div className="relative px-4 bg-slate-950 text-xs font-mono text-slate-500 uppercase tracking-widest">
                <span>💡 Idea Analyser</span>
              </div>
            </div>
            {/* Script Analysis Output Display */}
            {scriptResult && (
              <div className="space-y-6 pt-4 border-t border-cyan-300/10">
                {/* Overview Stat Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-black/45 border border-cyan-300/10 backdrop-blur-md shadow-[0_0_22px_rgba(34,211,238,0.08)]">
                    <span className="text-xs text-slate-300/70 font-bold uppercase font-mono">Overall Score</span>
                    <p className="text-3xl font-black text-cyan-300 mt-1 drop-shadow-[0_0_16px_rgba(34,211,238,0.35)]">{scriptResult.overallScore}/100</p>
                  </div>
                  <div className="p-4 rounded-xl bg-black/45 border border-emerald-300/10 backdrop-blur-md shadow-[0_0_22px_rgba(52,211,153,0.08)]">
                    <span className="text-xs text-slate-300/70 font-bold uppercase font-mono">Hook Score</span>
                    <p className="text-3xl font-black text-emerald-300 mt-1 drop-shadow-[0_0_16px_rgba(52,211,153,0.32)]">{scriptResult.hookAnalysis?.score}/100</p>
                  </div>
                  <div className="p-4 rounded-xl bg-black/45 border border-violet-300/10 backdrop-blur-md shadow-[0_0_22px_rgba(168,85,247,0.08)]">
                    <span className="text-xs text-slate-300/70 font-bold uppercase font-mono">Est. Speak Time</span>
                    <p className="text-3xl font-black text-violet-300 mt-1 drop-shadow-[0_0_16px_rgba(168,85,247,0.32)]">~{scriptResult.estimatedDurationMinutes} min</p>
                  </div>
                </div>

                {/* Hook Audit Box */}
                <div className="p-5 rounded-xl bg-black/45 border border-emerald-300/15 space-y-3 backdrop-blur-md shadow-[0_0_24px_rgba(52,211,153,0.08)]">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400">🎣 Hook Audit</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 bg-white/8 rounded-lg border border-emerald-300/10 backdrop-blur-md">
                      <span className="text-emerald-300 font-semibold block mb-1">What Works:</span>
                      <p className="text-slate-200/90 leading-relaxed">{scriptResult.hookAnalysis?.strengths}</p>
                    </div>
                    <div className="p-3 bg-white/8 rounded-lg border border-rose-300/10 backdrop-blur-md">
                      <span className="text-rose-400 font-semibold block mb-1">What Fails:</span>
                      <p className="text-slate-200/90 leading-relaxed">{scriptResult.hookAnalysis?.weaknesses}</p>
                    </div>
                  </div>

                  <div className="p-3 bg-emerald-400/10 border border-emerald-300/30 rounded-lg text-xs shadow-[0_0_22px_rgba(52,211,153,0.08)]">
                    <span className="text-emerald-400 font-bold block mb-1">💡 Suggested AI Hook Rewrite:</span>
                    <p className="text-emerald-100 italic font-serif">"{scriptResult.hookAnalysis?.improvedHook}"</p>
                  </div>
                </div>

                {/* Drop-Off Risk Heatmap */}
                <div className="p-5 rounded-xl bg-black/45 border border-rose-300/15 space-y-4 backdrop-blur-md shadow-[0_0_24px_rgba(244,63,94,0.08)]">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-rose-400">⚠️ Drop-Off Risks</h3>
                  
                  <div className="space-y-3">
                    {scriptResult.dropOffRisks?.map((risk: any, index: number) => (
                      <div key={index} className="p-3.5 rounded-lg bg-white/8 border border-white/10 text-xs space-y-2 backdrop-blur-md hover:border-rose-300/25 transition">
                        <div className="flex justify-between items-center font-mono">
                          <span className="text-slate-400 font-bold">⏱️ EST: {risk.timestampEstimate}</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                            risk.riskLevel === 'High' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                            risk.riskLevel === 'Medium' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                            'bg-slate-800 text-slate-200 border border-white/10'
                          }`}>
                            {risk.riskLevel} Risk
                          </span>
                        </div>

                        <p className="text-slate-200/90 italic font-serif border-l-2 border-cyan-300/50 pl-2 py-0.5 bg-black/25 rounded-r">
                          "{risk.excerpt}"
                        </p>

                        <div className="text-slate-300/75 space-y-1 pt-1">
                          <p><strong className="text-white">Issue:</strong> {risk.issue}</p>
                          <p className="text-emerald-300"><strong>Fix:</strong> {risk.suggestedFix}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pacing Notes */}
                {scriptResult.pacingFeedback && (
                  <div className="p-4 rounded-xl bg-black/45 border border-cyan-300/15 text-xs backdrop-blur-md shadow-[0_0_22px_rgba(34,211,238,0.08)]">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-sky-400 block mb-1">
                      ⏱️ Pacing & Retention Notes
                    </span>
                    <p className="text-slate-200/90 leading-relaxed">{scriptResult.pacingFeedback}</p>
                  </div>
                )}
              </div>
            )}
          </section>

        </div>
      </div>
      {/* ========================================================================= */}
{/* FLOATING SCRIPT DOCTOR CHATBOT WIDGET                                     */}
{/* ========================================================================= */}

{/* 1. Floating Trigger Button */}
<button
  type="button"
  onClick={() => setIsChatOpen(!isChatOpen)}
  className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500 text-slate-950 font-bold text-xs shadow-[0_0_30px_rgba(34,211,238,0.5)] hover:scale-105 hover:shadow-[0_0_40px_rgba(34,211,238,0.8)] transition duration-300 active:scale-95"
>
  <span className="text-base">{isChatOpen ? '✖️' : '💬'}</span>
  <span className="hidden sm:inline font-mono tracking-wider">
    {isChatOpen ? 'Close Assistant' : 'Script Doctor AI'}
  </span>
</button>

{/* 2. Floating Chatbot Pop-Up Box */}
{isChatOpen && (
  <div className="fixed bottom-24 right-6 z-50 w-[90vw] sm:w-[440px] h-[600px] max-h-[80vh] flex flex-col rounded-2xl bg-slate-950/95 border border-cyan-300/30 backdrop-blur-xl shadow-[0_0_60px_rgba(0,0,0,0.85)] overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-200">
    
    {/* Header */}
    <div className="flex items-center justify-between p-4 bg-white/5 border-b border-cyan-300/20">
      <div className="flex items-center gap-2">
        <span className="text-base">🩺</span>
        <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-cyan-300">
          Script Doctor Assistant
        </h3>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-mono text-slate-400">Context-Aware AI</span>
        <button
          type="button"
          onClick={() => setIsChatOpen(false)}
          className="text-slate-400 hover:text-white text-xs px-1"
        >
          ✕
        </button>
      </div>
    </div>

    {/* Chat Message History Window */}
    <div className="flex-1 p-4 overflow-y-auto space-y-3 text-xs font-sans scrollbar-thin scrollbar-thumb-cyan-300/20">
      {chatMessages.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400 space-y-2">
          <span className="text-3xl">🎬</span>
          <p className="text-xs font-medium text-slate-300">
            How can I help refine your video script?
          </p>
          <p className="text-[11px] text-slate-500">
            Ask me to rewrite your hook, improve pacing, cut fluff, or punch up the call-to-action!
          </p>
        </div>
      ) : (
        chatMessages.map((msg, index) => (
          <div
            key={index}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] p-3 rounded-2xl leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 font-medium rounded-br-none shadow-md'
                  : 'bg-white/10 text-slate-100 border border-cyan-300/20 rounded-bl-none backdrop-blur-md'
              }`}
            >
              {msg.role === 'user' ? (
                msg.content
              ) : (
                <ReactMarkdown
                  components={{
                    p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                    ul: ({ children }) => <ul className="list-disc pl-4 mb-2 space-y-1">{children}</ul>,
                    ol: ({ children }) => <ol className="list-decimal pl-4 mb-2 space-y-1">{children}</ol>,
                    li: ({ children }) => <li>{children}</li>,
                    strong: ({ children }) => <strong className="font-bold text-cyan-300">{children}</strong>,
                    code: ({ children }) => (
                      <code className="bg-black/60 px-1 py-0.5 rounded text-cyan-300 font-mono text-[11px] border border-cyan-300/20">
                        {children}
                      </code>
                    ),
                  }}
                >
                  {msg.content}
                </ReactMarkdown>
              )}
            </div>
          </div>
        ))
      )}

      {isChatting && (
        <div className="flex justify-start">
          <div className="bg-white/10 border border-cyan-300/20 text-cyan-200 p-3 rounded-2xl rounded-bl-none text-xs font-mono animate-pulse flex items-center gap-2">
            <span>🩺</span> Script Doctor is typing...
          </div>
        </div>
      )}
    </div>

    {/* Quick Action Chips */}
    <div className="p-2.5 bg-black/40 border-t border-cyan-300/10 flex flex-wrap gap-1.5 text-[10px] font-mono">
      <button
        type="button"
        onClick={() => {
          setChatInput("Rewrite my intro hook to be high-stakes and under 15 seconds.");
        }}
        className="px-2.5 py-1 rounded-lg bg-cyan-300/10 hover:bg-cyan-300/20 border border-cyan-300/30 text-cyan-200 transition"
      >
        ⚡ High-Stakes Hook Rewrite
      </button>
      <button
        type="button"
        onClick={() => {
          setChatInput("Where is the pacing slowest, and how can I cut 50 words from it?");
        }}
        className="px-2.5 py-1 rounded-lg bg-cyan-300/10 hover:bg-cyan-300/20 border border-cyan-300/30 text-cyan-200 transition"
      >
        ✂️ Cut 50 Words of Fluff
      </button>
    </div>

    {/* Input Form */}
    <form onSubmit={handleSendChatMessage} className="p-3 bg-black/80 border-t border-cyan-300/20 flex items-center gap-2">
      <input
        type="text"
        value={chatInput}
        onChange={(e) => setChatInput(e.target.value)}
        placeholder="Ask the AI to rewrite a section, tighten the hook, or fix pacing..."
        className="w-full bg-white/5 border border-cyan-300/20 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-300/70 transition font-mono"
      />
      <button
        type="submit"
        disabled={isChatting || !chatInput.trim()}
        className="bg-cyan-300 hover:bg-cyan-200 disabled:opacity-40 text-slate-950 font-bold px-3.5 py-2 rounded-xl text-xs transition shadow-md whitespace-nowrap"
      >
        Send
      </button>
    </form>
  </div>
)}

      {/* Footer */}
      <footer className="relative z-10 max-w-6xl mx-auto w-full px-6 py-8 border-t border-cyan-300/10 mt-12 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400/80 backdrop-blur-md">
        <div>
          <span>Built for creators who hate wasted edits.</span>
        </div>
        
        <div className="flex items-center gap-5">
          <a
            href="https://github.com/HabibFaial-py"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-cyan-200 transition hover:drop-shadow-[0_0_10px_rgba(34,211,238,0.45)]"
          >
            GitHub
          </a>
        </div>
      </footer>
    </main>
  );
}