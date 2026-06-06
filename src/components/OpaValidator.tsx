import React, { useState, useEffect } from "react";
import { 
  Shield, 
  ShieldAlert, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Play, 
  FileCode, 
  Sparkles, 
  Copy, 
  Clipboard, 
  RefreshCw, 
  FileText, 
  Lightbulb, 
  HelpCircle, 
  Info,
  ExternalLink,
  ChevronRight,
  Code
} from "lucide-react";
import * as yaml from "js-yaml";
import { 
  evaluateOpaPolicy, 
  REGO_PRESETS, 
  MOCK_OPA_CONTRACTS, 
  ValidationReport,
  ValidationViolation
} from "../lib/rego-engine";
import { cn } from "../lib/utils";

interface OpaValidatorProps {
  onBackToHome: () => void;
}

export const OpaValidator: React.FC<OpaValidatorProps> = ({ onBackToHome }) => {
  const [oasInput, setOasInput] = useState<string>(MOCK_OPA_CONTRACTS.faulty.yaml);
  const [regoPolicy, setRegoPolicy] = useState<string>(REGO_PRESETS.universal.code);
  const [activePreset, setActivePreset] = useState<string>("universal");
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [activeConsoleTab, setActiveConsoleTab] = useState<'violations' | 'logs' | 'explanation'>('violations');
  const [copiedOas, setCopiedOas] = useState<boolean>(false);
  const [copiedRego, setCopiedRego] = useState<boolean>(false);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [showAiGuide, setShowAiGuide] = useState<boolean>(true);

  // Trigger initial validation
  useEffect(() => {
    runEvaluation();
  }, [oasInput, regoPolicy]);

  const runEvaluation = () => {
    setIsEvaluating(true);
    // Simulate slight analysis delay for visual Polish
    setTimeout(() => {
      const res = evaluateOpaPolicy(oasInput, regoPolicy);
      setReport(res);
      setIsEvaluating(false);

      // Generate context-aware smart tips
      const tips: string[] = [];
      if (res.violationsFound > 0) {
        const hasHttps = res.violations.some(v => v.ruleId === "verify_https");
        const hasOpId = res.violations.some(v => v.ruleId === "require_op_id");
        const hasDesc = res.violations.some(v => v.ruleId === "require_description");
        const hasQuery = res.violations.some(v => v.ruleId === "query_auth");

        if (hasHttps) tips.push("Tip: Update Server URLs from http:// to secure https:// endpoints to satisfy transit policies.");
        if (hasOpId) tips.push("Tip: Add 'operationId: camelCaseKey' on endpoints paths to allow OPA validation and automated SDK compilers.");
        if (hasDesc) tips.push("Tip: Standardize the API documentation structure by specifying descriptions describing responses and inputs.");
        if (hasQuery) tips.push("Tip: Secure query parameter leaks by changing credential headers from query names to standard Header schemes.");
      } else {
        tips.push("Tip: High-five! Current spec conforms directly to the enterprise REGO guardrails.");
      }
      setAiSuggestions(tips);
    }, 400);
  };

  const loadContractPreset = (key: 'faulty' | 'secure') => {
    setOasInput(MOCK_OPA_CONTRACTS[key].yaml);
  };

  const loadRegoPreset = (key: 'security' | 'standards' | 'naming' | 'universal') => {
    setActivePreset(key);
    setRegoPolicy(REGO_PRESETS[key].code);
  };

  const copyToClipboard = (text: string, isOas: boolean) => {
    navigator.clipboard.writeText(text);
    if (isOas) {
      setCopiedOas(true);
      setTimeout(() => setCopiedOas(false), 2000);
    } else {
      setCopiedRego(true);
      setTimeout(() => setCopiedRego(false), 2000);
    }
  };

  const handleFormatOas = () => {
    try {
      const obj = yaml.load(oasInput);
      const formatted = yaml.dump(obj, { indent: 2, lineWidth: -1 });
      setOasInput(formatted);
    } catch (e: any) {
      alert("Cannot format: OpenAPI model has syntax errors. Review editor warnings.");
    }
  };

  // Get score metric
  const complianceScore = report 
    ? report.rulesChecked > 0 
      ? Math.round((report.passedCount / report.rulesChecked) * 100) 
      : 100 
    : 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-300 font-sans flex flex-col selection:bg-blue-600/30">
      
      {/* Upper Navigation Bar */}
      <div className="h-14 border-b border-slate-800 bg-slate-900/60 backdrop-blur-md flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-3">
          <button 
            onClick={onBackToHome}
            className="text-[10px] uppercase font-bold text-slate-400 hover:text-white flex items-center gap-1 transition-colors bg-slate-800/60 py-1 px-3 rounded border border-slate-700/50"
          >
            ← Voltar para a Home
          </button>
          <div className="w-px h-5 bg-slate-800" />
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-500" />
            <h2 className="text-xs font-bold text-slate-100 uppercase tracking-wider">OPA Rego Policy Guardian</h2>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded font-mono text-[9px] uppercase font-bold tracking-wider">
            Engine: OPA WASM v0.65
          </div>
          <button 
            onClick={runEvaluation}
            disabled={isEvaluating}
            className="flex items-center gap-1.5 px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded text-[10px] font-bold uppercase tracking-widest active:scale-95 transition-all disabled:opacity-50 shadow-lg shadow-blue-500/20"
          >
            {isEvaluating ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
            Evaluate Live
          </button>
        </div>
      </div>

      {/* Main Sandbox Grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 overflow-hidden h-[calc(100vh-56px)] min-h-0">
        
        {/* LEFT COLUMN: OpenAPI Speck Spec (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-3 h-full min-h-0">
          <div className="flex justify-between items-center px-1 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Configure OpenAPI Contract</span>
              <span className="text-[9px] px-1 bg-slate-800 rounded font-mono text-slate-400">spec.yaml</span>
            </div>
            
            <div className="flex gap-2">
              <button 
                onClick={() => loadContractPreset('faulty')}
                className={cn(
                  "text-[9px] font-bold uppercase px-2 py-0.5 rounded transition-colors border",
                  oasInput.includes("PetStore") 
                    ? "bg-slate-800 text-yellow-400 border-slate-700" 
                    : "text-slate-500 hover:text-slate-300 border-transparent"
                )}
              >
                With Violations
              </button>
              <button 
                onClick={() => loadContractPreset('secure')}
                className={cn(
                  "text-[9px] font-bold uppercase px-2 py-0.5 rounded transition-colors border",
                  oasInput.includes("Ledger") 
                    ? "bg-slate-800 text-green-400 border-slate-700" 
                    : "text-slate-500 hover:text-slate-300 border-transparent"
                )}
              >
                Perfect API
              </button>
            </div>
          </div>

          <div className="flex-1 bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden flex flex-col relative">
            <div className="h-9 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[10px] font-mono text-slate-300 font-bold tracking-wider">OAS YAML Editor</span>
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={handleFormatOas}
                  className="text-[9px] font-bold text-slate-400 hover:text-white flex items-center gap-1 transition-colors uppercase"
                >
                  Format
                </button>
                <div className="w-px h-3 bg-slate-800" />
                <button 
                  onClick={() => copyToClipboard(oasInput, true)}
                  className="text-[9px] font-bold text-slate-400 hover:text-white flex items-center gap-1 transition-colors uppercase"
                >
                  <Clipboard className="w-3 h-3" /> {copiedOas ? "Copied!" : "Copy"}
                </button>
              </div>
            </div>

            <div className="flex-1 relative flex text-[11px] font-mono leading-relaxed h-full">
              {/* Code Line numbers side strip */}
              <div className="w-10 bg-slate-900/60 border-r border-slate-800/80 text-right pr-2 text-slate-600 select-none py-4 text-[10px] overflow-hidden shrink-0">
                {Array.from({ length: oasInput.split("\n").length }).map((_, i) => (
                  <div key={i} className="h-[18px]">{i + 1}</div>
                ))}
              </div>
              <textarea
                value={oasInput}
                onChange={(e) => setOasInput(e.target.value)}
                className="flex-1 bg-transparent p-4 outline-none border-none text-slate-300 resize-none font-mono text-[11px] h-full focus:ring-0 overflow-y-auto placeholder:text-slate-700 scrollbar-thin scrollbar-thumb-slate-800"
                placeholder="# Paste your OpenAPI Spec (YAML or JSON) here..."
                spellCheck="false"
              />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: REGO Policy Editor & Validation dashboard (7 cols) */}
        <div className="lg:col-span-12 xl:col-span-7 flex flex-col gap-4 h-full min-h-0">
          
          {/* Top Panel: Rego Rules editor */}
          <div className="flex-1 flex flex-col min-h-0 gap-3">
            <div className="flex justify-between items-center px-1 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">OPA REGO POLICIES</span>
                <span className="text-[9px] px-1 bg-slate-800 rounded font-mono text-slate-400">policy.rego</span>
              </div>
              
              {/* Presets Grid */}
              <div className="flex items-center gap-1.5 bg-slate-900 p-0.5 rounded border border-slate-800">
                {Object.entries(REGO_PRESETS).map(([key, item]) => (
                  <button
                    key={key}
                    onClick={() => loadRegoPreset(key as any)}
                    className={cn(
                      "text-[9px] font-bold px-2 py-0.5 rounded uppercase transition-all tracking-tighter",
                      activePreset === key 
                        ? "bg-slate-700 text-white shadow-sm" 
                        : "text-slate-500 hover:text-slate-300"
                    )}
                    title={item.desc}
                  >
                    {key}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden flex flex-col relative">
              <div className="h-9 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-1.5">
                  <Code className="w-3.5 h-3.5 text-blue-500 animate-pulse" />
                  <span className="text-[10px] font-mono text-slate-300 font-bold tracking-wider">Rego Sandbox Interpreter</span>
                </div>

                <button 
                  onClick={() => copyToClipboard(regoPolicy, false)}
                  className="text-[9px] font-bold text-slate-400 hover:text-white flex items-center gap-1 transition-colors uppercase"
                >
                  <Clipboard className="w-3 h-3" /> {copiedRego ? "Copied!" : "Copy"}
                </button>
              </div>

              <div className="flex-1 relative flex text-[11px] font-mono leading-relaxed h-full">
                {/* Lines */}
                <div className="w-10 bg-slate-900/60 border-r border-slate-800/80 text-right pr-2 text-slate-600 select-none py-4 text-[10px] overflow-hidden shrink-0">
                  {Array.from({ length: regoPolicy.split("\n").length }).map((_, i) => (
                    <div key={i} className="h-[18px]">{i + 1}</div>
                  ))}
                </div>
                <textarea
                  value={regoPolicy}
                  onChange={(e) => {
                    setRegoPolicy(e.target.value);
                    setActivePreset("custom");
                  }}
                  className="flex-1 bg-transparent p-4 outline-none border-none text-slate-300 resize-none font-mono text-[11px] h-full focus:ring-0 overflow-y-auto placeholder:text-slate-700 scrollbar-thin scrollbar-thumb-slate-800"
                  placeholder="# Define your Open Policy Agent Rego compliance code..."
                  spellCheck="false"
                />
              </div>
            </div>
          </div>

          {/* Bottom Panel: Interactive Evaluation Engine Terminal */}
          <div className="h-64 bg-slate-900/40 border border-slate-800 rounded-xl flex flex-col overflow-hidden shrink-0">
            <div className="h-10 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <div className={cn(
                    "w-2 h-2 rounded-full",
                    report?.success ? "bg-green-500 animate-pulse" : "bg-rose-500 animate-bounce"
                  )} />
                  <span className="text-[10px] font-black uppercase text-slate-300 tracking-wider">Compliance Report</span>
                </div>
                <div className="w-px h-4 bg-slate-800" />
                <div className="flex gap-1">
                  <button 
                    onClick={() => setActiveConsoleTab('violations')}
                    className={cn(
                      "px-2.5 py-0.5 text-[9px] font-bold uppercase rounded",
                      activeConsoleTab === 'violations' ? "bg-slate-800 text-blue-400 border border-slate-700/50" : "text-slate-500 hover:text-slate-300"
                    )}
                  >
                    Violations ({report?.violationsFound || 0})
                  </button>
                  <button 
                    onClick={() => setActiveConsoleTab('logs')}
                    className={cn(
                      "px-2.5 py-0.5 text-[9px] font-bold uppercase rounded",
                      activeConsoleTab === 'logs' ? "bg-slate-800 text-blue-400 border border-slate-700/50" : "text-slate-500 hover:text-slate-300"
                    )}
                  >
                    Engine Logs
                  </button>
                  <button 
                    onClick={() => setActiveConsoleTab('explanation')}
                    className={cn(
                      "px-2.5 py-0.5 text-[9px] font-bold uppercase rounded",
                      activeConsoleTab === 'explanation' ? "bg-slate-800 text-blue-400 border border-slate-700/50" : "text-slate-500 hover:text-slate-300"
                    )}
                  >
                    Policy Explanation
                  </button>
                </div>
              </div>

              {/* Progress and compliance score visualizer */}
              {report && (
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Grade:</span>
                  <div className="h-2 w-16 bg-slate-800 rounded overflow-hidden">
                    <div 
                      className={cn(
                        "h-full rounded transition-all duration-300",
                        complianceScore >= 80 ? "bg-emerald-500" : complianceScore >= 40 ? "bg-yellow-500" : "bg-rose-500"
                      )} 
                      style={{ width: `${complianceScore}%` }}
                    />
                  </div>
                  <span className={cn(
                    "text-[10px] font-black font-mono",
                    complianceScore >= 80 ? "text-emerald-400" : complianceScore >= 40 ? "text-yellow-400" : "text-rose-400"
                  )}>
                    {complianceScore}% PASS
                  </span>
                </div>
              )}
            </div>

            {/* Console Content */}
            <div className="flex-1 overflow-y-auto p-4 font-mono text-[10px] bg-slate-950/40 scrollbar-thin scrollbar-thumb-slate-800">
              {activeConsoleTab === 'violations' && (
                <div className="space-y-2">
                  {report && report.violations.length === 0 ? (
                    <div className="p-8 flex flex-col items-center justify-center text-center space-y-2">
                      <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 border border-emerald-500/30">
                        <CheckCircle2 className="w-5 h-5 animate-bounce" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-bold text-[11px] text-emerald-300 uppercase tracking-wide">OPA Validation Succeeded!</p>
                        <p className="text-[9px] text-slate-500 italic">No resource violations or rule checks breached inside oas.yaml specimen.</p>
                      </div>
                    </div>
                  ) : (
                    report?.violations.map((v, i) => (
                      <div 
                        key={i} 
                        className={cn(
                          "p-2.5 rounded-lg border flex flex-col gap-1 transition-all hover:bg-slate-900/50",
                          v.severity === 'error' 
                            ? "bg-rose-950/20 border-rose-900/40 text-rose-400" 
                            : "bg-yellow-950/15 border-yellow-900/40 text-yellow-300"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[9px]">
                            {v.severity === 'error' ? (
                              <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
                            )}
                            <span>{v.ruleName}</span>
                          </div>
                          {v.path && (
                            <span className="text-[8px] bg-slate-900 px-1.5 py-0.5 rounded text-slate-500 uppercase tracking-tighter">
                              {v.path}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] font-sans font-medium leading-relaxed mt-0.5 text-slate-300">
                          {v.message}
                        </p>
                        {v.location && (
                          <div className="text-[9px] text-slate-500 font-mono italic mt-1 bg-black/20 p-1 rounded inline-block w-fit">
                            Source Block: {v.location}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeConsoleTab === 'logs' && (
                <div className="space-y-1 text-slate-400 leading-normal font-mono select-text">
                  {report?.engineLogs.map((log, i) => {
                    const isSuccess = log.includes("Successfully") || log.includes("Passed");
                    const isError = log.includes("Failed") || log.includes("Syntax Error");
                    return (
                      <div 
                        key={i} 
                        className={cn(
                          "py-0.5 flex items-start gap-1.5",
                          isSuccess && "text-green-400",
                          isError && "text-rose-400",
                          !isSuccess && !isError && "text-slate-400"
                        )}
                      >
                        <span className="text-slate-600 select-none">&gt;&gt;</span>
                        <span>{log}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeConsoleTab === 'explanation' && (
                <div className="space-y-3 font-sans text-slate-300 text-[11px] leading-relaxed">
                  <div className="flex items-start gap-2 bg-slate-900/60 p-3 rounded-lg border border-slate-800">
                    <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-bold text-[10px] uppercase text-blue-400 tracking-wider mb-1">Como funcionam as regras OPA (Open Policy Agent)?</h4>
                      <p className="text-slate-400 text-[10px]">
                        O Open Policy Agent (OPA) utiliza uma linguagem declarativa chamada <strong>Rego</strong> para definir políticas de compliance regulatório de arquiteturas complexas. Em contratos de API (OpenAPI), criamos blocos do tipo <code>deny[msg]</code>. Toda vez que uma regra de negação (<em>deny</em>) é acionada de forma satisfatória no documento, a mensagem associada é adicionada ao relatório final. No editor acima, você pode ligar ou desligar regras adicionando ou removendo o símbolo de comentário (<code>#</code>).
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 ml-1">
                    <p className="text-[10px] uppercase font-black text-slate-500 tracking-wider">Current Active Rego Assertions:</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[9px]">
                      <div className="bg-slate-950 p-2 rounded border border-slate-800 flex flex-col gap-1">
                        <span className="text-blue-400 font-bold">Rule: HTTPS enforced</span>
                        <span className="text-slate-500">startswith(server.url, "https://")</span>
                      </div>
                      <div className="bg-slate-950 p-2 rounded border border-slate-800 flex flex-col gap-1">
                        <span className="text-blue-400 font-bold">Rule: No API credential queries</span>
                        <span className="text-slate-500">regex_match("api_key|token", param.name)</span>
                      </div>
                      <div className="bg-slate-950 p-2 rounded border border-slate-800 flex flex-col gap-1">
                        <span className="text-blue-400 font-bold">Rule: Schema Descriptions</span>
                        <span className="text-slate-500">not schema.description</span>
                      </div>
                      <div className="bg-slate-950 p-2 rounded border border-slate-800 flex flex-col gap-1">
                        <span className="text-blue-400 font-bold">Rule: Lowercase segment URI</span>
                        <span className="text-slate-500">regex_match("[A-Z]", path)</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Tips bar inside terminal footer */}
            <div className="h-8 border-t border-slate-800 bg-slate-950 px-4 flex items-center gap-1.5 shrink-0 text-[10px] font-sans">
              <Lightbulb className="w-3.5 h-3.5 text-yellow-400 animate-pulse shrink-0" />
              <div className="text-slate-400 font-medium truncate flex-1 leading-normal">
                {aiSuggestions.length > 0 ? aiSuggestions[0] : "Customize REGO rules on-the-fly and see real-time compliance score updates immediately."}
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
